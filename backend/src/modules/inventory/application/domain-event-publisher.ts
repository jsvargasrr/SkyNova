import type { DomainEvent } from '@skynova/shared';

export abstract class DomainEventPublisher {
  abstract publish(event: DomainEvent<unknown>): void;
}
