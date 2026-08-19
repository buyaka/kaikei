import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AccountsModule } from './accounts/accounts.module';
import { AuthModule } from './auth/auth.module';
import { CostingModule } from './costing/costing.module';
import { EbarimtModule } from './ebarimt/ebarimt.module';
import { HrModule } from './hr/hr.module';
import { JournalModule } from './journal/journal.module';
import { MastersModule } from './masters/masters.module';
import { PosModule } from './pos/pos.module';
import { PrismaModule } from './prisma/prisma.module';
import { ReportsModule } from './reports/reports.module';
import { SubledgersModule } from './subledgers/subledgers.module';
import { TenancyModule } from './tenancy/tenancy.module';
import { HealthController } from './health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    TenancyModule,
    AccountsModule,
    JournalModule,
    ReportsModule,
    MastersModule,
    SubledgersModule,
    HrModule,
    EbarimtModule,
    PosModule,
    CostingModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
