import { Injectable } from '@nestjs/common';
import { RealtimeEventType } from '@skynova/shared';
import { DomainEventPublisher } from './domain-event-publisher';
import { publishReleased } from './seat-events';
import { SeatHoldRepository } from './seat-hold.repository';

@Injectable()
export class ExpireHolds {
  constructor(
    private readonly seats: SeatHoldRepository,
    private readonly events: DomainEventPublisher,
  ) {}

  async execute(): Promise<number> {
    const released = await this.seats.expireDue(20);
    publishReleased(this.events, RealtimeEventType.SeatExpired, released);
    return released.length;
  }
}
