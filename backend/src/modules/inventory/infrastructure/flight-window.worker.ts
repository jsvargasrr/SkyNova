import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { MaintainFlightWindow } from '../application/maintain-flight-window';
import { flightWindowEnabled } from './flight-window';

const TICK_MS = 60 * 60 * 1000;

@Injectable()
export class FlightWindowWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(FlightWindowWorker.name);
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(private readonly maintainFlightWindow: MaintainFlightWindow) {}

  onModuleInit(): void {
    if (!flightWindowEnabled()) return;
    void this.tick();
    this.timer = setInterval(() => void this.tick(), TICK_MS);
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  private async tick(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      const created = await this.maintainFlightWindow.execute();
      this.logger.log(`Flight window maintained. New flights: ${created}.`);
    } catch (error) {
      this.logger.error(
        'Flight window maintenance failed',
        error instanceof Error ? error.stack : undefined,
      );
    } finally {
      this.running = false;
    }
  }
}
