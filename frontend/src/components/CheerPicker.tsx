import { useState } from 'react';
import { useLive } from '../context/MatchContext';
import { cheerFor, countryOf, guessCountry, myTeam } from '../services/fanMood';

/**
 * "Who are you cheering for?" — the answer decides whether a six is fireworks or heartbreak. It defaults to the
 * team of the country this fan is watching from, and the fan can always pick the other lot.
 */
export function CheerPicker() {
  const match = useLive((state) => state.match);
  const [team, setTeam] = useState<string | null>(() => myTeam(match));
  if (!match || match.teams.length !== 2) {
    return null;
  }
  const home = countryOf(guessCountry() ?? '');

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
