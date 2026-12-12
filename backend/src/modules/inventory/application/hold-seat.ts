import { Injectable } from '@nestjs/common';
import { RealtimeEventType, defaultSettings, type SeatHoldView } from '@skynova/shared';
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
  ) {}

  async execute(input: HoldSeatInput): Promise<SeatHoldView> {
    const held = await this.seats.hold({
      ...input,
      expiresAt: new Date(Date.now() + defaultSettings.seatHoldSeconds * 1000),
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
