import { AccountClass, AccountKind } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const KIND_RULES: {
  statement: string;
  lineKey: string;
  kinds: AccountKind[];
}[] = [
  { statement: 'position', lineKey: 'cash', kinds: [AccountKind.CASH, AccountKind.BANK] },
  { statement: 'position', lineKey: 'receivables', kinds: [AccountKind.AR] },
  { statement: 'position', lineKey: 'inventory', kinds: [AccountKind.INVENTORY] },
  {
    statement: 'position',
    lineKey: 'fixed_assets',
    kinds: [AccountKind.FIXED_ASSET],
  },
  {
    statement: 'position',
    lineKey: 'accum_depreciation',
    kinds: [AccountKind.ACCUM_DEPRECIATION],
  },
  { statement: 'position', lineKey: 'payables', kinds: [AccountKind.AP] },
  {
    statement: 'position',
    lineKey: 'vat',
    kinds: [AccountKind.VAT_OUTPUT, AccountKind.VAT_INPUT],
  },
  {
    statement: 'position',
    lineKey: 'salary_payable',
    kinds: [AccountKind.SALARY_PAYABLE],
  },
  { statement: 'income', lineKey: 'sales', kinds: [AccountKind.SALES] },
  { statement: 'income', lineKey: 'cogs', kinds: [AccountKind.COGS] },
  { statement: 'income', lineKey: 'salary', kinds: [AccountKind.SALARY_EXPENSE] },
];

export async function ensureDefaultReportMaps(
  prisma: PrismaService,
  organizationId: string,
): Promise<void> {
  const existing = await prisma.reportMap.count({ where: { organizationId } });
  if (existing > 0) {
    return;
  }
  const accounts = await prisma.account.findMany({
    where: { organizationId, isPostable: true },
  });
  const data = accounts.flatMap((account) => {
    const kindMatches = KIND_RULES.filter((rule) =>
      rule.kinds.includes(account.kind),
    ).map((rule) => ({
      organizationId,
      statement: rule.statement,
      lineKey: rule.lineKey,
      accountId: account.id,
    }));
    if (account.class === AccountClass.EQUITY) {
      kindMatches.push({
        organizationId,
        statement: 'position',
        lineKey: 'equity',
        accountId: account.id,
      });
    }
    return kindMatches;
  });
  if (data.length === 0) {
    return;
  }
  await prisma.reportMap.createMany({ data, skipDuplicates: true });
}
