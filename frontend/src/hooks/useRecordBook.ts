import { useQuery } from '@tanstack/react-query';
import { loadRecordBook } from '../services/matchRecords';

const BOOK_REFRESH_MS = 30_000;

/**
 * Every game in the books, read in full. It refreshes on its own, so a match that finishes shows up in the
 * highlights and moves the player ratings without a reload.
 */
export function useRecordBook(matchId: string) {
  return useQuery({
    queryKey: ['record-book', matchId],
    queryFn: () => loadRecordBook(matchId),
    refetchInterval: BOOK_REFRESH_MS,
  });
}
