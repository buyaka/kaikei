import { Module } from '@nestjs/common';
import { JournalModule } from '../journal/journal.module';
import { SubledgersController } from './subledgers.controller';
import { SubledgersService } from './subledgers.service';

@Module({
  imports: [JournalModule],
  controllers: [SubledgersController],
  providers: [SubledgersService],
})
export class SubledgersModule {}
