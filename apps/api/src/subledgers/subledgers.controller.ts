import { Body, Controller, Get, Inject, Param, Post, UseGuards } from '@nestjs/common';
import { SubledgersService } from './subledgers.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../common/decorators/current-user.decorator';

@Controller('subledgers')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class SubledgersController {
  constructor(@Inject(SubledgersService) private readonly subledgers: SubledgersService) {}

  @Get('ar-ap')
  arAp(@CurrentUser() user: AuthUser) {
    return this.subledgers.arAp(user);
  }

  @Get('inventory')
  inventory(@CurrentUser() user: AuthUser) {
    return this.subledgers.inventory(user);
  }

  @Get('fixed-assets')
  fixedAssets(@CurrentUser() user: AuthUser) {
    return this.subledgers.fixedAssets(user);
  }

  @Get('payroll')
  payroll(@CurrentUser() user: AuthUser) {
    return this.subledgers.payroll(user);
  }

  @Post('fixed-assets/:id/depreciate')
  depreciate(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { period: string },
  ) {
    return this.subledgers.depreciate(user, id, body.period);
  }
}
