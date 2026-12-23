import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useOptionalLive } from '../context/MatchContext';
import { SoundToggle } from '../components/SoundToggle';

/** The name of the site, which match this is, whether it is live, and the account. */
export function TopBar() {
  const match = useOptionalLive((state) => state.match);
  const { user, signOut, requireSignIn } = useAuth();
  return (
    <header className="top-bar safe-top sticky top-0 z-40">
      <div className="mx-auto flex h-14 max-w-[88rem] items-center gap-2 px-3 sm:gap-3 sm:px-4 md:px-6">
        <Link to="/" className="flex shrink-0 items-center gap-2 py-2 text-lg font-extrabold font-stretch-expanded sm:text-xl">
          <span className="size-2.5 rounded-full bg-live shadow-[0_0_12px_color-mix(in_srgb,var(--color-live)_70%,transparent)]" />
          Krikbuzz
        </Link>
        <LiveBadge />
        {match && (
          <p className="truncate text-soft max-md:hidden">
            {match.title}, {match.format} at {match.venue}
          </p>
        )}
        <div className="ml-auto flex min-w-0 items-center gap-2 sm:gap-3">
          <SoundToggle />
          {user ? (
            <>
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-raised text-sm font-bold text-sky">
                {user.name.slice(0, 1).toUpperCase()}
              </span>
              <span className="truncate font-medium max-sm:hidden">{user.name}</span>
              <button type="button" onClick={signOut} className="h-10 shrink-0 font-medium text-soft hover:text-ink">
                Sign out
              </button>
            </>
          ) : (
            <button type="button" onClick={() => void requireSignIn()} className="h-9 shrink-0 rounded-full border border-line px-4 font-bold hover:border-live hover:text-live">
              Sign in
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

const MATCH_STATUS = { LIVE: 'Live', INNINGS_BREAK: 'Innings break', COMPLETED: 'Match over' };
const CONNECTION = {
  connecting: 'Connecting',
  'catching-up': 'Catching up',
  reconnecting: 'Reconnecting',
  offline: 'Offline',
};

/** Green pill while the match is live and this page follows it, orange when the connection is lost. */
function LiveBadge() {
  const connection = useOptionalLive((state) => state.connection);
  const status = useOptionalLive((state) => state.match?.status);
  const lastSeq = useOptionalLive((state) => state.match?.lastSeq);
  if (connection === null) {
    return null;
  }
  const lost = connection === 'reconnecting' || connection === 'offline';
  const live = connection === 'live' && status === 'LIVE';
  const wording = connection === 'live' ? MATCH_STATUS[status ?? 'LIVE'] : CONNECTION[connection];
  return (
    <span
      role="status"
      aria-label={wording}
      title={wording}
      className={`inline-flex h-7 min-w-0 shrink items-center gap-2 rounded-full px-3 text-[13px] font-bold ${
        lost
          ? 'bg-event/15 text-event shadow-[0_0_18px_-4px_color-mix(in_srgb,var(--color-event)_60%,transparent)]'
          : live
            ? 'bg-live/15 text-live shadow-[0_0_18px_-4px_color-mix(in_srgb,var(--color-live)_60%,transparent)]'
            : 'bg-panel text-soft'
      }`}
    >
      {/* The dot beats once for every ball that arrives. */}
      <span key={live ? lastSeq : connection} className={`size-2 shrink-0 rounded-full bg-current ${live ? 'animate-beat' : ''}`} />
      <span className="truncate max-[419px]:hidden">{wording}</span>
    </span>
  );
}
