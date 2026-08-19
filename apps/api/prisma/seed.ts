import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import * as bcrypt from 'bcryptjs';
import {
  AccountClass,
  AccountKind,
  EntryStatus,
  JournalType,
  MovementSide,
  NormalBalance,
  PrismaClient,
} from '../src/generated/prisma/client';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL is not set');
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

async function main() {
  const passwordHash = await bcrypt.hash('admin123', 10);
  const org = await prisma.organization.upsert({
    where: { id: 'org_demo' },
    update: {},
    create: {
      id: 'org_demo',
      name: 'Demo LLC',
      nameMn: 'Жишээ ХХК',
      taxId: '1234567',
      currency: 'MNT',
    },
  });

  const branch = await prisma.branch.upsert({
    where: { organizationId_code: { organizationId: org.id, code: 'HQ' } },
    update: {},
    create: {
      organizationId: org.id,
      name: 'Төв оффис',
      code: 'HQ',
      isHq: true,
    },
  });

  const permissionCodes = [
    ['*', 'Бүх эрх'],
    ['accounts.read', 'Данс харах'],
    ['accounts.write', 'Данс засах'],
    ['journal.read', 'Журнал харах'],
    ['journal.write', 'Журнал бичих'],
    ['journal.post', 'Журнал батлах'],
    ['reports.read', 'Тайлан харах'],
  ] as const;

  for (const [code, description] of permissionCodes) {
    await prisma.permission.upsert({
      where: { code },
      update: { description },
      create: { code, description },
    });
  }

  const adminRole = await prisma.role.upsert({
    where: {
      organizationId_name: { organizationId: org.id, name: 'admin' },
    },
    update: {},
    create: { organizationId: org.id, name: 'admin' },
  });
  const star = await prisma.permission.findUniqueOrThrow({
    where: { code: '*' },
  });
  await prisma.rolePermission.upsert({
    where: {
      roleId_permissionId: { roleId: adminRole.id, permissionId: star.id },
    },
    update: {},
    create: { roleId: adminRole.id, permissionId: star.id },
  });

  const admin = await prisma.user.upsert({
    where: {
      organizationId_email: {
        organizationId: org.id,
        email: 'admin@kaikei.mn',
      },
    },
    update: { passwordHash, branchId: branch.id },
    create: {
      organizationId: org.id,
      branchId: branch.id,
      email: 'admin@kaikei.mn',
      name: 'Системийн админ',
      passwordHash,
    },
  });
  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: admin.id, roleId: adminRole.id } },
    update: {},
    create: { userId: admin.id, roleId: adminRole.id },
  });

  const accounts = [
    {
      code: '1100',
      name: 'Cash',
      nameMn: 'Касс',
      class: AccountClass.ASSET,
      kind: AccountKind.CASH,
      normalBalance: NormalBalance.DEBIT,
    },
    {
      code: '1110',
      name: 'Bank',
      nameMn: 'Банк',
      class: AccountClass.ASSET,
      kind: AccountKind.BANK,
      normalBalance: NormalBalance.DEBIT,
    },
    {
      code: '1200',
      name: 'Accounts receivable',
      nameMn: 'Авлага',
      class: AccountClass.ASSET,
      kind: AccountKind.AR,
      normalBalance: NormalBalance.DEBIT,
    },
    {
      code: '1300',
      name: 'Inventory',
      nameMn: 'Бараа материал',
      class: AccountClass.ASSET,
      kind: AccountKind.INVENTORY,
      normalBalance: NormalBalance.DEBIT,
    },
    {
      code: '1400',
      name: 'Fixed assets',
      nameMn: 'Үндсэн хөрөнгө',
      class: AccountClass.ASSET,
      kind: AccountKind.FIXED_ASSET,
      normalBalance: NormalBalance.DEBIT,
    },
    {
      code: '1410',
      name: 'Accumulated depreciation',
      nameMn: 'Хуримтлагдсан элэгдэл',
      class: AccountClass.ASSET,
      kind: AccountKind.ACCUM_DEPRECIATION,
      normalBalance: NormalBalance.CREDIT,
    },
    {
      code: '2100',
      name: 'Accounts payable',
      nameMn: 'Өглөг',
      class: AccountClass.LIABILITY,
      kind: AccountKind.AP,
      normalBalance: NormalBalance.CREDIT,
    },
    {
      code: '2200',
      name: 'VAT output',
      nameMn: 'НӨАТ-ын өглөг',
      class: AccountClass.LIABILITY,
      kind: AccountKind.VAT_OUTPUT,
      normalBalance: NormalBalance.CREDIT,
    },
    {
      code: '2210',
      name: 'VAT input',
      nameMn: 'НӨАТ-ын авлага',
      class: AccountClass.ASSET,
      kind: AccountKind.VAT_INPUT,
      normalBalance: NormalBalance.DEBIT,
    },
    {
      code: '2300',
      name: 'Salary payable',
      nameMn: 'Цалингийн өглөг',
      class: AccountClass.LIABILITY,
      kind: AccountKind.SALARY_PAYABLE,
      normalBalance: NormalBalance.CREDIT,
    },
    {
      code: '2310',
      name: 'Social insurance payable',
      nameMn: 'НДШ-ийн өглөг',
      class: AccountClass.LIABILITY,
      kind: AccountKind.SOCIAL_INSURANCE,
      normalBalance: NormalBalance.CREDIT,
    },
    {
      code: '2320',
      name: 'PIT payable',
      nameMn: 'ХХОАТ-ын өглөг',
      class: AccountClass.LIABILITY,
      kind: AccountKind.PIT_PAYABLE,
      normalBalance: NormalBalance.CREDIT,
    },
    {
      code: '3100',
      name: 'Share capital',
      nameMn: 'Хувьцаат капитал',
      class: AccountClass.EQUITY,
      kind: AccountKind.OTHER,
      normalBalance: NormalBalance.CREDIT,
    },
    {
      code: '3200',
      name: 'Retained earnings',
      nameMn: 'Хуримтлагдсан ашиг',
      class: AccountClass.EQUITY,
      kind: AccountKind.OTHER,
      normalBalance: NormalBalance.CREDIT,
    },
    {
      code: '4100',
      name: 'Sales',
      nameMn: 'Борлуулалтын орлого',
      class: AccountClass.REVENUE,
      kind: AccountKind.SALES,
      normalBalance: NormalBalance.CREDIT,
    },
    {
      code: '5100',
      name: 'COGS',
      nameMn: 'Борлуулсан бүтээгдэхүүний өртөг',
      class: AccountClass.EXPENSE,
      kind: AccountKind.COGS,
      normalBalance: NormalBalance.DEBIT,
    },
    {
      code: '5200',
      name: 'Salary expense',
      nameMn: 'Цалингийн зардал',
      class: AccountClass.EXPENSE,
      kind: AccountKind.SALARY_EXPENSE,
      normalBalance: NormalBalance.DEBIT,
    },
    {
      code: '5300',
      name: 'Depreciation',
      nameMn: 'Элэгдлийн зардал',
      class: AccountClass.EXPENSE,
      kind: AccountKind.OTHER,
      normalBalance: NormalBalance.DEBIT,
    },
    {
      code: '5400',
      name: 'Other expense',
      nameMn: 'Бусад зардал',
      class: AccountClass.EXPENSE,
      kind: AccountKind.OTHER,
      normalBalance: NormalBalance.DEBIT,
    },
  ];

  const byCode: Record<string, string> = {};
  for (const account of accounts) {
    const row = await prisma.account.upsert({
      where: {
        organizationId_code: { organizationId: org.id, code: account.code },
      },
      update: account,
      create: { organizationId: org.id, ...account },
    });
    byCode[account.code] = row.id;
  }

  const customer = await prisma.counterparty.upsert({
    where: {
      organizationId_code: { organizationId: org.id, code: 'C001' },
    },
    update: {},
    create: {
      organizationId: org.id,
      code: 'C001',
      name: 'Дүнжингарав ХХК',
      isCustomer: true,
      isSupplier: false,
    },
  });
  const supplier = await prisma.counterparty.upsert({
    where: {
      organizationId_code: { organizationId: org.id, code: 'S001' },
    },
    update: {},
    create: {
      organizationId: org.id,
      code: 'S001',
      name: 'Нийлүүлэгч ХХК',
      isCustomer: false,
      isSupplier: true,
    },
  });

  const flour = await prisma.inventoryItem.upsert({
    where: { organizationId_sku: { organizationId: org.id, sku: 'RAW-001' } },
    update: {},
    create: {
      organizationId: org.id,
      sku: 'RAW-001',
      name: 'Гурил',
      unit: 'кг',
      sellPrice: 0,
      avgCost: 2500,
      vatRate: 10,
    },
  });
  const bread = await prisma.inventoryItem.upsert({
    where: { organizationId_sku: { organizationId: org.id, sku: 'FG-001' } },
    update: {},
    create: {
      organizationId: org.id,
      sku: 'FG-001',
      name: 'Талх',
      unit: 'ш',
      sellPrice: 5500,
      avgCost: 3000,
      vatRate: 10,
      isFinishedGood: true,
    },
  });

  await prisma.employee.upsert({
    where: { organizationId_code: { organizationId: org.id, code: 'E001' } },
    update: {},
    create: {
      organizationId: org.id,
      code: 'E001',
      name: 'Батбаяр',
      position: 'Нягтлан',
      baseSalary: 2500000,
      hiredAt: new Date('2024-01-01'),
    },
  });
  await prisma.employee.upsert({
    where: { organizationId_code: { organizationId: org.id, code: 'E002' } },
    update: {},
    create: {
      organizationId: org.id,
      code: 'E002',
      name: 'Сарангэрэл',
      position: 'Касс',
      baseSalary: 1800000,
      hiredAt: new Date('2024-03-01'),
    },
  });

  await prisma.fixedAsset.upsert({
    where: { organizationId_code: { organizationId: org.id, code: 'FA-001' } },
    update: {},
    create: {
      organizationId: org.id,
      accountId: byCode['1400'],
      code: 'FA-001',
      name: 'Компьютер',
      acquiredAt: new Date('2025-01-01'),
      acquisitionCost: 2400000,
      usefulLifeMonths: 36,
      salvageValue: 0,
    },
  });

  await prisma.restaurantTable.upsert({
    where: { id: 'table_1' },
    update: {},
    create: {
      id: 'table_1',
      organizationId: org.id,
      branchId: branch.id,
      name: 'Ширээ 1',
      seats: 4,
    },
  });
  await prisma.restaurantTable.upsert({
    where: { id: 'table_2' },
    update: {},
    create: {
      id: 'table_2',
      organizationId: org.id,
      branchId: branch.id,
      name: 'Ширээ 2',
      seats: 6,
    },
  });

  const existingBom = await prisma.bom.findFirst({
    where: { organizationId: org.id, name: 'Талхны жор' },
  });
  if (!existingBom) {
    await prisma.bom.create({
      data: {
        organizationId: org.id,
        name: 'Талхны жор',
        finishedItemId: bread.id,
        outputQty: 1,
        lines: { create: [{ componentId: flour.id, qty: 0.4 }] },
      },
    });
  }

  const existingJournal = await prisma.journalEntry.findFirst({
    where: { organizationId: org.id, number: '2026-00001' },
  });
  if (!existingJournal) {
    await prisma.journalEntry.create({
      data: {
        organizationId: org.id,
        branchId: branch.id,
        number: '2026-00001',
        date: new Date('2026-01-05'),
        type: JournalType.CASH,
        status: EntryStatus.POSTED,
        description: 'Эхний хөрөнгө оруулалт',
        createdById: admin.id,
        postedAt: new Date('2026-01-05'),
        lines: {
          create: [
            {
              accountId: byCode['1100'],
              side: MovementSide.DEBIT,
              amount: 10000000,
              memo: 'Касс',
            },
            {
              accountId: byCode['3100'],
              side: MovementSide.CREDIT,
              amount: 10000000,
              memo: 'Капитал',
            },
          ],
        },
      },
    });
    await prisma.journalEntry.create({
      data: {
        organizationId: org.id,
        branchId: branch.id,
        number: '2026-00002',
        date: new Date('2026-01-10'),
        type: JournalType.INVENTORY,
        status: EntryStatus.POSTED,
        description: 'Гурил худалдан авалт',
        createdById: admin.id,
        postedAt: new Date('2026-01-10'),
        lines: {
          create: [
            {
              accountId: byCode['1300'],
              side: MovementSide.DEBIT,
              amount: 500000,
              inventoryItemId: flour.id,
              quantity: 200,
              unitCost: 2500,
              counterpartyId: supplier.id,
            },
            {
              accountId: byCode['2100'],
              side: MovementSide.CREDIT,
              amount: 500000,
              counterpartyId: supplier.id,
            },
          ],
        },
      },
    });
    await prisma.arApMovement.create({
      data: {
        organizationId: org.id,
        counterpartyId: supplier.id,
        journalEntryId: (
          await prisma.journalEntry.findFirstOrThrow({
            where: { number: '2026-00002' },
          })
        ).id,
        kind: AccountKind.AP,
        debit: 0,
        credit: 500000,
        occurredAt: new Date('2026-01-10'),
      },
    });
    await prisma.inventoryMovement.create({
      data: {
        organizationId: org.id,
        branchId: branch.id,
        itemId: flour.id,
        journalEntryId: (
          await prisma.journalEntry.findFirstOrThrow({
            where: { number: '2026-00003', organizationId: org.id },
          }).catch(async () =>
            prisma.journalEntry.findFirstOrThrow({
              where: { number: '2026-00002', organizationId: org.id },
            }),
          )
        ).id,
        qtyIn: 200,
        qtyOut: 0,
        unitCost: 2500,
        occurredAt: new Date('2026-01-10'),
      },
    });
    await prisma.journalEntry.create({
      data: {
        organizationId: org.id,
        branchId: branch.id,
        number: '2026-00003',
        date: new Date('2026-02-01'),
        type: JournalType.SALES,
        status: EntryStatus.POSTED,
        description: 'Борлуулалт',
        createdById: admin.id,
        postedAt: new Date('2026-02-01'),
        lines: {
          create: [
            {
              accountId: byCode['1200'],
              side: MovementSide.DEBIT,
              amount: 110000,
              counterpartyId: customer.id,
            },
            {
              accountId: byCode['4100'],
              side: MovementSide.CREDIT,
              amount: 100000,
              counterpartyId: customer.id,
            },
            {
              accountId: byCode['2200'],
              side: MovementSide.CREDIT,
              amount: 10000,
            },
          ],
        },
      },
    });
    const salesEntry = await prisma.journalEntry.findFirstOrThrow({
      where: { number: '2026-00003', organizationId: org.id },
    });
    await prisma.arApMovement.create({
      data: {
        organizationId: org.id,
        counterpartyId: customer.id,
        journalEntryId: salesEntry.id,
        kind: AccountKind.AR,
        debit: 110000,
        credit: 0,
        occurredAt: new Date('2026-02-01'),
      },
    });
  }

  console.log('Seeded demo org Жишээ ХХК / admin@kaikei.mn / admin123');
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
