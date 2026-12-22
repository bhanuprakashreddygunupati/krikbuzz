import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import { useMatch } from '../context/MatchContext';
import { api } from '../services/api';
import type { Bucket, OverRef, Prediction } from '../services/types';

export const keys = {
  all: (matchId: string) => ['match', matchId] as const,
  chat: (matchId: string) => ['match', matchId, 'chat'] as const,
  leaderboard: (matchId: string, userId?: string) => ['match', matchId, 'leaderboard', userId ?? null] as const,
  predictions: (matchId: string, cycle: number, userId: string) =>
    ['match', matchId, 'predictions', cycle, userId] as const,
  summaries: (matchId: string, cycle: number) => ['match', matchId, 'summaries', cycle] as const,
};

export function useLeaderboard() {
  const { id } = useMatch();
  const { user } = useAuth();
  return useQuery({ queryKey: keys.leaderboard(id, user?.id), queryFn: () => api.leaderboard(id) });
}

/** What the signed-in fan has predicted in the current game. */
export function useMyPredictions() {
  const { id, cycle } = useMatch();
  const { user } = useAuth();
  return useQuery({
    queryKey: keys.predictions(id, cycle, user?.id ?? ''),
    queryFn: () => api.myPredictions(id),
    enabled: user !== null,
  });
}

export function usePredict() {
  const { id, cycle } = useMatch();
  const { user, requireSignIn } = useAuth();
  const queries = useQueryClient();
  return useMutation({
    mutationFn: async ({ over, bucket }: { over: OverRef; bucket: Bucket }) => {
      if (!(await requireSignIn('Create an account to save your prediction and earn points.'))) {
        return null;
      }
      return api.predict(id, over, bucket);
    },
    onSuccess: async (saved) => {
      if (saved && user) {
        queries.setQueryData<Prediction[]>(keys.predictions(id, cycle, user.id), (known = []) => [...known, saved]);
      }
      await queries.invalidateQueries({ queryKey: [...keys.all(id), 'predictions'] });
    },
    onError: () => queries.invalidateQueries({ queryKey: [...keys.all(id), 'predictions'] }),
  });
}

export function useSummaries() {
  const { id, cycle } = useMatch();
  return useQuery({ queryKey: keys.summaries(id, cycle), queryFn: () => api.summaries(id) });
}

export function useChat() {
  const { id } = useMatch();
  return useQuery({ queryKey: keys.chat(id), queryFn: () => api.chat(id) });
}
