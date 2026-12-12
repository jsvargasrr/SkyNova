import { Logger } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import {
  RealtimeEventType,
  SeatStatus,
  type ActivityEntry,
  type DomainEvent,
  type SeatChangedPayload,
} from '@skynova/shared';
import type { Server, Socket } from 'socket.io';
import { z } from 'zod';
import { verifyAdminToken } from '../dashboard/admin-auth';

const joinSchema = z.object({ flightId: z.string().uuid() });
const seatPayload = z.object({
  flightId: z.string().uuid(),
  seatNumber: z.string(),
});

@WebSocketGateway()
export class RealtimeGateway {
  private readonly logger = new Logger(RealtimeGateway.name);

  @WebSocketServer()
  private server?: Server;

  @SubscribeMessage('flight.join')
  join(@ConnectedSocket() client: Socket, @MessageBody() body: unknown): void {
    const parsed = joinSchema.safeParse(body);
    if (!parsed.success) return;
    void client.join(flightRoom(parsed.data.flightId));
    this.logger.log(`join ${parsed.data.flightId}`);
  }

  @SubscribeMessage('flight.leave')
  leave(@ConnectedSocket() client: Socket, @MessageBody() body: unknown): void {
    const parsed = joinSchema.safeParse(body);
    if (!parsed.success) return;
    void client.leave(flightRoom(parsed.data.flightId));
  }

  @SubscribeMessage('admin.join')
  joinAdmin(@ConnectedSocket() client: Socket, @MessageBody() body: unknown): void {
    const parsed = z.object({ token: z.string().min(1) }).safeParse(body);
    if (!parsed.success || !verifyAdminToken(parsed.data.token)) return;
    void client.join(adminRoom);
  }

  @SubscribeMessage('admin.leave')
  leaveAdmin(@ConnectedSocket() client: Socket): void {
    void client.leave(adminRoom);
  }

  @SubscribeMessage('catalog.join')
  joinCatalog(@ConnectedSocket() client: Socket): void {
    void client.join(catalogRoom);
  }

  @SubscribeMessage('catalog.leave')
  leaveCatalog(@ConnectedSocket() client: Socket): void {
    void client.leave(catalogRoom);
  }

  broadcast(event: DomainEvent<unknown>): void {
    if (!this.server) return;
    const status = flightStatus(event);
    if (status) {
      this.server.to(adminRoom).emit(event.eventType, status);
      this.server.to(catalogRoom).emit(event.eventType, status);
      return;
    }
    const flightId = dashboardFlight(event);
    if (flightId) {
      this.server.to(adminRoom).emit(event.eventType, { flightId });
      return;
    }
    const payload = seatChange(event);
    if (!payload) return;
    this.server.to(flightRoom(payload.flightId)).emit(event.eventType, payload);
  }

  emitActivity(entry: ActivityEntry): void {
    this.server?.to(adminRoom).emit('activity.recorded', entry);
  }
}

const adminRoom = 'admin';
const catalogRoom = 'catalog';

function flightRoom(flightId: string): string {
  return `flight:${flightId}`;
}

function flightStatus(event: DomainEvent<unknown>): { flightId: string; status: string } | null {
  if (event.eventType !== RealtimeEventType.FlightStatusChanged) return null;
  const parsed = z
    .object({
      flightId: z.string().uuid(),
      status: z.enum(['SCHEDULED', 'DELAYED', 'CANCELLED', 'SOLD_OUT']),
    })
    .safeParse(event.payload);
  return parsed.success ? parsed.data : null;
}

function dashboardFlight(event: DomainEvent<unknown>): string | null {
  if (event.eventType !== RealtimeEventType.DashboardUpdated) return null;
  const parsed = z.object({ flightId: z.string().uuid() }).safeParse(event.payload);
  return parsed.success ? parsed.data.flightId : null;
}

function seatChange(event: DomainEvent<unknown>): SeatChangedPayload | null {
  const status = publicStatus(event.eventType);
  if (!status) return null;
  const parsed = seatPayload.safeParse(event.payload);
  if (!parsed.success) return null;
  return { ...parsed.data, status, version: event.version };
}

function publicStatus(eventType: RealtimeEventType): SeatChangedPayload['status'] | null {
  if (eventType === RealtimeEventType.SeatHeld) return SeatStatus.Held;
  if (eventType === RealtimeEventType.SeatBooked) return SeatStatus.Booked;
  if (eventType === RealtimeEventType.SeatReleased || eventType === RealtimeEventType.SeatExpired) {
    return SeatStatus.Available;
  }
  return null;
}
