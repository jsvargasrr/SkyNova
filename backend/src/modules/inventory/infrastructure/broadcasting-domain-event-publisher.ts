import { Injectable, Logger } from '@nestjs/common';
import type { DomainEvent } from '@skynova/shared';
import { RealtimeGateway } from '../../realtime/realtime.gateway';
import { DomainEventPublisher } from '../application/domain-event-publisher';

@Injectable()
export class BroadcastingDomainEventPublisher extends DomainEventPublisher {
  private readonly logger = new Logger('DomainEvent');

  constructor(private readonly realtime: RealtimeGateway) {
    super();
  }

  publish(event: DomainEvent<unknown>): void {
    this.logger.log(`${event.eventType} ${event.aggregateId}`);
    this.realtime.broadcast(event);
  }
}
