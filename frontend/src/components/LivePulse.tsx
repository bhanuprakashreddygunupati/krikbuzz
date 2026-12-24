import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { api } from '../services/api';
import { openLiveSocket } from '../services/liveSocket';
import type { Ball, Match } from '../services/types';

/** How often the feeds are reconciled with the server while balls are flying. */
const SYNC_EVERY_MS = 8_000;

/**
 * Keeps the score live everywhere it is shown — the home hero, the live tile, the matches hub — not only in the
 * match centre. It follows the current match over the same socket the match centre uses, writes every ball's
 * score straight into the page caches, and reconciles the feeds now and then. Renders nothing at all.
 */
export function LivePulse() {
  const queries = useQueryClient();
  // The same key the home page uses, so the two share one request; it also keeps the feed itself fresh.
  const { data: feed } = useQuery({ queryKey: ['home'], queryFn: api.home, refetchInterval: 45_000 });
  const featured = feed?.matches.find((match) => match.status === 'LIVE' || match.status === 'INNINGS_BREAK') ?? feed?.matches[0];
  const matchId = featured?.id;

  useEffect(() => {
    if (!matchId) {
      return;
    }
    let lastSync = Date.now();

    const patch = (ball: Ball) => {
      // Every display of the current score on the home page and the hub reads one of these caches.
      for (const key of [['home', 'detail', matchId], ['matches-hub', 'detail', matchId]]) {
        queries.setQueryData<Match>(key, (known) =>
          known ? { ...known, currentScore: ball.score, status: ball.score.status, lastSeq: ball.seq } : known,
        );
      }
      if (Date.now() - lastSync > SYNC_EVERY_MS) {
        lastSync = Date.now();
        void queries.invalidateQueries({ queryKey: ['home'] });
        void queries.invalidateQueries({ queryKey: ['matches-hub', 'home'] });
      }
    };

    const settle = () => {
      // An innings ended, play resumed or the match is over: ask the server for the whole picture.
      void queries.invalidateQueries({ queryKey: ['home'] });
      void queries.invalidateQueries({ queryKey: ['matches-hub', 'home'] });
      void queries.invalidateQueries({ queryKey: ['matches-hub', 'detail', matchId] });
    };

    return openLiveSocket(matchId, {
      onConnected: settle,
      onDisconnected: () => {},
      onBall: patch,
      onCommentary: () => {},
      onChat: () => {},
      onLeaderboard: () => {},
      onState: settle,
    });
  }, [matchId, queries]);

  return null;
}
