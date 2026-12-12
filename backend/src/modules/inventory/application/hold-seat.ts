import { Injectable } from '@nestjs/common';
import { RealtimeEventType, type SeatHoldView } from '@skynova/shared';
import { HoldDuration } from '../infrastructure/hold-duration';
import { DomainEventPublisher } from './domain-event-publisher';
import { publishDashboardUpdated, publishSeatEvent } from './seat-events';
import { SeatHoldRepository } from './seat-hold.repository';

export interface HoldSeatInput {
  flightId: string;
  seatNumber: string;
  ownerToken: string;
  holdId?: string;
}

@Injectable()
export class HoldSeat {
  constructor(
    private readonly seats: SeatHoldRepository,
    private readonly events: DomainEventPublisher,
    private readonly duration: HoldDuration,
  ) {}

  async execute(input: HoldSeatInput): Promise<SeatHoldView> {
    const seconds = await this.duration.seconds();
    const held = await this.seats.hold({
      ...input,
      expiresAt: new Date(Date.now() + seconds * 1000),
    });
    if (held.fresh) {
      publishSeatEvent(this.events, RealtimeEventType.SeatHeld, held, {
        holdId: held.holdId,
        expiresAt: held.expiresAt,
      });
      publishDashboardUpdated(this.events, [held.flightId]);
    }
    return {
      holdId: held.holdId,
      flightId: held.flightId,
      seatNumber: held.seatNumber,
      expiresAt: held.expiresAt,
    };
  }
}
