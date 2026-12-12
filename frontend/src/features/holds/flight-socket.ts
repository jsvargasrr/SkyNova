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

export function joinAdminRoom(): () => void {
  const socket = flightSocket();
  const join = () => {
    socket.emit('admin.join');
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
    if (!payload || typeof payload !== 'object' || !('flightId' in payload)) return;
    const flightId = payload.flightId;
    if (typeof flightId === 'string') onFlight(flightId);
  };
  socket.on('dashboard.updated', handler);
  return () => {
    socket.off('dashboard.updated', handler);
  };
}
