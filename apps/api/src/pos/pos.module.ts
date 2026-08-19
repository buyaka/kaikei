import { Module } from '@nestjs/common';
import { EbarimtModule } from '../ebarimt/ebarimt.module';
import { JournalModule } from '../journal/journal.module';
import { PosController } from './pos.controller';
import { PosService } from './pos.service';

@Module({
  imports: [JournalModule, EbarimtModule],
  controllers: [PosController],
  providers: [PosService],
})
export class PosModule {}
