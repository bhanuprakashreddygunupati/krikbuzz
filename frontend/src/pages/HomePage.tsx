import { useQuery } from '@tanstack/react-query';
import { Link, Navigate } from 'react-router-dom';
import { Button } from '../components/Button';
import { api } from '../services/api';

/** Goes straight to the match when there is only one, which is how the demo runs. */
export function HomePage() {
  const { data: matches, error, refetch } = useQuery({ queryKey: ['matches'], queryFn: api.matches });
  if (matches?.length === 1) {
    return <Navigate to={`/matches/${matches[0]!.id}`} replace />;
  }
  return (
    <main className="mx-auto max-w-2xl p-6">
      <h1 className="mb-6 text-3xl font-extrabold font-stretch-expanded">Krikbuzz</h1>
      {error && (
        <>
          <p className="mb-4 text-soft">{error.message}</p>
          <Button look="quiet" onClick={() => void refetch()}>Try again</Button>
        </>
      )}
      {matches?.length === 0 && <p className="text-soft">No match is on right now.</p>}
      <ul className="grid gap-3">
        {matches?.map((match) => (
          <li key={match.id}>
            <Link to={`/matches/${match.id}`} className="block rounded-board bg-panel p-4 transition-colors hover:bg-raised">
              <span className="flex justify-between gap-4 text-soft">
                <span>{match.title}, {match.format}</span>
                {match.status === 'LIVE' && <span className="font-bold text-live">Live</span>}
              </span>
              {match.teams.map((team) => (
                <span key={team.id} className="flex justify-between text-lg font-bold tabular-nums">
                  {team.name}
                  <span>{team.runs === null ? 'Yet to bat' : `${team.runs}/${team.wickets} (${team.overs})`}</span>
                </span>
              ))}
              <span className="mt-1 block">{match.summary}</span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
