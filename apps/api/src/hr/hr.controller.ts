import { Body, Controller, Get, Inject, Param, Post, UseGuards } from '@nestjs/common';
import { HrService } from './hr.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../common/decorators/current-user.decorator';

@Controller()
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class HrController {
  constructor(@Inject(HrService) private readonly hr: HrService) {}

  @Get('attendance')
  attendance(@CurrentUser() user: AuthUser) {
    return this.hr.attendance(user);
  }

  @Post('attendance')
  punch(
    @CurrentUser() user: AuthUser,
    @Body()
    body: {
      employeeId: string;
      workDate: string;
      clockIn?: string;
      clockOut?: string;
      lateMinutes?: number;
      absent?: boolean;
    },
  ) {
    return this.hr.punch(user, body);
  }

  @Post('attendance/import')
  importCsv(@CurrentUser() user: AuthUser, @Body() body: { csv: string }) {
    return this.hr.importCsv(user, body.csv);
  }

  @Get('payroll')
  payroll(@CurrentUser() user: AuthUser) {
    return this.hr.payrollRuns(user);
  }

  @Post('payroll')
  generate(
    @CurrentUser() user: AuthUser,
    @Body() body: { year: number; month: number },
  ) {
    return this.hr.generate(user, body.year, body.month);
  }

  @Post('payroll/:id/post')
  postPayroll(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.hr.postPayroll(user, id);
  }
}
