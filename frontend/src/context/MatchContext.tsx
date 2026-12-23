import { useQueryClient } from '@tanstack/react-query';
import { createContext, type ReactNode, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import { keys } from '../hooks/queries';
import { api } from '../services/api';
import { range } from '../services/format';
import { LiveMatch, type LiveState } from '../services/liveMatch';
import { openLiveSocket } from '../services/liveSocket';
import { session } from '../services/session';
import type { ChatMessage, InningsSummary, LeaderboardData, Match, Prediction, StateNotice } from '../services/types';
import { useToast } from './ToastContext';

const MatchContext = createContext<LiveMatch | null>(null);
const MAX_CHAT = 200;

/** Follows one match. Balls and commentary go to LiveMatch, everything else to the query cache. */
export function MatchProvider({ matchId, children }: { matchId: string; children: ReactNode }) {
  const queries = useQueryClient();
  const toast = useToast();
  const [live] = useState(
    () =>
      new LiveMatch({
        match: () => api.match(matchId),
        balls: (since) => api.balls(matchId, since),
        commentary: (since) => api.commentary(matchId, since),
      }),
  );

  useEffect(() => {
    const onChat = (message: ChatMessage) =>
      queries.setQueryData<ChatMessage[]>(keys.chat(matchId), (known) =>
        !known || known.some(({ id }) => id === message.id) ? known : [...known, message].slice(-MAX_CHAT),
      );

    const onLeaderboard = ({ leaderboard }: LeaderboardData) => {
      const userId = session.get()?.user.id;
      const key = keys.leaderboard(matchId, userId);
      const listed = leaderboard.find((entry) => entry.userId === userId);
      queries.setQueryData<LeaderboardData>(key, (known) => ({ leaderboard, me: listed ?? known?.me ?? null }));
      if (userId && !listed) {
        // Only the server knows a place below the list. The delay spreads the requests of all these fans.
        setTimeout(() => void queries.invalidateQueries({ queryKey: key }), Math.random() * 3000);
      }
    };

    const onSettled = (notice: Extract<StateNotice, { type: 'over-settled' }>) => {
      const userId = session.get()?.user.id;
      if (!userId || notice.cycle !== live.getState().match?.cycle) {
        return;
      }
      queries.setQueryData<Prediction[]>(keys.predictions(matchId, notice.cycle, userId), (known) =>
        known?.map((prediction) => {
          if (prediction.innings !== notice.innings || prediction.over !== notice.over) {
            return prediction;
          }
          const points = notice.points[prediction.bucket];
          toast(
            `Over ${notice.over + 1} went for ${notice.runs}. You said ${range(prediction.bucket)}: ${points > 0 ? `+${points} points` : 'no points'}.`,
          );
          return { ...prediction, status: 'SETTLED', points, runs: notice.runs };
        }),
      );
    };

    const onState = (notice: StateNotice) => {
      if (notice.type === 'play-resumed') {
        live.onPlayResumed(notice.match);
      } else if (notice.type === 'over-settled') {
        onSettled(notice);
      } else {
        queries.setQueryData<InningsSummary[]>(keys.summaries(matchId, notice.cycle), (known = []) => [
          ...known.filter(({ innings }) => innings !== notice.summary.innings),
          notice.summary,
        ]);
      }
    };

    let connectedBefore = false;
    live.start();
    const closeSocket = openLiveSocket(matchId, {
      onConnected: () => {
        void live.onConnected();
        if (connectedBefore) {
          // Chat, points and predictions may have moved on during the interruption.
          void queries.invalidateQueries({ queryKey: keys.all(matchId) });
        }
        connectedBefore = true;
      },
      onDisconnected: (offline) => live.onDisconnected(offline),
      onBall: (ball) => live.onBall(ball),
      onCommentary: (line) => live.onCommentary(line),
      onChat,
      onLeaderboard,
      onState,
    });
    return () => {
      closeSocket();
      live.close();
    };
  }, [live, matchId, queries, toast]);

  return <MatchContext value={live}>{children}</MatchContext>;
}

/** A part of the live state. The component renders again only when that part changes. */
export function useLive<T>(select: (state: LiveState) => T): T {
  const live = useContext(MatchContext)!;
  return useSyncExternalStore(live.subscribe, () => select(live.getState()));
}

/**
 * The same, for pages that may sit outside a match — the home page and its header. Returns null when no match is
 * being followed.
 */
export function useOptionalLive<T>(select: (state: LiveState) => T): T | null {
  const live = useContext(MatchContext);
  return useSyncExternalStore(
    live?.subscribe ?? (() => () => {}),
    () => (live ? select(live.getState()) : null),
  );
}

/** The match, for everything that is only shown once it has loaded. */
export function useMatch(): Match {
  return useLive((state) => state.match)!;
}
