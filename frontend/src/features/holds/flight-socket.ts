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
