import { Body, Controller, Get, Inject, Param, Post, UseGuards } from '@nestjs/common';
import { PosChannel } from '../generated/prisma/client';
import { PosService } from './pos.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../common/decorators/current-user.decorator';

@Controller()
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class PosController {
  constructor(@Inject(PosService) private readonly pos: PosService) {}

  @Get('pos/sales')
  sales(@CurrentUser() user: AuthUser) {
    return this.pos.sales(user);
  }

  @Post('pos/checkout')
  checkout(
    @CurrentUser() user: AuthUser,
    @Body()
    body: {
      channel?: PosChannel;
      counterpartyId?: string;
      lines: { itemId: string; qty: string }[];
    },
  ) {
    return this.pos.checkout(user, body);
  }

  @Get('fnb/tables')
  tables(@CurrentUser() user: AuthUser) {
    return this.pos.tables(user);
  }

  @Post('fnb/tables')
  createTable(
    @CurrentUser() user: AuthUser,
    @Body() body: { name: string; seats?: number },
  ) {
    return this.pos.createTable(user, body.name, body.seats);
  }

  @Post('fnb/orders')
  openOrder(
    @CurrentUser() user: AuthUser,
    @Body() body: { tableId: string; lines: { itemId: string; qty: string }[] },
  ) {
    return this.pos.openOrder(user, body.tableId, body.lines);
  }

  @Post('fnb/orders/:id/checkout')
  checkoutOrder(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.pos.checkoutOrder(user, id);
  }
}
