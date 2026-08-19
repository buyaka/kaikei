import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import {
  AccountKind,
  JournalType,
  MovementSide,
  PayrollStatus,
} from '../generated/prisma/client';
import type { AuthUser } from '../common/decorators/current-user.decorator';
import { dec, money } from '../common/money';
import { PrismaService } from '../prisma/prisma.service';
import { JournalService } from '../journal/journal.service';

const SI_EMPLOYEE = dec('0.115');
const SI_EMPLOYER = dec('0.125');
const PIT_RATE = dec('0.10');
const STANDARD_DAYS = dec('22');

@Injectable()
export class HrService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(JournalService) private readonly journals: JournalService,
  ) {}

  attendance(user: AuthUser) {
    return this.prisma.attendanceRecord.findMany({
      where: { organizationId: user.organizationId },
      include: { employee: true, branch: true },
      orderBy: { workDate: 'desc' },
      take: 500,
    });
  }

  async punch(
    user: AuthUser,
    body: {
      employeeId: string;
      workDate: string;
      clockIn?: string;
      clockOut?: string;
      lateMinutes?: number;
      absent?: boolean;
    },
  ) {
    const branchId = user.branchId;
    if (!branchId) {
      throw new BadRequestException('Branch required');
    }
    return this.prisma.attendanceRecord.upsert({
      where: {
        employeeId_workDate: {
          employeeId: body.employeeId,
          workDate: new Date(body.workDate),
        },
      },
      update: {
        clockIn: body.clockIn ? new Date(body.clockIn) : undefined,
        clockOut: body.clockOut ? new Date(body.clockOut) : undefined,
        lateMinutes: body.lateMinutes ?? 0,
        absent: body.absent ?? false,
        source: 'manual',
      },
      create: {
        organizationId: user.organizationId,
        branchId,
        employeeId: body.employeeId,
        workDate: new Date(body.workDate),
        clockIn: body.clockIn ? new Date(body.clockIn) : undefined,
        clockOut: body.clockOut ? new Date(body.clockOut) : undefined,
        lateMinutes: body.lateMinutes ?? 0,
        absent: body.absent ?? false,
        source: 'manual',
        recordedById: user.id,
      },
    });
  }

  async importCsv(user: AuthUser, csv: string) {
    const lines = csv.trim().split(/\r?\n/).slice(1);
    const created = [];
    for (const line of lines) {
      const [code, workDate, clockIn, clockOut, lateMinutes, absent] =
        line.split(',').map((v) => v.trim());
      const employee = await this.prisma.employee.findFirst({
        where: { organizationId: user.organizationId, code },
      });
      if (!employee) {
        continue;
      }
      created.push(
        await this.punch(user, {
          employeeId: employee.id,
          workDate,
          clockIn: clockIn || undefined,
          clockOut: clockOut || undefined,
          lateMinutes: Number(lateMinutes || 0),
          absent: absent === '1' || absent === 'true',
        }),
      );
    }
    return { imported: created.length };
  }

  payrollRuns(user: AuthUser) {
    return this.prisma.payrollRun.findMany({
      where: { organizationId: user.organizationId },
      include: { items: { include: { employee: true } }, branch: true },
      orderBy: [{ year: 'desc' }, { month: 'desc' }],
    });
  }

  async generate(user: AuthUser, year: number, month: number) {
    const branchId = user.branchId;
    if (!branchId) {
      throw new BadRequestException('Branch required');
    }
    const employees = await this.prisma.employee.findMany({
      where: { organizationId: user.organizationId, isActive: true },
    });
    const start = new Date(Date.UTC(year, month - 1, 1));
    const end = new Date(Date.UTC(year, month, 0, 23, 59, 59));
    const items = [];
    for (const employee of employees) {
      const records = await this.prisma.attendanceRecord.findMany({
        where: {
          employeeId: employee.id,
          workDate: { gte: start, lte: end },
          absent: false,
        },
      });
      const workedDays = dec(records.length || 22);
      const gross = dec(employee.baseSalary).mul(workedDays).div(STANDARD_DAYS);
      const socialEmployee = gross.mul(SI_EMPLOYEE);
      const socialEmployer = gross.mul(SI_EMPLOYER);
      const pit = gross.sub(socialEmployee).mul(PIT_RATE);
      const net = gross.sub(socialEmployee).sub(pit);
      items.push({
        employeeId: employee.id,
        workedDays,
        gross,
        socialEmployee,
        socialEmployer,
        pit,
        net,
      });
    }
    return this.prisma.payrollRun.upsert({
      where: {
        organizationId_branchId_year_month: {
          organizationId: user.organizationId,
          branchId,
          year,
          month,
        },
      },
      update: {},
      create: {
        organizationId: user.organizationId,
        branchId,
        year,
        month,
        items: {
          create: items.map((item) => ({
            employeeId: item.employeeId,
            workedDays: item.workedDays,
            gross: item.gross,
            socialEmployee: item.socialEmployee,
            socialEmployer: item.socialEmployer,
            pit: item.pit,
            net: item.net,
          })),
        },
      },
      include: { items: { include: { employee: true } } },
    });
  }

  async postPayroll(user: AuthUser, runId: string) {
    const run = await this.prisma.payrollRun.findFirst({
      where: { id: runId, organizationId: user.organizationId },
      include: { items: true },
    });
    if (!run || run.status === PayrollStatus.POSTED) {
      throw new BadRequestException('Payroll not postable');
    }
    const byKind = async (kind: AccountKind) => {
      const account = await this.prisma.account.findFirst({
        where: { organizationId: user.organizationId, kind, isPostable: true },
      });
      if (!account) {
        throw new BadRequestException(`Missing account ${kind}`);
      }
      return account;
    };
    const salaryExp = await byKind(AccountKind.SALARY_EXPENSE);
    const si = await byKind(AccountKind.SOCIAL_INSURANCE);
    const pit = await byKind(AccountKind.PIT_PAYABLE);
    const payable = await byKind(AccountKind.SALARY_PAYABLE);
    const gross = run.items.reduce((acc, i) => acc.add(i.gross), dec(0));
    const employerSi = run.items.reduce(
      (acc, i) => acc.add(i.socialEmployer),
      dec(0),
    );
    const employeeSi = run.items.reduce(
      (acc, i) => acc.add(i.socialEmployee),
      dec(0),
    );
    const pitSum = run.items.reduce((acc, i) => acc.add(i.pit), dec(0));
    const net = run.items.reduce((acc, i) => acc.add(i.net), dec(0));
    const expenseTotal = gross.add(employerSi);
    const entry = await this.journals.create(user, {
      date: new Date(Date.UTC(run.year, run.month, 0)).toISOString(),
      type: JournalType.PAYROLL,
      description: `Цалин ${run.year}/${run.month}`,
      branchId: run.branchId,
      lines: [
        {
          accountId: salaryExp.id,
          side: MovementSide.DEBIT,
          amount: money(expenseTotal),
        },
        {
          accountId: payable.id,
          side: MovementSide.CREDIT,
          amount: money(net),
        },
        {
          accountId: si.id,
          side: MovementSide.CREDIT,
          amount: money(employeeSi.add(employerSi)),
        },
        {
          accountId: pit.id,
          side: MovementSide.CREDIT,
          amount: money(pitSum),
        },
      ],
    });
    await this.journals.post(user, entry.id);
    return this.prisma.payrollRun.update({
      where: { id: run.id },
      data: {
        status: PayrollStatus.POSTED,
        journalEntryId: entry.id,
        postedById: user.id,
      },
      include: { items: { include: { employee: true } } },
    });
  }
}
