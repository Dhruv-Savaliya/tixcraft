import { Global, Module } from '@nestjs/common';

export type Clock = () => Date;
export const CLOCK = Symbol('CLOCK');

/** Injectable clock so time-boundary rules (event started, upcoming) are deterministic in tests. */
@Global()
@Module({
  providers: [{ provide: CLOCK, useValue: (): Date => new Date() }],
  exports: [CLOCK],
})
export class ClockModule {}
