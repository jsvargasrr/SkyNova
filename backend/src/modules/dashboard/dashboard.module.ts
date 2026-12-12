import { Module } from '@nestjs/common';
import { InventoryModule } from '../inventory/inventory.module';
import { ChangeFlightStatus } from './change-flight-status';
import { DashboardController } from './dashboard.controller';
import { FlightMetricsQuery } from './flight-metrics.query';

@Module({
  imports: [InventoryModule],
  controllers: [DashboardController],
  providers: [FlightMetricsQuery, ChangeFlightStatus],
})
export class DashboardModule {}
