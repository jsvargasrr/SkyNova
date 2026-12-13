import { Module } from '@nestjs/common';
import { DomainEventPublisher } from './application/domain-event-publisher';
import { ExpireHolds } from './application/expire-holds';
import { FlightSearchRepository } from './application/flight-search.repository';
import { HoldSeat } from './application/hold-seat';
import { ListFlightSeats } from './application/list-flight-seats';
import { MaintainFlightWindow } from './application/maintain-flight-window';
import { ReleaseHold } from './application/release-hold';
import { ListFlightDeals } from './application/list-flight-deals';
import { SearchFlights } from './application/search-flights';
import { SeatHoldRepository } from './application/seat-hold.repository';
import { RealtimeModule } from '../realtime/realtime.module';
import { BroadcastingDomainEventPublisher } from './infrastructure/broadcasting-domain-event-publisher';
import { FlightWindowWorker } from './infrastructure/flight-window.worker';
import { HoldDuration } from './infrastructure/hold-duration';
import { HoldExpiryWorker } from './infrastructure/hold-expiry.worker';
import { PrismaFlightDealsRepository } from './infrastructure/prisma-flight-deals.repository';
import { PrismaFlightSearchRepository } from './infrastructure/prisma-flight-search.repository';
import { PrismaSeatHoldRepository } from './infrastructure/prisma-seat-hold.repository';
import { FlightsController } from './presentation/flights.controller';
import { HoldsController } from './presentation/holds.controller';

@Module({
  imports: [RealtimeModule],
  controllers: [FlightsController, HoldsController],
  providers: [
    SearchFlights,
    ListFlightDeals,
    PrismaFlightDealsRepository,
    ListFlightSeats,
    HoldSeat,
    HoldDuration,
    ReleaseHold,
    ExpireHolds,
    HoldExpiryWorker,
    MaintainFlightWindow,
    FlightWindowWorker,
    { provide: FlightSearchRepository, useClass: PrismaFlightSearchRepository },
    { provide: SeatHoldRepository, useClass: PrismaSeatHoldRepository },
    { provide: DomainEventPublisher, useClass: BroadcastingDomainEventPublisher },
  ],
  exports: [DomainEventPublisher, SearchFlights, HoldDuration],
})
export class InventoryModule {}
