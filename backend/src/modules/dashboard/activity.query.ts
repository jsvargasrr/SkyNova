import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { RealtimeEventType, type ActivityEntry, type DomainEvent } from '@skynova/shared';
import { PrismaService } from '../../prisma/prisma.service';

const ACTIVITY_TYPES = [
  RealtimeEventType.SeatHeld,
  RealtimeEventType.SeatReleased,
  RealtimeEventType.SeatExpired,
  RealtimeEventType.SeatBooked,
  RealtimeEventType.FlightStatusChanged,
] as const;

type ActivityType = ActivityEntry['type'];

@Injectable()
export class ActivityQuery {
  constructor(private readonly prisma: PrismaService) {}

  recent(limit = 12): Promise<ActivityEntry[]> {
    return this.read({ action: { in: [...ACTIVITY_TYPES] } }, limit);
  }

  forFlight(flightId: string, limit = 20): Promise<ActivityEntry[]> {
    return this.read({ action: { in: [...ACTIVITY_TYPES] }, aggregateId: flightId }, limit);
  }

  private async read(
    where: { action: { in: string[] }; aggregateId?: string },
    limit: number,
  ): Promise<ActivityEntry[]> {
    const rows = await this.prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    const flightIds = [...new Set(rows.map((row) => row.aggregateId))];
    const flights = await this.prisma.flight.findMany({
      where: { id: { in: flightIds } },
      select: { id: true, flightNumber: true },
    });
    const numbers = new Map(flights.map((flight) => [flight.id, flight.flightNumber]));
    return rows.flatMap((row) => {
      const type = asActivityType(row.action);
      const payload = readPayload(row.payload);
      if (!type || !payload) return [];
      return [
        {
          id: row.id,
          occurredAt: row.createdAt.toISOString(),
          type,
          flightId: row.aggregateId,
          flightNumber: numbers.get(row.aggregateId) ?? '',
          seatNumber: payload.seatNumber,
          status: payload.status,
        },
      ];
    });
  }
}

export function activityDraft(
  event: DomainEvent<unknown>,
): { flightId: string; seatNumber: string | null; status: string | null } | null {
  if (!ACTIVITY_TYPES.includes(event.eventType as (typeof ACTIVITY_TYPES)[number])) return null;
  if (!event.payload || typeof event.payload !== 'object') return null;
  const payload = event.payload as Record<string, unknown>;
  if ('code' in payload) return null;
  const flightId = typeof payload.flightId === 'string' ? payload.flightId : event.aggregateId;
  const seatNumber = typeof payload.seatNumber === 'string' ? payload.seatNumber : null;
  const status =
    typeof payload.status === 'string'
      ? payload.status
      : statusFor(event.eventType as ActivityType);
  return { flightId, seatNumber, status };
}

export function activityPayload(draft: {
  seatNumber: string | null;
  status: string | null;
}): Prisma.InputJsonValue {
  return { seatNumber: draft.seatNumber, status: draft.status };
}

function statusFor(type: ActivityType): string | null {
  if (type === RealtimeEventType.SeatHeld) return 'HELD';
  if (type === RealtimeEventType.SeatBooked) return 'BOOKED';
  if (type === RealtimeEventType.SeatReleased || type === RealtimeEventType.SeatExpired) {
    return 'AVAILABLE';
  }
  return null;
}

function asActivityType(value: string): ActivityType | null {
  return ACTIVITY_TYPES.includes(value as ActivityType) ? (value as ActivityType) : null;
}

function readPayload(value: Prisma.JsonValue): { seatNumber: string | null; status: string | null } | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const seatNumber = 'seatNumber' in value && typeof value.seatNumber === 'string' ? value.seatNumber : null;
  const status = 'status' in value && typeof value.status === 'string' ? value.status : null;
  return { seatNumber, status };
}
