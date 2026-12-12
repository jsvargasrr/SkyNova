import { Module } from '@nestjs/common';
import { InventoryModule } from '../inventory/inventory.module';
import { ActivityController } from './activity.controller';
import { ActivityQuery } from './activity.query';
import { AdminAuthGuard } from './admin-auth.guard';
import { AdminSessionController } from './admin-session.controller';
import { ChangeFlightStatus } from './change-flight-status';
import { ChartsController } from './charts.controller';
import { ChartsQuery } from './charts.query';
import { DashboardController } from './dashboard.controller';
import { FlightDetailQuery } from './flight-detail.query';
import { HoldSettingsController } from './hold-settings.controller';
import { FlightMetricsQuery } from './flight-metrics.query';

@Module({
  imports: [InventoryModule],
  controllers: [
    AdminSessionController,
    ActivityController,
    ChartsController,
    HoldSettingsController,
    DashboardController,
  ],
  providers: [
    FlightMetricsQuery,
    FlightDetailQuery,
    ChartsQuery,
    ChangeFlightStatus,
    AdminAuthGuard,
    ActivityQuery,
  ],
})
export class DashboardModule {}
