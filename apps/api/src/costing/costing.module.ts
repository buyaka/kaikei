import { Module } from '@nestjs/common';
import { JournalModule } from '../journal/journal.module';
import { CostingController } from './costing.controller';
import { CostingService } from './costing.service';

@Module({
  imports: [JournalModule],
  controllers: [CostingController],
  providers: [CostingService],
})
export class CostingModule {}
