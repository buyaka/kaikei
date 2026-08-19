import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import ExcelJS from 'exceljs';
import {
  AccountKind,
  EntryStatus,
  JournalType,
  MovementSide,
  Prisma,
} from '../generated/prisma/client';
import type { AuthUser } from '../common/decorators/current-user.decorator';
import { assertNever } from '../common/assert-never';
import {
  assertBalanced,
  UnbalancedJournalError,
} from '../common/journal-balance';
import { dec, money } from '../common/money';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateJournalDto,
  JournalLineDto,
  JournalQueryDto,
} from './dto/journal.dto';

const include = {
  lines: {
    include: {
      account: true,
      counterparty: true,
      inventoryItem: true,
      fixedAsset: true,
      employee: true,
    },
    orderBy: { createdAt: 'asc' as const },
  },
  branch: true,
  createdBy: { select: { id: true, name: true, email: true } },
};

@Injectable()
export class JournalService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async list(user: AuthUser, query: JournalQueryDto) {
    return this.prisma.journalEntry.findMany({
      where: this.where(user, query),
      include,
      orderBy: [{ date: 'desc' }, { number: 'desc' }],
      take: 200,
    });
  }

  async get(user: AuthUser, id: string) {
    const entry = await this.prisma.journalEntry.findFirst({
      where: { id, organizationId: user.organizationId },
      include,
    });
    if (!entry) {
      throw new NotFoundException('Journal not found');
    }
    return entry;
  }

  async create(user: AuthUser, dto: CreateJournalDto) {
    ensureBalanced(dto.lines);
    const branchId = dto.branchId ?? user.branchId;
    if (!branchId) {
      throw new BadRequestException('Branch is required');
    }
    const number = await this.nextNumber(user.organizationId);
    return this.prisma.journalEntry.create({
      data: {
        organizationId: user.organizationId,
        branchId,
        number,
        date: new Date(dto.date),
        type: dto.type ?? JournalType.GENERAL,
        description: dto.description,
        createdById: user.id,
        lines: { create: this.lineCreates(dto.lines) },
      },
      include,
    });
  }

  async update(user: AuthUser, id: string, dto: CreateJournalDto) {
    const entry = await this.get(user, id);
    if (entry.status !== EntryStatus.DRAFT) {
      throw new BadRequestException('Only draft journals can be edited');
    }
    ensureBalanced(dto.lines);
    await this.prisma.journalLine.deleteMany({ where: { entryId: id } });
    return this.prisma.journalEntry.update({
      where: { id: entry.id },
      data: {
        date: new Date(dto.date),
        type: dto.type ?? entry.type,
        description: dto.description,
        branchId: dto.branchId ?? entry.branchId,
        lines: { create: this.lineCreates(dto.lines) },
      },
      include,
    });
  }

  async remove(user: AuthUser, id: string) {
    const entry = await this.get(user, id);
    if (entry.status !== EntryStatus.DRAFT) {
      throw new BadRequestException('Only draft journals can be deleted');
    }
    await this.prisma.journalEntry.delete({ where: { id: entry.id } });
    return { deleted: true, id: entry.id };
  }

  async exportXlsx(user: AuthUser, query: JournalQueryDto): Promise<Buffer> {
    const entries = await this.prisma.journalEntry.findMany({
      where: this.where(user, query),
      include,
      orderBy: [{ date: 'asc' }, { number: 'asc' }],
    });
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Journals');
    sheet.addRow([
      'Number',
      'Date',
      'Type',
      'Status',
      'Description',
      'Account',
      'Side',
      'Amount',
      'Memo',
    ]);
    for (const entry of entries) {
      for (const line of entry.lines) {
        sheet.addRow([
          entry.number,
          entry.date.toISOString().slice(0, 10),
          entry.type,
          entry.status,
          entry.description,
          `${line.account.code} ${line.account.nameMn}`,
          line.side,
          money(line.amount),
          line.memo ?? '',
        ]);
      }
    }
    const buffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(buffer);
  }

  async printHtml(user: AuthUser, query: JournalQueryDto): Promise<string> {
    const entries = await this.prisma.journalEntry.findMany({
      where: this.where(user, query),
      include,
      orderBy: [{ date: 'asc' }, { number: 'asc' }],
    });
    const typeLabel = query.type ?? 'ALL';
    const rows = entries
      .map((entry) => {
        const lines = entry.lines
          .map(
            (line) =>
              `<tr><td></td><td></td><td>${escapeHtml(line.account.code)} ${escapeHtml(line.account.nameMn)}</td><td>${line.side}</td><td style="text-align:right">${money(line.amount)}</td><td>${escapeHtml(line.memo ?? '')}</td></tr>`,
          )
          .join('');
        return `<tr><th>${escapeHtml(entry.number)}</th><th>${entry.date.toISOString().slice(0, 10)}</th><th colspan="4">${escapeHtml(entry.type)} · ${escapeHtml(entry.status)} · ${escapeHtml(entry.description)}</th></tr>${lines}`;
      })
      .join('');
    return `<!doctype html><html lang="mn"><head><meta charset="utf-8"><title>Kaikei журнал ${escapeHtml(typeLabel)}</title><style>body{font-family:sans-serif;padding:24px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #ccc;padding:6px;font-size:13px}th{background:#f3f4f6;text-align:left}@media print{button{display:none}}</style></head><body><h1>Kaikei — Ерөнхий журнал</h1><p>Төрөл: ${escapeHtml(typeLabel)}</p><button onclick="window.print()">Хэвлэх</button><table><thead><tr><th>Дугаар</th><th>Огноо</th><th>Данс / Утга</th><th>Тал</th><th>Дүн</th><th>Тэмдэглэл</th></tr></thead><tbody>${rows}</tbody></table></body></html>`;
  }

  async post(user: AuthUser, id: string) {
    const entry = await this.get(user, id);
    if (entry.status !== EntryStatus.DRAFT) {
      throw new BadRequestException('Only draft journals can be posted');
    }
    ensureBalanced(entry.lines.map((line) => ({
      side: line.side,
      amount: line.amount.toString(),
    })));
    return this.prisma.$transaction(async (tx) => {
      for (const line of entry.lines) {
        await this.applySubledger(tx, user, entry, line);
      }
      return tx.journalEntry.update({
        where: { id: entry.id },
        data: { status: EntryStatus.POSTED, postedAt: new Date() },
        include,
      });
    });
  }

  async void(user: AuthUser, id: string) {
    const entry = await this.get(user, id);
    if (entry.status !== EntryStatus.POSTED) {
      throw new BadRequestException('Only posted journals can be voided');
    }
    return this.prisma.$transaction(async (tx) => {
      await tx.inventoryMovement.deleteMany({
        where: { journalEntryId: entry.id },
      });
      await tx.arApMovement.deleteMany({ where: { journalEntryId: entry.id } });
      return tx.journalEntry.update({
        where: { id: entry.id },
        data: { status: EntryStatus.VOID, voidedAt: new Date() },
        include,
      });
    });
  }

  private where(user: AuthUser, query: JournalQueryDto): Prisma.JournalEntryWhereInput {
    return {
      organizationId: user.organizationId,
      ...(query.type ? { type: query.type } : {}),
      ...(query.from || query.to
        ? {
            date: {
              ...(query.from ? { gte: new Date(query.from) } : {}),
              ...(query.to ? { lte: new Date(query.to) } : {}),
            },
          }
        : {}),
      ...(query.q
        ? {
            OR: [
              { number: { contains: query.q, mode: 'insensitive' } },
              { description: { contains: query.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
  }

  private lineCreates(lines: JournalLineDto[]) {
    return lines.map((line) => ({
      accountId: line.accountId,
      side: line.side,
      amount: dec(line.amount),
      memo: line.memo,
      counterpartyId: line.counterpartyId,
      inventoryItemId: line.inventoryItemId,
      quantity: line.quantity ? dec(line.quantity) : undefined,
      unitCost: line.unitCost ? dec(line.unitCost) : undefined,
      fixedAssetId: line.fixedAssetId,
      employeeId: line.employeeId,
    }));
  }

  private async nextNumber(organizationId: string): Promise<string> {
    const year = new Date().getFullYear();
    const count = await this.prisma.journalEntry.count({
      where: {
        organizationId,
        number: { startsWith: `${year}-` },
      },
    });
    return `${year}-${String(count + 1).padStart(5, '0')}`;
  }

  private async applySubledger(
    tx: Prisma.TransactionClient,
    user: AuthUser,
    entry: Awaited<ReturnType<JournalService['get']>>,
    line: Awaited<ReturnType<JournalService['get']>>['lines'][number],
  ): Promise<void> {
    const kind = line.account.kind;
    switch (kind) {
      case AccountKind.AR:
      case AccountKind.AP:
        if (!line.counterpartyId) {
          throw new BadRequestException(
            `${kind} lines require a counterparty`,
          );
        }
        await tx.arApMovement.create({
          data: {
            organizationId: user.organizationId,
            counterpartyId: line.counterpartyId,
            journalEntryId: entry.id,
            kind,
            debit:
              line.side === MovementSide.DEBIT ? line.amount : dec(0),
            credit:
              line.side === MovementSide.CREDIT ? line.amount : dec(0),
            occurredAt: entry.date,
          },
        });
        return;
      case AccountKind.INVENTORY: {
        if (!line.inventoryItemId || !line.quantity) {
          throw new BadRequestException(
            'Inventory lines require item and quantity',
          );
        }
        const moveQty = dec(line.quantity);
        const unitCost = line.unitCost
          ? dec(line.unitCost)
          : moveQty.gt(0)
            ? dec(line.amount).div(moveQty)
            : dec(0);
        const inbound = line.side === MovementSide.DEBIT;
        await tx.inventoryMovement.create({
          data: {
            organizationId: user.organizationId,
            branchId: entry.branchId,
            itemId: line.inventoryItemId,
            journalEntryId: entry.id,
            qtyIn: inbound ? moveQty : dec(0),
            qtyOut: inbound ? dec(0) : moveQty,
            unitCost,
            occurredAt: entry.date,
          },
        });
        if (inbound && moveQty.gt(0)) {
          const item = await tx.inventoryItem.findUniqueOrThrow({
            where: { id: line.inventoryItemId },
          });
          const hist = await tx.inventoryMovement.aggregate({
            where: {
              organizationId: user.organizationId,
              itemId: line.inventoryItemId,
              NOT: { id: undefined },
            },
            _sum: { qtyIn: true, qtyOut: true },
          });
          const onHand = dec(hist._sum.qtyIn ?? 0).sub(dec(hist._sum.qtyOut ?? 0));
          const prevQty = onHand.sub(moveQty);
          const newAvg = prevQty.lte(0)
            ? unitCost
            : item.avgCost.mul(prevQty).add(unitCost.mul(moveQty)).div(onHand);
          await tx.inventoryItem.update({
            where: { id: item.id },
            data: { avgCost: newAvg },
          });
        }
        return;
      }
      case AccountKind.FIXED_ASSET:
      case AccountKind.CASH:
      case AccountKind.BANK:
      case AccountKind.ACCUM_DEPRECIATION:
      case AccountKind.VAT_INPUT:
      case AccountKind.VAT_OUTPUT:
      case AccountKind.SALARY_EXPENSE:
      case AccountKind.SALARY_PAYABLE:
      case AccountKind.SOCIAL_INSURANCE:
      case AccountKind.PIT_PAYABLE:
      case AccountKind.COGS:
      case AccountKind.SALES:
      case AccountKind.OTHER:
        return;
      default:
        assertNever(kind);
    }
  }
}

function ensureBalanced(
  lines: Parameters<typeof assertBalanced>[0],
): void {
  try {
    assertBalanced(lines);
  } catch (err) {
    const message =
      err instanceof UnbalancedJournalError || err instanceof Error
        ? err.message
        : 'Invalid journal';
    throw new BadRequestException(message);
  }
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
