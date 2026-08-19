import { Controller, Get, Inject, UseGuards } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../common/decorators/current-user.decorator';

@Controller()
@UseGuards(JwtAuthGuard)
export class TenancyController {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  @Get('organization')
  async organization(@CurrentUser() user: AuthUser) {
    return this.prisma.organization.findUniqueOrThrow({
      where: { id: user.organizationId },
      include: { branches: { orderBy: { code: 'asc' } } },
    });
  }

  @Get('branches')
  branches(@CurrentUser() user: AuthUser) {
    return this.prisma.branch.findMany({
      where: { organizationId: user.organizationId },
      orderBy: { code: 'asc' },
    });
  }
}
