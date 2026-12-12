import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { FlightStatus as PrismaFlightStatus } from '@prisma/client';
import {
  FlightStatus,
  RealtimeEventType,
  type DomainEvent,
  type FlightMetrics,
} from '@skynova/shared';
import { DomainEventPublisher } from '../inventory/application/domain-event-publisher';
import { PrismaService } from '../../prisma/prisma.service';
import { FlightMetricsQuery } from './flight-metrics.query';

const delayMinutes = 40;

export class FlightStatusConflictError extends Error {
  constructor() {
    super('Flight status cannot change');
  }
}

@Injectable()
export class ChangeFlightStatus {
  constructor(
    private readonly prisma: PrismaService,
    private readonly metrics: FlightMetricsQuery,
    private readonly events: DomainEventPublisher,
  ) {}

  async execute(
    flightId: string,
    status: 'DELAYED' | 'CANCELLED' | 'SCHEDULED',
  ): Promise<FlightMetrics | null> {
    const current = await this.prisma.flight.findUnique({
      where: { id: flightId },
      include: { route: { select: { durationMinutes: true } } },
    });
    if (!current) return null;
    if (current.status === status) return this.metrics.forFlight(flightId);

    const allowed =
      status === FlightStatus.Delayed
        ? current.status === PrismaFlightStatus.SCHEDULED
        : status === FlightStatus.Scheduled
          ? current.status !== PrismaFlightStatus.SCHEDULED
          : current.status !== PrismaFlightStatus.CANCELLED;
    if (!allowed) throw new FlightStatusConflictError();

    const arrivalAt =
      status === FlightStatus.Delayed
        ? new Date(current.arrivalAt.getTime() + delayMinutes * 60_000)
        : status === FlightStatus.Scheduled
          ? new Date(current.departureAt.getTime() + current.route.durationMinutes * 60_000)
          : current.arrivalAt;
    const updated = await this.prisma.flight.updateMany({
      where: { id: flightId, status: current.status },
      data: { status, arrivalAt },
    });
    if (updated.count !== 1) throw new FlightStatusConflictError();

    const event: DomainEvent<{ flightId: string; status: FlightStatus }> = {
      eventId: randomUUID(),
      eventType: RealtimeEventType.FlightStatusChanged,
      occurredAt: new Date().toISOString(),
      aggregateId: flightId,
      version: 1,
      payload: { flightId, status },
    };
    this.events.publish(event);
    return this.metrics.forFlight(flightId);
  }
}
