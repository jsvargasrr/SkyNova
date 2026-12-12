import { Module } from '@nestjs/common';
import { DashboardController } from './dashboard.controller';
import { FlightMetricsQuery } from './flight-metrics.query';

@Module({
  controllers: [DashboardController],
  providers: [FlightMetricsQuery],
})
export class DashboardModule {}
