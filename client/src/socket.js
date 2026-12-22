import { io } from 'socket.io-client';

const SERVER_URL = import.meta.env.VITE_SERVER_URL || 'http://localhost:4000';

export const socket = io(SERVER_URL, {
  autoConnect: false,
  // WebSocket first: polling adds a round-trip of latency to every tap
  // on some mobile networks; polling remains as a fallback.
  transports: ['websocket', 'polling'],
  // Snappy, bounded reconnection so a brief network drop recovers
  // fast without hammering the server.
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 500,
  reconnectionDelayMax: 5000,
  randomizationFactor: 0.4,
  timeout: 10000,
});

export function connectSocket() {
  if (!socket.connected) socket.connect();
}
