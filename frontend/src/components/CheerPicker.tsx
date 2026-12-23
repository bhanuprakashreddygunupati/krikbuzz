import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLive } from '../context/MatchContext';
import { cheerFor, countryOf, guessCountry, myTeam } from '../services/fanMood';

/**
 * "Who are you cheering for?" — the answer decides whether a six is fireworks or heartbreak. It defaults to the
 * team of the country this fan belongs to (their account's mobile country, or their timezone), and the fan can
 * always pick the other lot.
 */
export function CheerPicker() {
  const match = useLive((state) => state.match);
  const { user } = useAuth();
  const [team, setTeam] = useState<string | null>(() => myTeam(match));
  useEffect(() => {
    const refresh = () => setTeam(myTeam(match));
    window.addEventListener('krikbuzz:session', refresh);
    return () => window.removeEventListener('krikbuzz:session', refresh);
  }, [match]);
  if (!match || match.teams.length !== 2) {
    return null;
  }
  const home = countryOf(user?.country ?? guessCountry() ?? '');

  return (
    <div role="group" aria-label="Who are you cheering for" className="flex items-center gap-2">
      <span className="text-[12px] font-bold uppercase tracking-wide text-soft max-sm:hidden">Cheering for</span>
      {match.teams.map((each) => (
        <button
          key={each.id}
          type="button"
          aria-pressed={team === each.id}
          onClick={() => {
            cheerFor(team === each.id ? null : each.id);
            setTeam(team === each.id ? null : each.id);
          }}
          className={`h-9 rounded-full border px-3 text-[12px] font-bold transition-colors ${
            team === each.id
              ? 'border-live bg-live/15 text-live shadow-[0_0_18px_-4px_color-mix(in_srgb,var(--color-live)_65%,transparent)]'
              : 'border-line text-soft hover:border-control hover:text-ink'
          }`}
        >
          {each.shortName}
          {home === each.id && ' · home'}
        </button>
      ))}
    </div>
  );
}
