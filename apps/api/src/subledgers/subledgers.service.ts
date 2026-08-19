import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import {
  AccountKind,
  JournalType,
  MovementSide,
  PayrollStatus,
} from '../generated/prisma/client';
import type { AuthUser } from '../common/decorators/current-user.decorator';
import { dec, money, qty } from '../common/money';
import { PrismaService } from '../prisma/prisma.service';
import { JournalService } from '../journal/journal.service';

@Injectable()
export class SubledgersService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(JournalService) private readonly journals: JournalService,
  ) {}

  async arAp(user: AuthUser) {
    const parties = await this.prisma.counterparty.findMany({
      where: { organizationId: user.organizationId },
      orderBy: { code: 'asc' },
    });
    const moves = await this.prisma.arApMovement.findMany({
      where: { organizationId: user.organizationId },
    });
    return parties.map((party) => {
      const related = moves.filter((m) => m.counterpartyId === party.id);
      const ar = related
        .filter((m) => m.kind === AccountKind.AR)
        .reduce((acc, m) => acc.add(m.debit).sub(m.credit), dec(0));
      const ap = related
        .filter((m) => m.kind === AccountKind.AP)
        .reduce((acc, m) => acc.add(m.credit).sub(m.debit), dec(0));
      return {
        id: party.id,
        code: party.code,
        name: party.name,
        ar: money(ar),
        ap: money(ap),
      };
    });
  }

  async inventory(user: AuthUser) {
    const items = await this.prisma.inventoryItem.findMany({
      where: { organizationId: user.organizationId },
      orderBy: { sku: 'asc' },
    });
    const moves = await this.prisma.inventoryMovement.findMany({
      where: { organizationId: user.organizationId },
    });
    return items.map((item) => {
      const related = moves.filter((m) => m.itemId === item.id);
      const onHand = related.reduce(
        (acc, m) => acc.add(m.qtyIn).sub(m.qtyOut),
        dec(0),
      );
      return {
        id: item.id,
        sku: item.sku,
        name: item.name,
        unit: item.unit,
        onHand: qty(onHand),
        avgCost: qty(item.avgCost),
        sellPrice: money(item.sellPrice),
      };
    });
  }

  fixedAssets(user: AuthUser) {
    return this.prisma.fixedAsset.findMany({
      where: { organizationId: user.organizationId },
      include: { account: true },
      orderBy: { code: 'asc' },
    });
  }

  async payroll(user: AuthUser) {
    const employees = await this.prisma.employee.findMany({
      where: { organizationId: user.organizationId },
      orderBy: { code: 'asc' },
    });
    const items = await this.prisma.payrollItem.findMany({
      where: { run: { organizationId: user.organizationId } },
      include: { run: true },
    });
    return employees.map((employee) => {
      const related = items.filter((item) => item.employeeId === employee.id);
      const posted = related.filter(
        (item) => item.run.status === PayrollStatus.POSTED,
      );
      const last = posted.at(-1);
      return {
        id: employee.id,
        code: employee.code,
        name: employee.name,
        position: employee.position,
        baseSalary: money(employee.baseSalary),
        runs: related.length,
        postedRuns: posted.length,
        gross: money(posted.reduce((acc, item) => acc.add(item.gross), dec(0))),
        socialEmployee: money(
          posted.reduce((acc, item) => acc.add(item.socialEmployee), dec(0)),
        ),
        pit: money(posted.reduce((acc, item) => acc.add(item.pit), dec(0))),
        net: money(posted.reduce((acc, item) => acc.add(item.net), dec(0))),
        lastPeriod: last ? `${last.run.year}-${String(last.run.month).padStart(2, '0')}` : null,
      };
    });
  }

  async depreciate(user: AuthUser, assetId: string, period: string) {
    const asset = await this.prisma.fixedAsset.findFirst({
      where: { id: assetId, organizationId: user.organizationId, isActive: true },
    });
    if (!asset) {
      throw new BadRequestException('Asset not found');
    }
    const depreciable = dec(asset.acquisitionCost).sub(asset.salvageValue);
    const monthly = depreciable.div(asset.usefulLifeMonths);
    const remaining = depreciable.sub(asset.accumulatedDep);
    const amount = PrismaMin(monthly, remaining);
    if (amount.lte(0)) {
      throw new BadRequestException('Asset is fully depreciated');
    }
    const depAccount = await this.prisma.account.findFirst({
      where: {
        organizationId: user.organizationId,
        kind: AccountKind.ACCUM_DEPRECIATION,
        isPostable: true,
      },
    });
    const expense = await this.prisma.account.findFirst({
      where: {
        organizationId: user.organizationId,
        name: { contains: 'элэгдэл', mode: 'insensitive' },
      },
    });
    const expenseAccount =
      expense ??
      (await this.prisma.account.findFirst({
        where: {
          organizationId: user.organizationId,
          class: 'EXPENSE',
          isPostable: true,
        },
      }));
    if (!depAccount || !expenseAccount) {
      throw new BadRequestException('Depreciation accounts missing');
    }
    const entry = await this.journals.create(user, {
      date: period,
      type: JournalType.DEPRECIATION,
      description: `Элэгдэл ${asset.code}`,
      lines: [
        {
          accountId: expenseAccount.id,
          side: MovementSide.DEBIT,
          amount: money(amount),
          fixedAssetId: asset.id,
        },
        {
          accountId: depAccount.id,
          side: MovementSide.CREDIT,
          amount: money(amount),
          fixedAssetId: asset.id,
        },
      ],
    });
    await this.journals.post(user, entry.id);
    await this.prisma.fixedAsset.update({
      where: { id: asset.id },
      data: { accumulatedDep: dec(asset.accumulatedDep).add(amount) },
    });
    return this.prisma.fixedAsset.findUniqueOrThrow({ where: { id: asset.id } });
  }
}

function PrismaMin(a: ReturnType<typeof dec>, b: ReturnType<typeof dec>) {
  return a.lt(b) ? a : b;
}
