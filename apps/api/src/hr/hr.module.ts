import { Module } from '@nestjs/common';
import { JournalModule } from '../journal/journal.module';
import { HrController } from './hr.controller';
import { HrService } from './hr.service';

@Module({
  imports: [JournalModule],
  controllers: [HrController],
  providers: [HrService],
})
export class HrModule {}
