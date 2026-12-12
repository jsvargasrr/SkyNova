import { Module } from '@nestjs/common';
import { InventoryModule } from '../inventory/inventory.module';
import { AdminAuthGuard } from './admin-auth.guard';
import { AdminSessionController } from './admin-session.controller';
import { ChangeFlightStatus } from './change-flight-status';
import { DashboardController } from './dashboard.controller';
import { FlightMetricsQuery } from './flight-metrics.query';

@Module({
  imports: [InventoryModule],
  controllers: [AdminSessionController, DashboardController],
  providers: [FlightMetricsQuery, ChangeFlightStatus, AdminAuthGuard],
})
export class DashboardModule {}
