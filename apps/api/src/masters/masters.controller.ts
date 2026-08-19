import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { MastersService } from './masters.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../common/decorators/current-user.decorator';

@Controller()
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class MastersController {
  constructor(@Inject(MastersService) private readonly masters: MastersService) {}

  @Get('counterparties')
  counterparties(@CurrentUser() user: AuthUser) {
    return this.masters.counterparties(user);
  }

  @Post('counterparties')
  createCounterparty(
    @CurrentUser() user: AuthUser,
    @Body() body: Parameters<MastersService['createCounterparty']>[1],
  ) {
    return this.masters.createCounterparty(user, body);
  }

  @Patch('counterparties/:id')
  updateCounterparty(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: Parameters<MastersService['updateCounterparty']>[2],
  ) {
    return this.masters.updateCounterparty(user, id, body);
  }

  @Delete('counterparties/:id')
  deleteCounterparty(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.masters.deleteCounterparty(user, id);
  }

  @Get('inventory-items')
  inventory(@CurrentUser() user: AuthUser) {
    return this.masters.inventory(user);
  }

  @Post('inventory-items')
  createInventory(
    @CurrentUser() user: AuthUser,
    @Body() body: Parameters<MastersService['createInventory']>[1],
  ) {
    return this.masters.createInventory(user, body);
  }

  @Patch('inventory-items/:id')
  updateInventory(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: Parameters<MastersService['updateInventory']>[2],
  ) {
    return this.masters.updateInventory(user, id, body);
  }

  @Delete('inventory-items/:id')
  deleteInventory(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.masters.deleteInventory(user, id);
  }

  @Get('employees')
  employees(@CurrentUser() user: AuthUser) {
    return this.masters.employees(user);
  }

  @Post('employees')
  createEmployee(
    @CurrentUser() user: AuthUser,
    @Body() body: Parameters<MastersService['createEmployee']>[1],
  ) {
    return this.masters.createEmployee(user, body);
  }

  @Get('fixed-assets')
  fixedAssets(@CurrentUser() user: AuthUser) {
    return this.masters.fixedAssets(user);
  }

  @Post('fixed-assets')
  createFixedAsset(
    @CurrentUser() user: AuthUser,
    @Body() body: Parameters<MastersService['createFixedAsset']>[1],
  ) {
    return this.masters.createFixedAsset(user, body);
  }

  @Patch('fixed-assets/:id')
  updateFixedAsset(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: Parameters<MastersService['updateFixedAsset']>[2],
  ) {
    return this.masters.updateFixedAsset(user, id, body);
  }

  @Delete('fixed-assets/:id')
  deleteFixedAsset(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.masters.deleteFixedAsset(user, id);
  }

  @Get('opening-balances')
  opening(@CurrentUser() user: AuthUser) {
    return this.masters.openingBalances(user);
  }

  @Post('opening-balances')
  upsertOpening(
    @CurrentUser() user: AuthUser,
    @Body() body: Parameters<MastersService['upsertOpening']>[1],
  ) {
    return this.masters.upsertOpening(user, body);
  }

  @Patch('opening-balances/:id')
  updateOpening(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: Parameters<MastersService['updateOpening']>[2],
  ) {
    return this.masters.updateOpening(user, id, body);
  }

  @Delete('opening-balances/:id')
  deleteOpening(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.masters.deleteOpening(user, id);
  }

  @Get('opening-inventory')
  openingInventoryList(@CurrentUser() user: AuthUser) {
    return this.masters.openingInventoryList(user);
  }

  @Post('opening-inventory')
  openingInventory(
    @CurrentUser() user: AuthUser,
    @Body() body: Parameters<MastersService['openingInventory']>[1],
  ) {
    return this.masters.openingInventory(user, body);
  }

  @Patch('opening-inventory/:id')
  updateOpeningInventory(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: Parameters<MastersService['updateOpeningInventory']>[2],
  ) {
    return this.masters.updateOpeningInventory(user, id, body);
  }

  @Delete('opening-inventory/:id')
  deleteOpeningInventory(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.masters.deleteOpeningInventory(user, id);
  }

  @Get('report-maps')
  reportMaps(@CurrentUser() user: AuthUser) {
    return this.masters.reportMaps(user);
  }

  @Post('report-maps')
  createReportMap(
    @CurrentUser() user: AuthUser,
    @Body() body: Parameters<MastersService['createReportMap']>[1],
  ) {
    return this.masters.createReportMap(user, body);
  }

  @Patch('report-maps/:id')
  updateReportMap(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: Parameters<MastersService['updateReportMap']>[2],
  ) {
    return this.masters.updateReportMap(user, id, body);
  }

  @Delete('report-maps/:id')
  deleteReportMap(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.masters.deleteReportMap(user, id);
  }
}
