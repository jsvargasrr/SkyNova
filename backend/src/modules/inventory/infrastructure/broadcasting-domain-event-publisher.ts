import { Injectable, Logger } from '@nestjs/common';
import type { ActivityEntry, DomainEvent } from '@skynova/shared';
import { activityDraft, activityPayload } from '../../dashboard/activity.query';
import { PrismaService } from '../../../prisma/prisma.service';
import { RealtimeGateway } from '../../realtime/realtime.gateway';
import { DomainEventPublisher } from '../application/domain-event-publisher';

@Injectable()
export class BroadcastingDomainEventPublisher extends DomainEventPublisher {
  private readonly logger = new Logger('DomainEvent');

  constructor(
    private readonly realtime: RealtimeGateway,
    private readonly prisma: PrismaService,
  ) {
    super();
  }

  publish(event: DomainEvent<unknown>): void {
    this.logger.log(`${event.eventType} ${event.aggregateId}`);
    this.realtime.broadcast(event);
    const draft = activityDraft(event);
    if (!draft) return;
    void this.record(event, draft);
  }

  private async record(
    event: DomainEvent<unknown>,
    draft: { flightId: string; seatNumber: string | null; status: string | null },
  ): Promise<void> {
    try {
      const flight = await this.prisma.flight.findUnique({
        where: { id: draft.flightId },
        select: { flightNumber: true },
      });
      const row = await this.prisma.auditLog.create({
        data: {
          action: event.eventType,
          aggregate: 'flight',
          aggregateId: draft.flightId,
          payload: activityPayload(draft),
        },
      });
      const entry: ActivityEntry = {
        id: row.id,
        occurredAt: row.createdAt.toISOString(),
        type: event.eventType as ActivityEntry['type'],
        flightId: draft.flightId,
        flightNumber: flight?.flightNumber ?? '',
        seatNumber: draft.seatNumber,
        status: draft.status,
      };
      this.realtime.emitActivity(entry);
    } catch (error) {
      this.logger.error(
        'Activity record failed',
        error instanceof Error ? error.stack : undefined,
      );
    }
  }
}
