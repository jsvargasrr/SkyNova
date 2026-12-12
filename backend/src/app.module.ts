import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { LoggerModule } from 'nestjs-pino';
import { ApiExceptionFilter } from './http/api-exception.filter';
import { loggerParams } from './http/logger';
import { HttpThrottlerGuard } from './http/http-throttler.guard';
import { requestLimit, requestWindowMs } from './http/throttle';
import { AssistantModule } from './modules/assistant/assistant.module';
import { BookingsModule } from './modules/bookings/bookings.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { HealthModule } from './modules/health/health.module';
import { InventoryModule } from './modules/inventory/inventory.module';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [
    LoggerModule.forRoot(loggerParams),
    ThrottlerModule.forRoot({
      errorMessage: 'Too Many Requests',
      throttlers: [{ ttl: requestWindowMs, limit: requestLimit }],
    }),
    PrismaModule,
    HealthModule,
    InventoryModule,
    BookingsModule,
    DashboardModule,
    AssistantModule,
  ],
  providers: [
    { provide: APP_FILTER, useClass: ApiExceptionFilter },
    { provide: APP_GUARD, useClass: HttpThrottlerGuard },
  ],
})
export class AppModule {}
