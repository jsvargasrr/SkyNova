import { Module } from '@nestjs/common';
import { FlightSearchRepository } from './application/flight-search.repository';
import { SearchFlights } from './application/search-flights';
import { PrismaFlightSearchRepository } from './infrastructure/prisma-flight-search.repository';
import { FlightsController } from './presentation/flights.controller';

@Module({
  controllers: [FlightsController],
  providers: [
    SearchFlights,
    { provide: FlightSearchRepository, useClass: PrismaFlightSearchRepository },
  ],
})
export class InventoryModule {}
