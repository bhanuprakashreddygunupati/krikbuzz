import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLive } from '../context/MatchContext';

/** The name of the site, which match this is, whether it is live, and the account. */
export function TopBar() {
  const match = useLive((state) => state.match);
  const { user, signOut, requireSignIn } = useAuth();
  return (
    <header className="bg-board">
      <div className="mx-auto flex h-12 max-w-[88rem] items-center gap-3 px-4 md:px-6">
        <Link to="/" className="text-xl font-extrabold font-stretch-expanded">
          Krikbuzz
        </Link>
        <LiveBadge />
        {match && (
          <p className="truncate text-soft max-md:hidden">
            {match.title}, {match.format} at {match.venue}
          </p>
        )}
        <div className="ml-auto flex min-w-0 items-center gap-3">
          {user ? (
            <>
              <span className="truncate font-medium">{user.name}</span>
              <button type="button" onClick={signOut} className="h-10 shrink-0 font-medium text-soft hover:text-ink">
                Sign out
              </button>
            </>
          ) : (
            <button type="button" onClick={() => void requireSignIn()} className="h-10 shrink-0 font-bold hover:text-live">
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
  offline: 'You are offline',
};

/** Green while the match is live and this page follows it, orange when the connection is lost. */
function LiveBadge() {
  const connection = useLive((state) => state.connection);
  const status = useLive((state) => state.match?.status);
  const lastSeq = useLive((state) => state.match?.lastSeq);
  const lost = connection === 'reconnecting' || connection === 'offline';
  const live = connection === 'live' && status === 'LIVE';
  return (
    <span role="status" className={`inline-flex shrink-0 items-center gap-2 font-bold ${lost ? 'text-event' : live ? 'text-live' : 'text-soft'}`}>
      {/* The dot beats once for every ball that arrives. */}
      <span key={live ? lastSeq : connection} className={`size-2.5 rounded-full bg-current ${live ? 'animate-beat' : ''}`} />
      {connection === 'live' ? MATCH_STATUS[status ?? 'LIVE'] : CONNECTION[connection]}
    </span>
  );
}
