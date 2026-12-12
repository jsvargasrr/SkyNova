import { Module } from '@nestjs/common';
import { AssistantModule } from './modules/assistant/assistant.module';
import { BookingsModule } from './modules/bookings/bookings.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { HealthModule } from './modules/health/health.module';
import { InventoryModule } from './modules/inventory/inventory.module';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [
    PrismaModule,
    HealthModule,
    InventoryModule,
    BookingsModule,
    DashboardModule,
    AssistantModule,
  ],
})
export class AppModule {}
