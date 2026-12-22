import { Button } from '../../components/Button';
import { Notice } from '../../components/Notice';
import { Panel } from '../../components/Panel';
import { useAuth } from '../../context/AuthContext';
import { useLeaderboard } from '../../hooks/queries';
import type { LeaderboardEntry } from '../../services/types';

/** @param top how many fans to list; all that the server sends when left out */
export function Leaderboard({ top, className = '' }: { top?: number; className?: string }) {
  const { user } = useAuth();
  const { data, isPending, error, refetch } = useLeaderboard();
  const listed = data?.leaderboard.slice(0, top) ?? [];
  const me = data?.me && !listed.some((entry) => entry.userId === data.me!.userId) ? data.me : null;

  return (
    <Panel title="Leaderboard" secondary className={className}>
      {isPending && <Notice>Loading the leaderboard…</Notice>}
      {error && !data && (
        <Notice action={<Button look="quiet" onClick={() => void refetch()}>Try again</Button>}>{error.message}</Notice>
      )}
      {data && listed.length === 0 && <Notice>Nobody has scored yet. The first prediction takes the lead.</Notice>}
      {listed.length > 0 && (
        <table className="stats">
          <thead>
            <tr>
              <th scope="col">Fan</th>
              <th scope="col">Exact</th>
              <th scope="col">Points</th>
            </tr>
          </thead>
          <tbody>
            {listed.map((entry) => (
              <Row key={entry.userId} entry={entry} mine={entry.userId === user?.id} />
            ))}
            {me && <Row entry={me} mine />}
          </tbody>
        </table>
      )}
    </Panel>
  );
}

function Row({ entry, mine }: { entry: LeaderboardEntry; mine: boolean }) {
  return (
    <tr className={mine ? 'bg-raised' : ''}>
      <th scope="row" className="w-full max-w-0">
        <span className="flex gap-3">
          <span className="w-6 shrink-0 text-soft">{entry.rank}</span>
          <span className="truncate">{entry.name}</span>
          {mine && <span className="text-live">You</span>}
        </span>
      </th>
      <td className="whitespace-nowrap text-soft">
        {entry.correct} of {entry.predictions}
      </td>
      <td className="font-bold">{entry.points}</td>
    </tr>
  );
}
