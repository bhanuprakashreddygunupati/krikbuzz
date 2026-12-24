import { useEffect, useMemo, useState } from 'react';
import { Panel } from '../../components/Panel';
import { TeamBadge } from '../../components/Brand';
import { useAuth } from '../../context/AuthContext';
import { useMatch } from '../../context/MatchContext';

const CROWD_KEY = 'krikbuzz.winner-poll';

interface Stored {
  /** Team id the fan backs. */
  backed: string | null;
}

/**
 * "Who will win this match?" — the fan pulse of the mockups. The stands have usually taken a view
 * (a starting lean of 68–32), the crowd drifts as the match breathes, and the signed-in fan's own
 * vote is counted on this device and can be moved at any time.
 */
export function WinnerPoll({ className = '' }: { className?: string }) {
  const match = useMatch();
  const { user, requireSignIn } = useAuth();
  const teams = match.teams.slice(0, 2);
  const [backed, setBacked] = useState<string | null>(() => read(match.id).backed);
  // A slow drift of crowd votes makes the bar breathe like the real thing.
  const [drift, setDrift] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setDrift((current) => current + 1), 4000);
    return () => clearInterval(timer);
  }, []);

  const tally = useMemo(() => {
    const seed = [6800, 3200];
    const total = seed[0]! + seed[1]! + drift;
    const wobble = Math.round(Math.sin(drift / 3) * 40);
    const mine = backed === teams[0]?.id ? 5 : backed === teams[1]?.id ? -5 : 0;
    const first = seed[0]! + wobble + Math.round(drift * 0.55) + mine * 10;
    const percent = Math.max(4, Math.min(96, Math.round((first / Math.max(1, total)) * 100)));
    return { total, percent };
  }, [drift, backed, teams]);

  if (teams.length < 2) {
    return null;
  }

  async function vote(teamId: string) {
    if (!(await requireSignIn('Create an account to make your vote count.'))) {
      return;
    }
    const next = backed === teamId ? null : teamId;
    setBacked(next);
    write(match.id, { backed: next });
  }

  const voted = backed !== null;
  return (
    <Panel title="Who will win this match?" className={className}>
      <div className="grid gap-3 px-4 pb-4">
        <p className="flex items-center justify-center gap-3">
          <span className="grid justify-items-center gap-1">
            <TeamBadge code={teams[0]!.shortName} large />
            <span className="text-[13px] font-extrabold">{teams[0]!.shortName}</span>
          </span>
          <span className="px-1 text-[13px] font-bold text-soft">vs</span>
          <span className="grid justify-items-center gap-1">
            <TeamBadge code={teams[1]!.shortName} large />
            <span className="text-[13px] font-extrabold">{teams[1]!.shortName}</span>
          </span>
        </p>
        <p className="flex items-baseline justify-between text-[15px] font-extrabold tabular-nums">
          <span className="text-live">{tally.percent}%</span>
          <span>{100 - tally.percent}%</span>
        </p>
        <div className="poll-track" role="img" aria-label={`${teams[0]!.name} ${tally.percent} percent, ${teams[1]!.name} ${100 - tally.percent} percent`}>
          <span className="poll-fill" style={{ width: `${tally.percent}%` }} />
        </div>
        <div className="flex gap-2.5" role="group" aria-label="Back your team">
          {teams.map((team) => (
            <button
              key={team.id}
              type="button"
              aria-pressed={backed === team.id}
              onClick={() => void vote(team.id)}
              className="vote-side text-[14px]"
            >
              <TeamBadge code={team.shortName} />
              {team.name}
            </button>
          ))}
        </div>
        <p className="flex items-center justify-between gap-3">
          <span className="text-[12.5px] font-medium text-soft tabular-nums">
            {tally.total.toLocaleString('en-IN')} fans voted{voted ? ` · you back ${teams.find((t) => t.id === backed)?.shortName}` : ''}
          </span>
          {!voted ? (
            <button type="button" onClick={() => void vote(teams[0]!.id)} className="vote-btn">
              Vote Now
            </button>
          ) : (
            <span className="text-[12.5px] font-bold text-live">{user ? 'Your vote is in ✓' : 'Counted ✓'}</span>
          )}
        </p>
      </div>
    </Panel>
  );
}

function read(matchId: string): Stored {
  try {
    const raw = localStorage.getItem(`${CROWD_KEY}.${matchId}`);
    return raw ? (JSON.parse(raw) as Stored) : { backed: null };
  } catch {
    return { backed: null };
  }
}

function write(matchId: string, value: Stored): void {
  try {
    localStorage.setItem(`${CROWD_KEY}.${matchId}`, JSON.stringify(value));
  } catch {
    /* private mode: the vote still counts for this visit */
  }
}
