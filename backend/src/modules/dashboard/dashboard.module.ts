import { Module } from '@nestjs/common';
import { InventoryModule } from '../inventory/inventory.module';
import { ActivityController } from './activity.controller';
import { ActivityQuery } from './activity.query';
import { AdminAuthGuard } from './admin-auth.guard';
import { AdminSessionController } from './admin-session.controller';
import { BookingsListController } from './bookings-list.controller';
import { BookingsListQuery } from './bookings-list.query';
import { ChangeFlightStatus } from './change-flight-status';
import { ChartsController } from './charts.controller';
import { ChartsQuery } from './charts.query';
import { DashboardController } from './dashboard.controller';
import { FlightDetailQuery } from './flight-detail.query';
import { HoldSettingsController } from './hold-settings.controller';
import { FlightMetricsQuery } from './flight-metrics.query';
import { PaymentsListController } from './payments-list.controller';
import { PaymentsListQuery } from './payments-list.query';

@Module({
  imports: [InventoryModule],
  controllers: [
    AdminSessionController,
    ActivityController,
    ChartsController,
    HoldSettingsController,
    BookingsListController,
    PaymentsListController,
    DashboardController,
  ],
  providers: [
    FlightMetricsQuery,
    FlightDetailQuery,
    ChartsQuery,
    ChangeFlightStatus,
    AdminAuthGuard,
    ActivityQuery,
    BookingsListQuery,
    PaymentsListQuery,
  ],
})
export class DashboardModule {}
