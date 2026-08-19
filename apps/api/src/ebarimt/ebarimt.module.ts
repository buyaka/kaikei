import { Module } from '@nestjs/common';
import { StubEbarimtAdapter } from './ebarimt.adapter';
import { EBARIMT_ADAPTER } from './ebarimt.constants';

@Module({
  providers: [{ provide: EBARIMT_ADAPTER, useClass: StubEbarimtAdapter }],
  exports: [EBARIMT_ADAPTER],
})
export class EbarimtModule {}
