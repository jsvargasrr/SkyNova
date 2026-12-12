import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ExpireHolds } from '../application/expire-holds';

const TICK_MS = 5_000;

@Injectable()
export class HoldExpiryWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(HoldExpiryWorker.name);
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(private readonly expireHolds: ExpireHolds) {}

  onModuleInit(): void {
    this.timer = setInterval(() => void this.tick(), TICK_MS);
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  private async tick(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      await this.expireHolds.execute();
    } catch (error) {
      this.logger.error('Hold expiry failed', error instanceof Error ? error.stack : undefined);
    } finally {
      this.running = false;
    }
  }
}
