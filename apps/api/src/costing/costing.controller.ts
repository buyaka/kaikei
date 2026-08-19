import { Body, Controller, Get, Inject, Param, Post, UseGuards } from '@nestjs/common';
import { CostingService } from './costing.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../common/decorators/current-user.decorator';

@Controller('costing')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class CostingController {
  constructor(@Inject(CostingService) private readonly costing: CostingService) {}

  @Get('boms')
  boms(@CurrentUser() user: AuthUser) {
    return this.costing.boms(user);
  }

  @Post('boms')
  createBom(
    @CurrentUser() user: AuthUser,
    @Body()
    body: {
      name: string;
      finishedItemId: string;
      outputQty: string;
      lines: { componentId: string; qty: string }[];
    },
  ) {
    return this.costing.createBom(user, body);
  }

  @Get('orders')
  orders(@CurrentUser() user: AuthUser) {
    return this.costing.orders(user);
  }

  @Post('orders')
  createOrder(
    @CurrentUser() user: AuthUser,
    @Body() body: { bomId: string; qty: string },
  ) {
    return this.costing.createOrder(user, body.bomId, body.qty);
  }

  @Post('orders/:id/complete')
  complete(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.costing.complete(user, id);
  }
}
