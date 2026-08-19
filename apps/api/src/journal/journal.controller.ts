import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { JournalService } from './journal.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../common/decorators/current-user.decorator';
import { CreateJournalDto, JournalQueryDto } from './dto/journal.dto';

@Controller('journals')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class JournalController {
  constructor(@Inject(JournalService) private readonly journals: JournalService) {}

  @Get('export.xlsx')
  @RequirePermissions('journal.read')
  async exportXlsx(
    @CurrentUser() user: AuthUser,
    @Query() query: JournalQueryDto,
    @Res() res: Response,
  ) {
    const buffer = await this.journals.exportXlsx(user, query);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="kaikei-journals.xlsx"',
    );
    res.send(buffer);
  }

  @Get('print')
  @RequirePermissions('journal.read')
  async print(
    @CurrentUser() user: AuthUser,
    @Query() query: JournalQueryDto,
    @Res() res: Response,
  ) {
    const html = await this.journals.printHtml(user, query);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(html);
  }

  @Get()
  @RequirePermissions('journal.read')
  list(@CurrentUser() user: AuthUser, @Query() query: JournalQueryDto) {
    return this.journals.list(user, query);
  }

  @Get(':id')
  @RequirePermissions('journal.read')
  get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.journals.get(user, id);
  }

  @Post()
  @RequirePermissions('journal.write')
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateJournalDto) {
    return this.journals.create(user, dto);
  }

  @Patch(':id')
  @RequirePermissions('journal.write')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: CreateJournalDto,
  ) {
    return this.journals.update(user, id, dto);
  }

  @Delete(':id')
  @RequirePermissions('journal.write')
  remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.journals.remove(user, id);
  }

  @Post(':id/post')
  @RequirePermissions('journal.post')
  post(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.journals.post(user, id);
  }

  @Post(':id/void')
  @RequirePermissions('journal.post')
  void(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.journals.void(user, id);
  }
}
