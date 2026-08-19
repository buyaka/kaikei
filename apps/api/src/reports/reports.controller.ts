import { Controller, Get, Inject, Query, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import ExcelJS from 'exceljs';
import { ReportsService } from './reports.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../common/decorators/current-user.decorator';

@Controller('reports')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@RequirePermissions('reports.read')
export class ReportsController {
  constructor(@Inject(ReportsService) private readonly reports: ReportsService) {}

  @Get('trial-balance')
  trialBalance(
    @CurrentUser() user: AuthUser,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.reports.trialBalance(user, from, to);
  }

  @Get('general-ledger')
  generalLedger(
    @CurrentUser() user: AuthUser,
    @Query('accountId') accountId: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.reports.generalLedger(user, accountId, from, to);
  }

  @Get('financial-position')
  financialPosition(
    @CurrentUser() user: AuthUser,
    @Query('to') to?: string,
  ) {
    return this.reports.financialPosition(user, to);
  }

  @Get('income-statement')
  incomeStatement(
    @CurrentUser() user: AuthUser,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.reports.incomeStatement(user, from, to);
  }

  @Get('equity-changes')
  equityChanges(
    @CurrentUser() user: AuthUser,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.reports.equityChanges(user, from, to);
  }

  @Get('cash-flow')
  cashFlow(
    @CurrentUser() user: AuthUser,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.reports.cashFlow(user, from, to);
  }

  @Get('expense-summary')
  expenseSummary(
    @CurrentUser() user: AuthUser,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.reports.expenseSummary(user, from, to);
  }

  @Get('notes')
  notes(@CurrentUser() user: AuthUser, @Query('to') to?: string) {
    return this.reports.notes(user, to);
  }

  @Get('export.xlsx')
  async exportXlsx(
    @CurrentUser() user: AuthUser,
    @Res() res: Response,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const trial = await this.reports.trialBalance(user, from, to);
    const income = await this.reports.incomeStatement(user, from, to);
    const position = await this.reports.financialPosition(user, to);
    const workbook = new ExcelJS.Workbook();
    const tb = workbook.addWorksheet('TrialBalance');
    tb.addRow(['Code', 'Name', 'Class', 'Debit', 'Credit', 'Balance']);
    for (const row of trial) {
      tb.addRow([row.code, row.name, row.class, row.debit, row.credit, row.balance]);
    }
    const is = workbook.addWorksheet('Income');
    is.addRow(['Revenue', income.revenue]);
    is.addRow(['Expense', income.expense]);
    is.addRow(['Net income', income.netIncome]);
    if (income.mapped) {
      is.addRow([]);
      is.addRow(['Line', 'Amount']);
      for (const line of income.mapped) {
        is.addRow([line.labelMn, line.amount]);
      }
    }
    const fp = workbook.addWorksheet('FinancialPosition');
    fp.addRow(['Assets', position.assets]);
    fp.addRow(['Liabilities', position.liabilities]);
    fp.addRow(['Equity', position.equity]);
    fp.addRow(['Net income', position.netIncome]);
    if (position.lines) {
      fp.addRow([]);
      fp.addRow(['Line', 'Amount']);
      for (const line of position.lines) {
        fp.addRow([line.labelMn, line.amount]);
      }
    }
    const notes = await this.reports.notes(user, to);
    const ns = workbook.addWorksheet('Notes');
    ns.addRow(['Policy', 'Text']);
    for (const policy of notes.policies) {
      ns.addRow([policy.titleMn, policy.textMn]);
    }
    const buffer = await workbook.xlsx.writeBuffer();
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', 'attachment; filename="kaikei-reports.xlsx"');
    res.send(Buffer.from(buffer));
  }
}
