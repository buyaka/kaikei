import { Prisma } from '../generated/prisma/client';
import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../common/decorators/current-user.decorator';
import { ensureDefaultReportMaps } from '../common/default-report-maps';
import { PrismaService } from '../prisma/prisma.service';
import { dec } from '../common/money';

@Injectable()
export class MastersService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  counterparties(user: AuthUser) {
    return this.prisma.counterparty.findMany({
      where: { organizationId: user.organizationId },
      orderBy: { code: 'asc' },
    });
  }

  createCounterparty(
    user: AuthUser,
    body: {
      code: string;
      name: string;
      taxId?: string;
      phone?: string;
      isCustomer?: boolean;
      isSupplier?: boolean;
    },
  ) {
    return this.prisma.counterparty.create({
      data: { organizationId: user.organizationId, ...body },
    });
  }

  async updateCounterparty(
    user: AuthUser,
    id: string,
    body: {
      code?: string;
      name?: string;
      taxId?: string;
      phone?: string;
      isCustomer?: boolean;
      isSupplier?: boolean;
    },
  ) {
    await this.requireCounterparty(user, id);
    return this.prisma.counterparty.update({ where: { id }, data: body });
  }

  async deleteCounterparty(user: AuthUser, id: string) {
    await this.requireCounterparty(user, id);
    await this.removeOrBusy(() =>
      this.prisma.counterparty.delete({ where: { id } }),
    );
    return { deleted: true, id };
  }

  inventory(user: AuthUser) {
    return this.prisma.inventoryItem.findMany({
      where: { organizationId: user.organizationId },
      orderBy: { sku: 'asc' },
    });
  }

  createInventory(
    user: AuthUser,
    body: {
      sku: string;
      name: string;
      unit?: string;
      sellPrice: string;
      avgCost?: string;
      vatRate?: string;
      isFinishedGood?: boolean;
    },
  ) {
    return this.prisma.inventoryItem.create({
      data: {
        organizationId: user.organizationId,
        sku: body.sku,
        name: body.name,
        unit: body.unit ?? 'ш',
        sellPrice: dec(body.sellPrice),
        avgCost: dec(body.avgCost ?? 0),
        vatRate: dec(body.vatRate ?? 10),
        isFinishedGood: body.isFinishedGood ?? false,
      },
    });
  }

  async updateInventory(
    user: AuthUser,
    id: string,
    body: {
      sku?: string;
      name?: string;
      unit?: string;
      sellPrice?: string;
      avgCost?: string;
      vatRate?: string;
      isFinishedGood?: boolean;
    },
  ) {
    await this.requireItem(user, id);
    return this.prisma.inventoryItem.update({
      where: { id },
      data: {
        ...(body.sku !== undefined ? { sku: body.sku } : {}),
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.unit !== undefined ? { unit: body.unit } : {}),
        ...(body.sellPrice !== undefined ? { sellPrice: dec(body.sellPrice) } : {}),
        ...(body.avgCost !== undefined ? { avgCost: dec(body.avgCost) } : {}),
        ...(body.vatRate !== undefined ? { vatRate: dec(body.vatRate) } : {}),
        ...(body.isFinishedGood !== undefined
          ? { isFinishedGood: body.isFinishedGood }
          : {}),
      },
    });
  }

  async deleteInventory(user: AuthUser, id: string) {
    await this.requireItem(user, id);
    await this.prisma.inventoryMovement.deleteMany({
      where: { itemId: id, journalEntryId: null },
    });
    await this.removeOrBusy(() =>
      this.prisma.inventoryItem.delete({ where: { id } }),
    );
    return { deleted: true, id };
  }

  employees(user: AuthUser) {
    return this.prisma.employee.findMany({
      where: { organizationId: user.organizationId },
      orderBy: { code: 'asc' },
    });
  }

  createEmployee(
    user: AuthUser,
    body: {
      code: string;
      name: string;
      position?: string;
      baseSalary: string;
      hiredAt: string;
    },
  ) {
    return this.prisma.employee.create({
      data: {
        organizationId: user.organizationId,
        code: body.code,
        name: body.name,
        position: body.position,
        baseSalary: dec(body.baseSalary),
        hiredAt: new Date(body.hiredAt),
      },
    });
  }

  fixedAssets(user: AuthUser) {
    return this.prisma.fixedAsset.findMany({
      where: { organizationId: user.organizationId },
      include: { account: true },
      orderBy: { code: 'asc' },
    });
  }

  async createFixedAsset(
    user: AuthUser,
    body: {
      code: string;
      name: string;
      accountId: string;
      acquiredAt: string;
      acquisitionCost: string;
      usefulLifeMonths: number;
      salvageValue?: string;
      accumulatedDep?: string;
    },
  ) {
    const account = await this.prisma.account.findFirst({
      where: { id: body.accountId, organizationId: user.organizationId },
    });
    if (!account) {
      throw new NotFoundException('Account not found');
    }
    return this.prisma.fixedAsset.create({
      data: {
        organizationId: user.organizationId,
        accountId: body.accountId,
        code: body.code,
        name: body.name,
        acquiredAt: new Date(body.acquiredAt),
        acquisitionCost: dec(body.acquisitionCost),
        usefulLifeMonths: body.usefulLifeMonths,
        salvageValue: dec(body.salvageValue ?? 0),
        accumulatedDep: dec(body.accumulatedDep ?? 0),
      },
    });
  }

  async updateFixedAsset(
    user: AuthUser,
    id: string,
    body: {
      code?: string;
      name?: string;
      accountId?: string;
      acquiredAt?: string;
      acquisitionCost?: string;
      usefulLifeMonths?: number;
      salvageValue?: string;
      accumulatedDep?: string;
      isActive?: boolean;
    },
  ) {
    await this.requireAsset(user, id);
    if (body.accountId) {
      const account = await this.prisma.account.findFirst({
        where: { id: body.accountId, organizationId: user.organizationId },
      });
      if (!account) {
        throw new NotFoundException('Account not found');
      }
    }
    return this.prisma.fixedAsset.update({
      where: { id },
      data: {
        ...(body.code !== undefined ? { code: body.code } : {}),
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.accountId !== undefined ? { accountId: body.accountId } : {}),
        ...(body.acquiredAt !== undefined
          ? { acquiredAt: new Date(body.acquiredAt) }
          : {}),
        ...(body.acquisitionCost !== undefined
          ? { acquisitionCost: dec(body.acquisitionCost) }
          : {}),
        ...(body.usefulLifeMonths !== undefined
          ? { usefulLifeMonths: body.usefulLifeMonths }
          : {}),
        ...(body.salvageValue !== undefined
          ? { salvageValue: dec(body.salvageValue) }
          : {}),
        ...(body.accumulatedDep !== undefined
          ? { accumulatedDep: dec(body.accumulatedDep) }
          : {}),
        ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
      },
      include: { account: true },
    });
  }

  async deleteFixedAsset(user: AuthUser, id: string) {
    await this.requireAsset(user, id);
    await this.removeOrBusy(() =>
      this.prisma.fixedAsset.delete({ where: { id } }),
    );
    return { deleted: true, id };
  }

  openingBalances(user: AuthUser) {
    return this.prisma.openingBalance.findMany({
      where: { organizationId: user.organizationId },
      include: { account: true },
    });
  }

  upsertOpening(
    user: AuthUser,
    body: { accountId: string; asOf: string; debit: string; credit: string },
  ) {
    const asOf = asOfDay(body.asOf);
    return this.prisma.openingBalance.upsert({
      where: {
        organizationId_accountId_asOf: {
          organizationId: user.organizationId,
          accountId: body.accountId,
          asOf,
        },
      },
      update: { debit: dec(body.debit), credit: dec(body.credit) },
      create: {
        organizationId: user.organizationId,
        accountId: body.accountId,
        asOf,
        debit: dec(body.debit),
        credit: dec(body.credit),
      },
      include: { account: true },
    });
  }

  async updateOpening(
    user: AuthUser,
    id: string,
    body: { accountId?: string; asOf?: string; debit?: string; credit?: string },
  ) {
    await this.requireOpening(user, id);
    return this.prisma.openingBalance.update({
      where: { id },
      data: {
        ...(body.accountId !== undefined ? { accountId: body.accountId } : {}),
        ...(body.asOf !== undefined ? { asOf: asOfDay(body.asOf) } : {}),
        ...(body.debit !== undefined ? { debit: dec(body.debit) } : {}),
        ...(body.credit !== undefined ? { credit: dec(body.credit) } : {}),
      },
      include: { account: true },
    });
  }

  async deleteOpening(user: AuthUser, id: string) {
    await this.requireOpening(user, id);
    await this.prisma.openingBalance.delete({ where: { id } });
    return { deleted: true, id };
  }

  async openingInventory(
    user: AuthUser,
    body: {
      itemId: string;
      qty: string;
      unitCost: string;
      asOf: string;
      branchId?: string;
    },
  ) {
    const branchId = body.branchId ?? user.branchId;
    if (!branchId) {
      throw new BadRequestException('Branch is required');
    }
    const item = await this.prisma.inventoryItem.findFirst({
      where: { id: body.itemId, organizationId: user.organizationId },
    });
    if (!item) {
      throw new NotFoundException('Inventory item not found');
    }
    const qtyIn = dec(body.qty);
    const unitCost = dec(body.unitCost);
    if (qtyIn.lte(0)) {
      throw new BadRequestException('Opening quantity must be positive');
    }
    const hist = await this.prisma.inventoryMovement.aggregate({
      where: { organizationId: user.organizationId, itemId: item.id },
      _sum: { qtyIn: true, qtyOut: true },
    });
    const prevQty = dec(hist._sum.qtyIn ?? 0).sub(dec(hist._sum.qtyOut ?? 0));
    const onHand = prevQty.add(qtyIn);
    const newAvg = prevQty.lte(0)
      ? unitCost
      : item.avgCost.mul(prevQty).add(unitCost.mul(qtyIn)).div(onHand);
    const move = await this.prisma.inventoryMovement.create({
      data: {
        organizationId: user.organizationId,
        branchId,
        itemId: item.id,
        qtyIn,
        qtyOut: dec(0),
        unitCost,
        occurredAt: asOfDay(body.asOf),
      },
      include: { item: true },
    });
    await this.prisma.inventoryItem.update({
      where: { id: item.id },
      data: { avgCost: newAvg },
    });
    return move;
  }

  openingInventoryList(user: AuthUser) {
    return this.prisma.inventoryMovement.findMany({
      where: { organizationId: user.organizationId, journalEntryId: null },
      include: { item: true },
      orderBy: { occurredAt: 'desc' },
    });
  }

  async updateOpeningInventory(
    user: AuthUser,
    id: string,
    body: { qty?: string; unitCost?: string; asOf?: string; itemId?: string },
  ) {
    const move = await this.prisma.inventoryMovement.findFirst({
      where: {
        id,
        organizationId: user.organizationId,
        journalEntryId: null,
      },
    });
    if (!move) {
      throw new NotFoundException('Opening inventory not found');
    }
    const qtyIn = body.qty !== undefined ? dec(body.qty) : move.qtyIn;
    const unitCost =
      body.unitCost !== undefined ? dec(body.unitCost) : move.unitCost;
    if (qtyIn.lte(0)) {
      throw new BadRequestException('Opening quantity must be positive');
    }
    const updated = await this.prisma.inventoryMovement.update({
      where: { id },
      data: {
        qtyIn,
        unitCost,
        ...(body.itemId !== undefined ? { itemId: body.itemId } : {}),
        ...(body.asOf !== undefined ? { occurredAt: asOfDay(body.asOf) } : {}),
      },
      include: { item: true },
    });
    await this.prisma.inventoryItem.update({
      where: { id: updated.itemId },
      data: { avgCost: unitCost },
    });
    return updated;
  }

  async deleteOpeningInventory(user: AuthUser, id: string) {
    const move = await this.prisma.inventoryMovement.findFirst({
      where: {
        id,
        organizationId: user.organizationId,
        journalEntryId: null,
      },
    });
    if (!move) {
      throw new NotFoundException('Opening inventory not found');
    }
    await this.prisma.inventoryMovement.delete({ where: { id } });
    return { deleted: true, id };
  }

  async reportMaps(user: AuthUser) {
    await ensureDefaultReportMaps(this.prisma, user.organizationId);
    return this.prisma.reportMap.findMany({
      where: { organizationId: user.organizationId },
      include: { account: true },
      orderBy: [{ statement: 'asc' }, { lineKey: 'asc' }],
    });
  }

  async createReportMap(
    user: AuthUser,
    body: { statement: string; lineKey: string; accountId: string },
  ) {
    const account = await this.prisma.account.findFirst({
      where: { id: body.accountId, organizationId: user.organizationId },
    });
    if (!account) {
      throw new NotFoundException('Account not found');
    }
    return this.prisma.reportMap.create({
      data: {
        organizationId: user.organizationId,
        statement: body.statement,
        lineKey: body.lineKey,
        accountId: body.accountId,
      },
      include: { account: true },
    });
  }

  async updateReportMap(
    user: AuthUser,
    id: string,
    body: { statement?: string; lineKey?: string; accountId?: string },
  ) {
    const map = await this.prisma.reportMap.findFirst({
      where: { id, organizationId: user.organizationId },
    });
    if (!map) {
      throw new NotFoundException('Report map not found');
    }
    if (body.accountId) {
      const account = await this.prisma.account.findFirst({
        where: { id: body.accountId, organizationId: user.organizationId },
      });
      if (!account) {
        throw new NotFoundException('Account not found');
      }
    }
    return this.prisma.reportMap.update({
      where: { id },
      data: body,
      include: { account: true },
    });
  }

  async deleteReportMap(user: AuthUser, id: string) {
    const map = await this.prisma.reportMap.findFirst({
      where: { id, organizationId: user.organizationId },
    });
    if (!map) {
      throw new NotFoundException('Report map not found');
    }
    await this.prisma.reportMap.delete({ where: { id } });
    return { deleted: true, id };
  }

  private async requireCounterparty(user: AuthUser, id: string) {
    const row = await this.prisma.counterparty.findFirst({
      where: { id, organizationId: user.organizationId },
    });
    if (!row) {
      throw new NotFoundException('Counterparty not found');
    }
    return row;
  }

  private async requireItem(user: AuthUser, id: string) {
    const row = await this.prisma.inventoryItem.findFirst({
      where: { id, organizationId: user.organizationId },
    });
    if (!row) {
      throw new NotFoundException('Inventory item not found');
    }
    return row;
  }

  private async requireAsset(user: AuthUser, id: string) {
    const row = await this.prisma.fixedAsset.findFirst({
      where: { id, organizationId: user.organizationId },
    });
    if (!row) {
      throw new NotFoundException('Asset not found');
    }
    return row;
  }

  private async requireOpening(user: AuthUser, id: string) {
    const row = await this.prisma.openingBalance.findFirst({
      where: { id, organizationId: user.organizationId },
    });
    if (!row) {
      throw new NotFoundException('Opening balance not found');
    }
    return row;
  }

  private async removeOrBusy(action: () => Promise<unknown>) {
    try {
      await action();
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        (err.code === 'P2003' || err.code === 'P2014')
      ) {
        throw new BadRequestException('Cannot delete: record is in use');
      }
      throw err;
    }
  }
}

function asOfDay(value: string): Date {
  const date = new Date(value);
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
}
