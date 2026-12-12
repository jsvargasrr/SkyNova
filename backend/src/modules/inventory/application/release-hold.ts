import { Injectable } from '@nestjs/common';
import { RealtimeEventType } from '@skynova/shared';
import { DomainEventPublisher } from './domain-event-publisher';
import { publishReleased } from './seat-events';
import { SeatHoldRepository } from './seat-hold.repository';

@Injectable()
export class ReleaseHold {
  constructor(
    private readonly seats: SeatHoldRepository,
    private readonly events: DomainEventPublisher,
  ) {}

  async execute(holdId: string, ownerToken: string): Promise<void> {
    const released = await this.seats.release(holdId, ownerToken);
    publishReleased(this.events, RealtimeEventType.SeatReleased, released);
  }
}
