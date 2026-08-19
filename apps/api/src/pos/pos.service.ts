import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import {
  AccountKind,
  JournalType,
  MovementSide,
  OrderStatus,
  PosChannel,
} from '../generated/prisma/client';
import type { AuthUser } from '../common/decorators/current-user.decorator';
import { dec, money, qty } from '../common/money';
import { PrismaService } from '../prisma/prisma.service';
import { JournalService } from '../journal/journal.service';
import type { EbarimtAdapter } from '../ebarimt/ebarimt.adapter';
import { EBARIMT_ADAPTER } from '../ebarimt/ebarimt.constants';

@Injectable()
export class PosService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(JournalService) private readonly journals: JournalService,
    @Inject(EBARIMT_ADAPTER) private readonly ebarimt: EbarimtAdapter,
  ) {}

  sales(user: AuthUser) {
    return this.prisma.posSale.findMany({
      where: { organizationId: user.organizationId },
      include: { lines: { include: { item: true } }, ebarimt: true },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }

  tables(user: AuthUser) {
    return this.prisma.restaurantTable.findMany({
      where: { organizationId: user.organizationId },
      include: {
        orders: {
          where: { status: { in: [OrderStatus.OPEN, OrderStatus.SERVED] } },
          include: { lines: { include: { item: true } } },
        },
      },
      orderBy: { name: 'asc' },
    });
  }

  createTable(user: AuthUser, name: string, seats = 4) {
    if (!user.branchId) {
      throw new BadRequestException('Branch required');
    }
    return this.prisma.restaurantTable.create({
      data: {
        organizationId: user.organizationId,
        branchId: user.branchId,
        name,
        seats,
      },
    });
  }

  async openOrder(
    user: AuthUser,
    tableId: string,
    lines: { itemId: string; qty: string }[],
  ) {
    if (!user.branchId) {
      throw new BadRequestException('Branch required');
    }
    const items = await this.prisma.inventoryItem.findMany({
      where: {
        id: { in: lines.map((l) => l.itemId) },
        organizationId: user.organizationId,
      },
    });
    return this.prisma.restaurantOrder.create({
      data: {
        organizationId: user.organizationId,
        branchId: user.branchId,
        tableId,
        lines: {
          create: lines.map((line) => {
            const item = items.find((i) => i.id === line.itemId);
            if (!item) {
              throw new BadRequestException('Item not found');
            }
            return {
              itemId: item.id,
              qty: dec(line.qty),
              unitPrice: item.sellPrice,
            };
          }),
        },
      },
      include: { lines: { include: { item: true } }, table: true },
    });
  }

  async checkoutOrder(user: AuthUser, orderId: string) {
    const order = await this.prisma.restaurantOrder.findFirst({
      where: { id: orderId, organizationId: user.organizationId },
      include: { lines: { include: { item: true } } },
    });
    if (!order || order.status === OrderStatus.PAID) {
      throw new BadRequestException('Order not payable');
    }
    const sale = await this.checkout(user, {
      channel: PosChannel.FNB,
      lines: order.lines.map((line) => ({
        itemId: line.itemId,
        qty: qty(line.qty),
      })),
    });
    await this.prisma.restaurantOrder.update({
      where: { id: order.id },
      data: { status: OrderStatus.PAID, posSaleId: sale.id },
    });
    return sale;
  }

  async checkout(
    user: AuthUser,
    body: {
      channel?: PosChannel;
      counterpartyId?: string;
      lines: { itemId: string; qty: string }[];
    },
  ) {
    if (!user.branchId) {
      throw new BadRequestException('Branch required');
    }
    const items = await this.prisma.inventoryItem.findMany({
      where: {
        organizationId: user.organizationId,
        id: { in: body.lines.map((l) => l.itemId) },
      },
    });
    const saleLines = body.lines.map((line) => {
      const item = items.find((i) => i.id === line.itemId);
      if (!item) {
        throw new BadRequestException('Item not found');
      }
      const quantity = dec(line.qty);
      const lineTotal = dec(item.sellPrice).mul(quantity);
      return { item, quantity, lineTotal, vatRate: item.vatRate };
    });
    const subtotal = saleLines.reduce(
      (acc, line) =>
        acc.add(line.lineTotal.div(dec(1).add(line.vatRate.div(100)))),
      dec(0),
    );
    const total = saleLines.reduce((acc, line) => acc.add(line.lineTotal), dec(0));
    const vat = total.sub(subtotal);
    const cogs = saleLines.reduce(
      (acc, line) => acc.add(line.item.avgCost.mul(line.quantity)),
      dec(0),
    );

    const cash = await this.requireKind(user, AccountKind.CASH);
    const sales = await this.requireKind(user, AccountKind.SALES);
    const vatOut = await this.requireKind(user, AccountKind.VAT_OUTPUT);
    const cogsAcc = await this.requireKind(user, AccountKind.COGS);
    const inventory = await this.requireKind(user, AccountKind.INVENTORY);

    const sale = await this.prisma.posSale.create({
      data: {
        organizationId: user.organizationId,
        branchId: user.branchId,
        channel: body.channel ?? PosChannel.RETAIL,
        counterpartyId: body.counterpartyId,
        subtotal,
        vat,
        total,
        lines: {
          create: saleLines.map((line) => ({
            itemId: line.item.id,
            qty: line.quantity,
            unitPrice: line.item.sellPrice,
            vatRate: line.vatRate,
            lineTotal: line.lineTotal,
          })),
        },
      },
      include: { lines: { include: { item: true } } },
    });

    const journalLines: {
      accountId: string;
      side: MovementSide;
      amount: string;
      inventoryItemId?: string;
      quantity?: string;
      unitCost?: string;
    }[] = [
      {
        accountId: cash.id,
        side: MovementSide.DEBIT,
        amount: money(total),
      },
      {
        accountId: sales.id,
        side: MovementSide.CREDIT,
        amount: money(subtotal),
      },
      {
        accountId: vatOut.id,
        side: MovementSide.CREDIT,
        amount: money(vat),
      },
    ];
    for (const line of saleLines) {
      const cost = line.item.avgCost.mul(line.quantity);
      if (cost.lte(0)) {
        continue;
      }
      journalLines.push(
        {
          accountId: cogsAcc.id,
          side: MovementSide.DEBIT,
          amount: money(cost),
        },
        {
          accountId: inventory.id,
          side: MovementSide.CREDIT,
          amount: money(cost),
          inventoryItemId: line.item.id,
          quantity: qty(line.quantity),
          unitCost: qty(line.item.avgCost),
        },
      );
    }

    const entry = await this.journals.create(user, {
      date: new Date().toISOString(),
      type: JournalType.POS,
      description: `POS ${sale.id.slice(-6)}`,
      branchId: user.branchId,
      lines: journalLines,
    });
    await this.journals.post(user, entry.id);

    const receipt = await this.ebarimt.send({
      saleId: sale.id,
      total: money(total),
      vat: money(vat),
      items: sale.lines.map((line) => ({
        name: line.item.name,
        qty: qty(line.qty),
        price: money(line.unitPrice),
      })),
    });
    await this.prisma.ebarimtReceipt.create({
      data: {
        organizationId: user.organizationId,
        posSaleId: sale.id,
        journalEntryId: entry.id,
        status: receipt.status,
        lottery: receipt.lottery,
        qrData: receipt.qrData,
        error: receipt.error,
      },
    });
    return this.prisma.posSale.update({
      where: { id: sale.id },
      data: { journalEntryId: entry.id },
      include: { lines: { include: { item: true } }, ebarimt: true },
    });
  }

  private async requireKind(user: AuthUser, kind: AccountKind) {
    const account = await this.prisma.account.findFirst({
      where: { organizationId: user.organizationId, kind, isPostable: true },
    });
    if (!account) {
      throw new BadRequestException(`Missing account kind ${kind}`);
    }
    return account;
  }
}
