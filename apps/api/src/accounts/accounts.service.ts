import { Inject, Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthUser } from '../common/decorators/current-user.decorator';
import { CreateAccountDto, UpdateAccountDto } from './dto/account.dto';

@Injectable()
export class AccountsService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  list(user: AuthUser) {
    return this.prisma.account.findMany({
      where: { organizationId: user.organizationId },
      orderBy: { code: 'asc' },
    });
  }

  async create(user: AuthUser, dto: CreateAccountDto) {
    return this.prisma.account.create({
      data: {
        organizationId: user.organizationId,
        code: dto.code,
        name: dto.name,
        nameMn: dto.nameMn,
        class: dto.class,
        kind: dto.kind,
        normalBalance: dto.normalBalance,
        parentId: dto.parentId,
        isPostable: dto.isPostable ?? true,
      },
    });
  }

  async update(user: AuthUser, id: string, dto: UpdateAccountDto) {
    const existing = await this.prisma.account.findFirst({
      where: { id, organizationId: user.organizationId },
    });
    if (!existing) {
      throw new NotFoundException('Account not found');
    }
    return this.prisma.account.update({
      where: { id },
      data: dto,
    });
  }

  async remove(user: AuthUser, id: string) {
    const existing = await this.prisma.account.findFirst({
      where: { id, organizationId: user.organizationId },
    });
    if (!existing) {
      throw new NotFoundException('Account not found');
    }
    try {
      await this.prisma.account.delete({ where: { id } });
    } catch {
      throw new BadRequestException('Cannot delete: record is in use');
    }
    return { deleted: true, id };
  }
}
