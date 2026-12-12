import { io, type Socket } from 'socket.io-client';

let current: Socket | undefined;

export function flightSocket(): Socket {
  if (!current) {
    current = io({ path: '/socket.io' });
  }
  return current;
}

export function subscribeFlightSocket(onChange: () => void): () => void {
  const socket = flightSocket();
  socket.on('connect', onChange);
  socket.on('disconnect', onChange);
  return () => {
    socket.off('connect', onChange);
    socket.off('disconnect', onChange);
  };
}

export function flightSocketConnected(): boolean {
  return flightSocket().connected;
}

export function joinAdminRoom(token: string): () => void {
  const socket = flightSocket();
  const join = () => {
    socket.emit('admin.join', { token });
  };
  join();
  socket.on('connect', join);
  return () => {
    socket.off('connect', join);
    socket.emit('admin.leave');
  };
}

export function subscribeDashboardUpdates(onFlight: (flightId: string) => void): () => void {
  const socket = flightSocket();
  const handler = (payload: unknown) => {
    const flightId = readFlightId(payload);
    if (flightId) onFlight(flightId);
  };
  socket.on('dashboard.updated', handler);
  socket.on('flight.status_changed', handler);
  return () => {
    socket.off('dashboard.updated', handler);
    socket.off('flight.status_changed', handler);
  };
}

export function joinCatalog(): () => void {
  const socket = flightSocket();
  const join = () => {
    socket.emit('catalog.join');
  };
  join();
  socket.on('connect', join);
  return () => {
    socket.off('connect', join);
    socket.emit('catalog.leave');
  };
}

export function subscribeFlightStatus(onFlight: (flightId: string) => void): () => void {
  const socket = flightSocket();
  const handler = (payload: unknown) => {
    const flightId = readFlightId(payload);
    if (flightId) onFlight(flightId);
  };
  socket.on('flight.status_changed', handler);
  return () => {
    socket.off('flight.status_changed', handler);
  };
}

function readFlightId(payload: unknown): string | null {
  if (!payload || typeof payload !== 'object' || !('flightId' in payload)) return null;
  return typeof payload.flightId === 'string' ? payload.flightId : null;
}
