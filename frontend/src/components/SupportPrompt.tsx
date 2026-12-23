import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useMatch } from '../context/MatchContext';
import { cheerFor, myTeam, teamOfCountry } from '../services/fanMood';
import { Button } from './Button';
import { Dialog } from './Dialog';

const ASKED = 'krikbuzz.askedSupport';

/**
 * A fan's own country decides whose side they are on. When the match on screen is between two other countries, they
 * get asked — once per match and sign-in — which country carries their cheer today.
 */
export function SupportPrompt() {
  const match = useMatch();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const shown = useRef('');

  useEffect(() => {
    const recheck = () => {
      if (!user?.country || !match) {
        return;
      }
      const home = teamOfCountry(user.country);
      if (home && match.teams.some((team) => team.id === home)) {
        return; // their country is playing: fanMood already cheers for home
      }
      if (myTeam(match) !== null) {
        return; // someone already carries their cheer
      }
      const key = `${match.id}:${user.id}`;
      if (shown.current === key || sessionStorage.getItem(ASKED) === key) {
        return;
      }
      shown.current = key;
      try {
        sessionStorage.setItem(ASKED, key);
      } catch {
        /* private windows: asking again later is not the end of the world */
      }
      setOpen(true);
    };
    recheck();
    window.addEventListener('krikbuzz:session', recheck);
    return () => window.removeEventListener('krikbuzz:session', recheck);
  }, [user, match]);

  function choose(teamId: string | null) {
    cheerFor(teamId);
    setOpen(false);
    window.dispatchEvent(new Event('krikbuzz:session'));
  }

  if (!open) {
    return null;
  }
  return (
    <Dialog title="Who are you supporting today?" onClose={() => setOpen(false)}>
      <p className="mb-5 text-soft">
        Your home country is not playing in {match.title}. Tell us which country has your cheer for this one.
      </p>
      <div className="grid gap-3">
        {match.teams.map((team) => (
          <Button key={team.id} look="quiet" className="h-11 justify-between px-5" onClick={() => choose(team.id)}>
            {team.name}
            <span aria-hidden="true">→</span>
          </Button>
        ))}
        <button
          type="button"
          onClick={() => choose(null)}
          className="h-10 font-medium text-soft underline underline-offset-4 hover:text-ink"
        >
          Just watching, no cheer
        </button>
      </div>
    </Dialog>
  );
}
