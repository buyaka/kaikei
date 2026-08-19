import { Inject, Injectable } from '@nestjs/common';
import { AccountClass, EntryStatus, MovementSide } from '../generated/prisma/client';
import type { AuthUser } from '../common/decorators/current-user.decorator';
import { assertNever } from '../common/assert-never';
import { ensureDefaultReportMaps } from '../common/default-report-maps';
import { dec, money } from '../common/money';
import { PrismaService } from '../prisma/prisma.service';

const LINE_LABELS: Record<string, string> = {
  cash: 'Мөнгөн хөрөнгө',
  receivables: 'Авлага',
  inventory: 'Бараа материал',
  fixed_assets: 'Үндсэн хөрөнгө',
  accum_depreciation: 'Хуримтлагдсан элэгдэл',
  payables: 'Өглөг',
  vat: 'НӨАТ',
  salary_payable: 'Цалингийн өглөг',
  equity: 'Өмч',
  sales: 'Борлуулалт',
  cogs: 'Борлуулсан бүтээгдэхүүний өртөг',
  salary: 'Цалингийн зардал',
};

@Injectable()
export class ReportsService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async trialBalance(
    user: AuthUser,
    from?: string,
    to?: string,
  ) {
    const rows = await this.balances(user, from, to);
    return rows.map((row) => ({
      accountId: row.account.id,
      code: row.account.code,
      name: row.account.nameMn,
      class: row.account.class,
      debit: money(row.debit),
      credit: money(row.credit),
      balance: money(
        row.account.normalBalance === MovementSide.DEBIT
          ? row.debit.sub(row.credit)
          : row.credit.sub(row.debit),
      ),
    }));
  }

  async generalLedger(user: AuthUser, accountId: string, from?: string, to?: string) {
    const account = await this.prisma.account.findFirstOrThrow({
      where: { id: accountId, organizationId: user.organizationId },
    });
    const lines = await this.prisma.journalLine.findMany({
      where: {
        accountId,
        entry: {
          organizationId: user.organizationId,
          status: EntryStatus.POSTED,
          ...(from || to
            ? {
                date: {
                  ...(from ? { gte: new Date(from) } : {}),
                  ...(to ? { lte: new Date(to) } : {}),
                },
              }
            : {}),
        },
      },
      include: { entry: true },
      orderBy: { entry: { date: 'asc' } },
    });
    let running = dec(0);
    const mapped = lines.map((line) => {
      const signed =
        line.side === MovementSide.DEBIT ? dec(line.amount) : dec(line.amount).neg();
      const adjusted =
        account.normalBalance === MovementSide.DEBIT ? signed : signed.neg();
      running = running.add(adjusted);
      return {
        date: line.entry.date,
        number: line.entry.number,
        description: line.entry.description,
        debit: line.side === MovementSide.DEBIT ? money(line.amount) : '0.00',
        credit: line.side === MovementSide.CREDIT ? money(line.amount) : '0.00',
        balance: money(running),
      };
    });
    return { account, lines: mapped };
  }

  async financialPosition(user: AuthUser, to?: string) {
    const rows = await this.balances(user, undefined, to);
    const byClass = this.groupClass(rows);
    const assets = byClass.ASSET;
    const liabilities = byClass.LIABILITY;
    const equity = byClass.EQUITY;
    const revenue = byClass.REVENUE;
    const expense = byClass.EXPENSE;
    const netIncome = revenue.sub(expense);
    return {
      assets: money(assets),
      liabilities: money(liabilities),
      equity: money(equity.add(netIncome)),
      netIncome: money(netIncome),
      balanced: assets.equals(liabilities.add(equity).add(netIncome)),
      lines: await this.statementLines(user, 'position', rows),
    };
  }

  async incomeStatement(user: AuthUser, from?: string, to?: string) {
    const rows = await this.balances(user, from, to);
    const revenue = this.sumClass(rows, AccountClass.REVENUE);
    const expense = this.sumClass(rows, AccountClass.EXPENSE);
    return {
      revenue: money(revenue),
      expense: money(expense),
      netIncome: money(revenue.sub(expense)),
      lines: rows
        .filter(
          (row) =>
            row.account.class === AccountClass.REVENUE ||
            row.account.class === AccountClass.EXPENSE,
        )
        .map((row) => ({
          code: row.account.code,
          name: row.account.nameMn,
          class: row.account.class,
          amount: money(
            row.account.class === AccountClass.REVENUE
              ? row.credit.sub(row.debit)
              : row.debit.sub(row.credit),
          ),
        })),
      mapped: await this.statementLines(user, 'income', rows),
    };
  }

  async equityChanges(user: AuthUser, from?: string, to?: string) {
    const opening = await this.balances(user, undefined, from);
    const closing = await this.balances(user, undefined, to);
    const openEq = this.sumClass(opening, AccountClass.EQUITY).add(
      this.sumClass(opening, AccountClass.REVENUE).sub(
        this.sumClass(opening, AccountClass.EXPENSE),
      ),
    );
    const closeEq = this.sumClass(closing, AccountClass.EQUITY).add(
      this.sumClass(closing, AccountClass.REVENUE).sub(
        this.sumClass(closing, AccountClass.EXPENSE),
      ),
    );
    return {
      openingEquity: money(openEq),
      closingEquity: money(closeEq),
      change: money(closeEq.sub(openEq)),
    };
  }

  async cashFlow(user: AuthUser, from?: string, to?: string) {
    const cashAccounts = await this.prisma.account.findMany({
      where: {
        organizationId: user.organizationId,
        kind: { in: ['CASH', 'BANK'] },
      },
    });
    const ids = cashAccounts.map((a) => a.id);
    const lines = await this.prisma.journalLine.findMany({
      where: {
        accountId: { in: ids },
        entry: {
          organizationId: user.organizationId,
          status: EntryStatus.POSTED,
          ...(from || to
            ? {
                date: {
                  ...(from ? { gte: new Date(from) } : {}),
                  ...(to ? { lte: new Date(to) } : {}),
                },
              }
            : {}),
        },
      },
    });
    let inflow = dec(0);
    let outflow = dec(0);
    for (const line of lines) {
      if (line.side === MovementSide.DEBIT) {
        inflow = inflow.add(line.amount);
      } else {
        outflow = outflow.add(line.amount);
      }
    }
    return {
      inflow: money(inflow),
      outflow: money(outflow),
      net: money(inflow.sub(outflow)),
    };
  }

  async expenseSummary(user: AuthUser, from?: string, to?: string) {
    const rows = await this.balances(user, from, to);
    return rows
      .filter((row) => row.account.class === AccountClass.EXPENSE)
      .map((row) => ({
        code: row.account.code,
        name: row.account.nameMn,
        amount: money(row.debit.sub(row.credit)),
      }));
  }

  async notes(user: AuthUser, to?: string) {
    const rows = await this.balances(user, undefined, to);
    const position = await this.statementLines(user, 'position', rows);
    const income = await this.statementLines(user, 'income', rows);
    const trial = rows
      .filter((row) => !row.debit.isZero() || !row.credit.isZero())
      .map((row) => ({
        code: row.account.code,
        name: row.account.nameMn,
        class: row.account.class,
        debit: money(row.debit),
        credit: money(row.credit),
      }));
    return {
      policies: [
        {
          key: 'basis',
          titleMn: 'Нягтлан бодох бүртгэлийн үндэс',
          textMn:
            'Санхүүгийн тайланг аккруэл сууриар, Монгол төгрөгөөр бэлтгэнэ.',
        },
        {
          key: 'inventory',
          titleMn: 'Бараа материал',
          textMn: 'Бараа материалыг дундаж өртгөөр үнэлнэ.',
        },
        {
          key: 'fixed_assets',
          titleMn: 'Үндсэн хөрөнгө',
          textMn: 'Үндсэн хөрөнгийг шулуун шугамын аргаар элэгдүүлнэ.',
        },
      ],
      position,
      income,
      trial,
    };
  }

  private async statementLines(
    user: AuthUser,
    statement: string,
    rows: Awaited<ReturnType<ReportsService['balances']>>,
  ) {
    await ensureDefaultReportMaps(this.prisma, user.organizationId);
    const maps = await this.prisma.reportMap.findMany({
      where: { organizationId: user.organizationId, statement },
      include: { account: true },
      orderBy: { lineKey: 'asc' },
    });
    const grouped = new Map<
      string,
      {
        statement: string;
        lineKey: string;
        labelMn: string;
        amount: ReturnType<typeof dec>;
        accounts: { code: string; name: string; amount: string }[];
      }
    >();
    for (const map of maps) {
      const row = rows.find((item) => item.account.id === map.accountId);
      if (!row) {
        continue;
      }
      const signed =
        row.account.normalBalance === MovementSide.DEBIT
          ? row.debit.sub(row.credit)
          : row.credit.sub(row.debit);
      const current = grouped.get(map.lineKey) ?? {
        statement,
        lineKey: map.lineKey,
        labelMn: LINE_LABELS[map.lineKey] ?? map.lineKey,
        amount: dec(0),
        accounts: [],
      };
      current.amount = current.amount.add(signed);
      current.accounts.push({
        code: row.account.code,
        name: row.account.nameMn,
        amount: money(signed),
      });
      grouped.set(map.lineKey, current);
    }
    return [...grouped.values()].map((line) => ({
      statement: line.statement,
      lineKey: line.lineKey,
      labelMn: line.labelMn,
      amount: money(line.amount),
      accounts: line.accounts,
    }));
  }

  private groupClass(
    rows: Awaited<ReturnType<ReportsService['balances']>>,
  ) {
    return {
      ASSET: this.sumClass(rows, AccountClass.ASSET),
      LIABILITY: this.sumClass(rows, AccountClass.LIABILITY),
      EQUITY: this.sumClass(rows, AccountClass.EQUITY),
      REVENUE: this.sumClass(rows, AccountClass.REVENUE),
      EXPENSE: this.sumClass(rows, AccountClass.EXPENSE),
    };
  }

  private sumClass(
    rows: Awaited<ReturnType<ReportsService['balances']>>,
    accountClass: AccountClass,
  ) {
    return rows
      .filter((row) => row.account.class === accountClass)
      .reduce((acc, row) => {
        switch (accountClass) {
          case AccountClass.ASSET:
          case AccountClass.EXPENSE:
            return acc.add(row.debit.sub(row.credit));
          case AccountClass.LIABILITY:
          case AccountClass.EQUITY:
          case AccountClass.REVENUE:
            return acc.add(row.credit.sub(row.debit));
          default:
            return assertNever(accountClass);
        }
      }, dec(0));
  }

  private async balances(user: AuthUser, from?: string, to?: string) {
    const accounts = await this.prisma.account.findMany({
      where: { organizationId: user.organizationId, isPostable: true },
      orderBy: { code: 'asc' },
    });
    const openings = await this.prisma.openingBalance.findMany({
      where: { organizationId: user.organizationId },
    });
    const lines = await this.prisma.journalLine.findMany({
      where: {
        entry: {
          organizationId: user.organizationId,
          status: EntryStatus.POSTED,
          ...(from || to
            ? {
                date: {
                  ...(from ? { gte: new Date(from) } : {}),
                  ...(to ? { lte: new Date(to) } : {}),
                },
              }
            : {}),
        },
      },
    });
    return accounts.map((account) => {
      const open = openings.filter((o) => o.accountId === account.id);
      let debit = open.reduce((acc, o) => acc.add(o.debit), dec(0));
      let credit = open.reduce((acc, o) => acc.add(o.credit), dec(0));
      for (const line of lines.filter((l) => l.accountId === account.id)) {
        if (line.side === MovementSide.DEBIT) {
          debit = debit.add(line.amount);
        } else {
          credit = credit.add(line.amount);
        }
      }
      return { account, debit, credit };
    });
  }
}
