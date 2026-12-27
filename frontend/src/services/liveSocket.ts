import { Client, ReconnectionTimeMode } from '@stomp/stompjs';
import type { Ball, ChatMessage, CommentaryLine, LeaderboardData, StateNotice } from './types';

export interface SocketHandlers {
  onConnected(): void;
  onDisconnected(offline: boolean): void;
  onBall(ball: Ball): void;
  onCommentary(line: CommentaryLine): void;
  onChat(message: ChatMessage): void;
  onLeaderboard(leaderboard: LeaderboardData): void;
  onState(notice: StateNotice): void;
}

const HEARTBEAT_MS = 10_000;

/** Follows a match over STOMP and reconnects by itself. Returns a function that closes the connection for good. */
export function openLiveSocket(matchId: string, handlers: SocketHandlers): () => void {
  const apiUrl = import.meta.env.VITE_API_URL?.trim();
  const wsBase = apiUrl
    ? `${apiUrl.replace(/^http/, 'ws').replace(/\/$/, '')}/ws`
    : `${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${window.location.host}/ws`;

  const client = new Client({
    brokerURL: `${wsBase}?matchId=${encodeURIComponent(matchId)}`,
    // The delay doubles after every failure. It starts at a random value, so that after a server restart the clients
    // do not all come back in the same instant.
    reconnectDelay: 500 + Math.random() * 1000,
    maxReconnectDelay: 15_000,
    reconnectTimeMode: ReconnectionTimeMode.EXPONENTIAL,
    connectionTimeout: 8000,
    heartbeatIncoming: HEARTBEAT_MS,
    heartbeatOutgoing: HEARTBEAT_MS,
    // Without this, closing a dead connection waits for an answer that never comes.
    discardWebsocketOnCommFailure: true,
    onConnect() {
      const follow = <T>(topic: string, handle: (message: T) => void) =>
        client.subscribe(`/topic/matches/${matchId}/${topic}`, (frame) => handle(JSON.parse(frame.body) as T));
      follow('balls', handlers.onBall);
      follow('commentary', handlers.onCommentary);
      follow('chat', handlers.onChat);
      follow('leaderboard', handlers.onLeaderboard);
      follow('state', handlers.onState);
      handlers.onConnected();
    },
    onWebSocketClose: () => handlers.onDisconnected(!navigator.onLine),
  });

  // The browser notices these long before a heartbeat fails.
  const reconnectNow = () => {
    if (!client.connected) {
      void client.deactivate({ force: true }).then(() => client.activate());
    }
  };
  const onOffline = () => client.forceDisconnect();
  const onVisible = () => document.visibilityState === 'visible' && reconnectNow();
  window.addEventListener('online', reconnectNow);
  window.addEventListener('offline', onOffline);
  document.addEventListener('visibilitychange', onVisible);
  client.activate();

  return () => {
    window.removeEventListener('online', reconnectNow);
    window.removeEventListener('offline', onOffline);
    document.removeEventListener('visibilitychange', onVisible);
    void client.deactivate({ force: true });
  };
}