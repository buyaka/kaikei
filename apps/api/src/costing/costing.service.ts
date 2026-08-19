import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import {
  AccountKind,
  JournalType,
  MovementSide,
  ProductionStatus,
} from '../generated/prisma/client';
import type { AuthUser } from '../common/decorators/current-user.decorator';
import { dec, money, qty } from '../common/money';
import { PrismaService } from '../prisma/prisma.service';
import { JournalService } from '../journal/journal.service';

@Injectable()
export class CostingService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(JournalService) private readonly journals: JournalService,
  ) {}

  boms(user: AuthUser) {
    return this.prisma.bom.findMany({
      where: { organizationId: user.organizationId },
      include: {
        finishedItem: true,
        lines: { include: { component: true } },
      },
    });
  }

  createBom(
    user: AuthUser,
    body: {
      name: string;
      finishedItemId: string;
      outputQty: string;
      lines: { componentId: string; qty: string }[];
    },
  ) {
    return this.prisma.bom.create({
      data: {
        organizationId: user.organizationId,
        name: body.name,
        finishedItemId: body.finishedItemId,
        outputQty: dec(body.outputQty),
        lines: {
          create: body.lines.map((line) => ({
            componentId: line.componentId,
            qty: dec(line.qty),
          })),
        },
      },
      include: { finishedItem: true, lines: { include: { component: true } } },
    });
  }

  orders(user: AuthUser) {
    return this.prisma.productionOrder.findMany({
      where: { organizationId: user.organizationId },
      include: { bom: true, finishedItem: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createOrder(user: AuthUser, bomId: string, qty: string) {
    if (!user.branchId) {
      throw new BadRequestException('Branch required');
    }
    const bom = await this.prisma.bom.findFirst({
      where: { id: bomId, organizationId: user.organizationId },
    });
    if (!bom) {
      throw new BadRequestException('BOM not found');
    }
    return this.prisma.productionOrder.create({
      data: {
        organizationId: user.organizationId,
        branchId: user.branchId,
        bomId: bom.id,
        finishedItemId: bom.finishedItemId,
        qty: dec(qty),
      },
      include: { bom: true, finishedItem: true },
    });
  }

  async complete(user: AuthUser, orderId: string) {
    const order = await this.prisma.productionOrder.findFirst({
      where: { id: orderId, organizationId: user.organizationId },
      include: {
        bom: { include: { lines: { include: { component: true } } } },
        finishedItem: true,
      },
    });
    if (!order || order.status === ProductionStatus.COMPLETED) {
      throw new BadRequestException('Order not completable');
    }
    const factor = dec(order.qty).div(order.bom.outputQty);
    let materialCost = dec(0);
    const inventory = await this.requireKind(user, AccountKind.INVENTORY);
    const lines: {
      accountId: string;
      side: MovementSide;
      amount: string;
      inventoryItemId?: string;
      quantity?: string;
      unitCost?: string;
    }[] = [];

    for (const bomLine of order.bom.lines) {
      const usedQty = dec(bomLine.qty).mul(factor);
      const cost = dec(bomLine.component.avgCost).mul(usedQty);
      materialCost = materialCost.add(cost);
      lines.push({
        accountId: inventory.id,
        side: MovementSide.CREDIT,
        amount: money(cost),
        inventoryItemId: bomLine.componentId,
        quantity: qty(usedQty),
        unitCost: qty(bomLine.component.avgCost),
      });
    }
    const unitCost = dec(order.qty).gt(0)
      ? materialCost.div(order.qty)
      : dec(0);
    lines.push({
      accountId: inventory.id,
      side: MovementSide.DEBIT,
      amount: money(materialCost),
      inventoryItemId: order.finishedItemId,
      quantity: qty(order.qty),
      unitCost: qty(unitCost),
    });

    const entry = await this.journals.create(user, {
      date: new Date().toISOString(),
      type: JournalType.PRODUCTION,
      description: `Үйлдвэрлэл ${order.finishedItem.name}`,
      branchId: order.branchId,
      lines,
    });
    await this.journals.post(user, entry.id);
    await this.prisma.inventoryItem.update({
      where: { id: order.finishedItemId },
      data: { avgCost: unitCost, isFinishedGood: true },
    });
    return this.prisma.productionOrder.update({
      where: { id: order.id },
      data: {
        status: ProductionStatus.COMPLETED,
        journalEntryId: entry.id,
        unitCost,
      },
      include: { bom: true, finishedItem: true },
    });
  }

  private async requireKind(user: AuthUser, kind: AccountKind) {
    const account = await this.prisma.account.findFirst({
      where: { organizationId: user.organizationId, kind, isPostable: true },
    });
    if (!account) {
      throw new BadRequestException(`Missing account ${kind}`);
    }
    return account;
  }
}
