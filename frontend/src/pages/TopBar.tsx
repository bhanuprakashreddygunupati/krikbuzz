import { BarChart3, Home, Play, Trophy, UserRound, Users } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useOptionalLive } from '../context/MatchContext';
import { SoundToggle } from '../components/SoundToggle';
import { Brand } from '../components/Brand';

/** The broadcast bar of the arena: brand, section pills, match search and the fan's own corner. */
export function TopBar() {
  const match = useOptionalLive((state) => state.match);
  const { user, signOut, requireSignIn } = useAuth();
  const { pathname } = useLocation();
  const onMatch = pathname.startsWith('/matches/');
  return (
    <header className="top-bar safe-top sticky top-0 z-40">
      <div className="mx-auto flex h-16 max-w-[88rem] items-center gap-3 px-3 sm:px-4 md:px-6">
        <Brand />
        <MainNav pathname={pathname} />
        {onMatch && <LiveBadge />}
        {match && (
          <p className="truncate text-soft max-2xl:hidden">
            {match.title}, {match.format} at {match.venue}
          </p>
        )}
        <div className="ml-auto flex min-w-0 items-center gap-2 sm:gap-3">
          <MatchSearch />
          <SoundToggle />
          {user ? (
            <>
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-raised text-sm font-bold text-sky max-sm:hidden">
                {user.name.slice(0, 1).toUpperCase()}
              </span>
              <span className="truncate font-medium max-md:hidden">{user.name}</span>
              <button type="button" onClick={signOut} className="h-10 shrink-0 font-medium text-soft hover:text-ink">
                Sign out
              </button>
            </>
          ) : (
            <button type="button" onClick={() => void requireSignIn()} className="signin-btn">
              <UserRound size={17} aria-hidden />
              Sign in
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

type NavItem = { to: string; label: string; icon: typeof Home; current: (path: string) => boolean };
const NAV: NavItem[] = [
  { to: '/', label: 'Home', icon: Home, current: (path: string) => path === '/' },
  { to: '/matches', label: 'Matches', icon: Trophy, current: (path: string) => path === '/matches' },
  { to: '/matches/demo', label: 'Live', icon: Play, current: (path: string) => path === '/matches/demo' },
  { to: '/matches/demo/predict', label: 'Predictions', icon: BarChart3, current: (path: string) => path.endsWith('/predict') },
  { to: '/matches/demo/fans', label: 'Fan Zone', icon: Users, current: (path: string) => path.endsWith('/fans') },
];

/** The five sections of the site, as in the mockup. Hidden on phones, where the bottom bar takes over. */
function MainNav({ pathname }: { pathname: string }) {
  return (
    <nav aria-label="Main" className="ml-2 hidden lg:block">
      <ul className="flex items-center gap-1">
        {NAV.map(({ to, label, icon: Icon, current }) => (
          <li key={label}>
            <Link to={to} aria-current={current(pathname) ? 'page' : undefined} className="nav-pill">
              <Icon size={16} aria-hidden />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Search filters the home cards as you type; from anywhere else it takes you home with the same words. */
function MatchSearch() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [params, setParams] = useSearchParams();
  const [text, setText] = useState(params.get('q') ?? '');
  const atHome = pathname === '/';

  function type(value: string) {
    setText(value);
    if (atHome) {
      if (value) {
        setParams({ q: value }, { replace: true });
      } else {
        setParams({}, { replace: true });
      }
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!atHome) {
      navigate(text ? `/?q=${encodeURIComponent(text)}` : '/');
    }
  }

  return (
    <form role="search" onSubmit={submit} className="max-md:hidden">
      <label htmlFor="match-search" className="sr-only">
        Search matches
      </label>
      <input
        id="match-search"
        type="search"
        value={text}
        onChange={(event) => type(event.target.value)}
        placeholder="Search matches…"
        autoComplete="off"
        enterKeyHint="search"
        className="search-box"
      />
    </form>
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
