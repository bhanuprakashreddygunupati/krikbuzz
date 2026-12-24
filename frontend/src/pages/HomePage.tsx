import { useQuery } from '@tanstack/react-query';
import {
  BarChart3, ChevronRight, Globe, Home as HomeIcon, LayoutGrid, MessageCircle, Play, Search, Sparkles, Timer, Trophy, Zap,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { FixturePopup } from '../features/matches/FixturePopup';
import { RecordPopup } from '../features/matches/RecordPopup';
import { HeroBroadcast } from '../features/home/HeroBroadcast';
import { UpcomingAds } from '../features/home/UpcomingAds';
import { RatingsTable, SeriesTable } from '../features/home/HomeTables';
import { useRecordBook } from '../hooks/useRecordBook';
import type { Corner } from '../features/matches/SeriesSchedules';
import { HomeFooter } from '../features/home/HomeFooter';
import {
  AskAiTile, FanChatTile, FixtureRows, LeaderboardTile, LiveMatchTile, PredictOverTile, ResultRows, ResultsTile,
  resultLinesOf, UpcomingTile, useNow, VibesBanner,
} from '../features/home/tiles';
import { api } from '../services/api';
import { type Fixture, type ResultLine, upcomingFixtures } from '../services/fixtures';
import { fetchRecordList, mergeRecordLines, newestFirst } from '../services/matchRecords';
import type { RatingFormat } from '../services/ratings';
import type { MatchStatus, MatchSummary } from '../services/types';
import { TopBar } from './TopBar';

const FILTERS = ['All', 'Live', 'Upcoming', 'Finished', 'T20', 'ICC', 'Test', 'IPL'] as const;
type Filter = (typeof FILTERS)[number];

const FILTER_ICONS: Record<Filter, typeof LayoutGrid> = {
  All: LayoutGrid,
  Live: Play,
  Upcoming: ChevronRight,
  Finished: Trophy,
  T20: Zap,
  ICC: Globe,
  Test: Timer,
  IPL: Sparkles,
};

/** The format filters open that format's own corner: its series and matches, and its player ratings. */
const FORMAT_VIEWS: Partial<Record<Filter, { corner: Corner; rating?: RatingFormat }>> = {
  T20: { corner: 't20', rating: 'T20I' },
  ICC: { corner: 'icc', rating: 'ODI' },
  Test: { corner: 'test', rating: 'Test' },
  IPL: { corner: 'ipl' },
};

/**
 * The landing screen of the redesign: a broadcast hero with the live score, the brush-script
 * promise, then the glowing tiles — live match, upcoming fixtures, recent results, leaderboard,
 * the next-over prediction, fan chat, the AI assistant and the vibes banner.
 */
export function HomePage() {
  const { data: home, error, refetch, isLoading } = useQuery({ queryKey: ['home'], queryFn: api.home });
  const [params] = useSearchParams();
  const query = (params.get('q') ?? '').trim().toLowerCase();
  const [filter, setFilter] = useState<Filter>('All');
  const [openFixture, setOpenFixture] = useState<Fixture | null>(null);
  const [openRecord, setOpenRecord] = useState<ResultLine | null>(null);
  const now = useNow();
  const matches = home?.matches ?? [];
  const featured = matches.find((match) => match.status === 'LIVE' || match.status === 'INNINGS_BREAK') ?? matches[0];
  const { data: detail } = useQuery({
    queryKey: ['home', 'detail', featured?.id ?? ''],
    queryFn: () => api.match(featured!.id),
    enabled: featured !== undefined,
    refetchInterval: 15_000,
  });
  const { data: book } = useQuery({
    queryKey: ['home', 'records', featured?.id ?? 'demo'],
    queryFn: () => fetchRecordList(featured?.id ?? 'demo'),
  });
  const matchId = featured?.id ?? 'demo';
  const { data: fullBook } = useRecordBook(matchId);
  const past = useMemo(() => newestFirst(fullBook ?? []), [fullBook]);

  const allFixtures = upcomingFixtures(now);
  const next = allFixtures[0];
  const fixtures = allFixtures.filter(
    (fixture) =>
      !query ||
      fixture.series.toLowerCase().includes(query) ||
      fixture.teams.some((team) => team.name.toLowerCase().includes(query) || team.code.toLowerCase().includes(query)),
  );
  const results = mergeRecordLines(resultLinesOf(detail), book ?? []).filter(
    (result) => !query || result.title.toLowerCase().includes(query) || result.result.toLowerCase().includes(query),
  );
  const shown = matches.filter(
    (match) =>
      fits(match.status, filter) &&
      (!query ||
        match.title.toLowerCase().includes(query) ||
        match.venue.toLowerCase().includes(query) ||
        match.teams.some((team) => team.name.toLowerCase().includes(query) || team.shortName.toLowerCase().includes(query))),
  );
  const nothing = query !== '' && shown.length === 0 && fixtures.length === 0 && results.length === 0;

  return (
    <div className="flex page-min flex-col">
      <TopBar />
      <main className="flex-1 max-sm:pb-16">
        <div className="mx-auto max-w-[88rem] px-4 pt-5 pb-4 md:px-6">
          <HeroBroadcast
            feed={home}
            featured={featured}
            detail={detail}
            past={past}
            next={next}
            now={now}
            onOpenFixture={setOpenFixture}
          />
          <UpcomingAds fixtures={fixtures} now={now} onPick={setOpenFixture} />
          <StatStrip stats={home?.stats ?? []} live={featured?.status === 'LIVE'} />
        </div>

        <section id="matches" aria-label="Matches" className="mx-auto max-w-[88rem] scroll-mt-20 px-4 pb-14 md:px-6">
          <div className="mb-4 flex flex-wrap items-center gap-2.5">
            <div role="group" aria-label="Filter matches" className="flex flex-wrap gap-2.5">
              {FILTERS.map((name) => {
                const Icon = FILTER_ICONS[name];
                return (
                  <button key={name} type="button" aria-pressed={filter === name} onClick={() => setFilter(name)} className="filter-pill">
                    <Icon size={15} aria-hidden />
                    {name}
                    {name === 'Live' && <span className="size-1.5 rounded-full bg-event" aria-hidden />}
                  </button>
                );
              })}
            </div>
            {query && (
              <p className="ml-auto flex items-center gap-2 text-[14px] font-bold text-soft">
                <Search size={15} aria-hidden />“{params.get('q')}”
                <Link to="/" className="text-sky hover:text-ink">
                  Clear
                </Link>
              </p>
            )}
          </div>

          {error && (
            <div className="tile p-6">
              <p className="text-soft">{error.message}</p>
              <button type="button" onClick={() => void refetch()} className="cta-azure mt-4 self-start">
                Try again
              </button>
            </div>
          )}
          {isLoading && (
            <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-4" aria-hidden="true">
              {[0, 1, 2, 3].map((n) => (
                <li key={n} className="tile animate-pulse">
                  <div className="h-4 w-1/2 rounded bg-raised" />
                  <div className="mt-4 h-7 w-3/4 rounded bg-raised" />
                  <div className="mt-3 h-7 w-2/3 rounded bg-board" />
                  <div className="mt-4 h-3 w-5/6 rounded bg-board" />
                </li>
              ))}
            </ul>
          )}
          {nothing && !isLoading && !error && (
            <div className="tile place-items-center gap-2 p-10 text-center">
              <p className="text-lg font-bold">Nothing matches “{params.get('q')}”</p>
              <p className="text-soft">Try a team like India or Australia, or clear the search.</p>
            </div>
          )}

          {!isLoading && !error && !nothing && (
            <HomeGrid
              matchId={matchId}
              filter={filter}
              matches={shown}
              detail={detail}
              featured={featured}
              fixtures={fixtures}
              results={results}
              now={now}
              showFixtures={filter === 'All' || filter === 'Upcoming'}
              showResults={filter === 'All' || filter === 'Finished'}
              onFixture={setOpenFixture}
              onResult={setOpenRecord}
            />
          )}
        </section>
      </main>
      <HomeFooter />
      <HomeBottomNav matchId={featured?.id} />
      {openFixture && <FixturePopup fixture={openFixture} onClose={() => setOpenFixture(null)} />}
      {openRecord && <RecordPopup record={openRecord} matchId={featured?.id} onClose={() => setOpenRecord(null)} />}
    </div>
  );
}

interface GridProps {
  matchId: string;
  filter: Filter;
  matches: MatchSummary[];
  detail: Parameters<typeof HeroBroadcast>[0]['detail'];
  featured: MatchSummary | undefined;
  fixtures: ReturnType<typeof upcomingFixtures>;
  results: ResultLine[];
  now: Date;
  showFixtures: boolean;
  showResults: boolean;
  onFixture: (fixture: Fixture) => void;
  onResult: (result: ResultLine) => void;
}

/** The glowing tile grid of the mockup. Each filter shows more of its own corner of the game. */
function HomeGrid({
  matchId, filter, matches, detail, featured, fixtures, results, now, showFixtures, showResults, onFixture, onResult,
}: GridProps) {
  const formatView = FORMAT_VIEWS[filter];
  if (formatView) {
    return (
      <div key={filter} className="grid items-start gap-4 xl:grid-cols-2">
        <SeriesTable now={now} onPick={onFixture} initialCorner={formatView.corner} pinned />
        {formatView.rating && <RatingsTable matchId={matchId} initialFormat={formatView.rating} pinned />}
      </div>
    );
  }
  if (filter === 'Upcoming') {
    return (
      <div className="tile">
        <h2 className="mb-3 text-[17px] font-extrabold">Upcoming Matches</h2>
        {fixtures.length > 0 ? (
          <FixtureRows fixtures={fixtures} now={now} wide onPick={onFixture} />
        ) : (
          <p className="py-4 text-soft">No fixture matches your search.</p>
        )}
      </div>
    );
  }
  if (filter === 'Finished') {
    return (
      <div className="tile">
        <h2 className="mb-3 text-[17px] font-extrabold">Recent Results</h2>
        {results.length > 0 ? (
          <ResultRows results={results} wide onPick={onResult} />
        ) : (
          <p className="py-4 text-soft">No result matches your search.</p>
        )}
      </div>
    );
  }
  const liveMatches = matches.filter((match) => match.status === 'LIVE' || match.status === 'INNINGS_BREAK');
  return (
    <div className="grid gap-4">
      <div className="stagger grid items-stretch gap-4 md:grid-cols-2 xl:grid-cols-[1.05fr_1fr_1fr_1.05fr]">
        {liveMatches[0] && <LiveMatchTile match={liveMatches[0]} detail={detail} />}
        {showFixtures && fixtures.length > 0 && <UpcomingTile fixtures={fixtures} now={now} onPick={onFixture} />}
        {showResults && results.length > 0 && <ResultsTile results={results} onPick={onResult} />}
        {featured && (
          <div className="grid content-start gap-4">
            <LeaderboardTile matchId={featured.id} />
            <PredictOverTile matchId={featured.id} detail={detail} />
          </div>
        )}
      </div>
      {filter === 'All' && (
        <div className="grid items-start gap-4 xl:grid-cols-2">
          <RatingsTable matchId={matchId} />
          <SeriesTable now={now} onPick={onFixture} />
        </div>
      )}
      {filter === 'Live' && <RatingsTable matchId={matchId} />}
      <div className="stagger grid items-stretch gap-4 md:grid-cols-2 xl:grid-cols-[1.15fr_0.95fr_1.1fr]">
        {featured && <FanChatTile matchId={featured.id} />}
        {featured && <AskAiTile matchId={featured.id} />}
        {featured && <VibesBanner matchId={featured.id} />}
      </div>
      {matches.some((match) => match.status === 'COMPLETED') && (
        <ul className="stagger grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {matches
            .filter((match) => match.status === 'COMPLETED')
            .map((match) => (
              <li key={match.id}>
                <Link to={`/matches/${match.id}`} className="card card-hover block p-5">
                  <span className="flex items-center justify-between gap-3 text-[13px] font-bold text-soft">
                    <span>{match.title}, {match.format}</span>
                    <span className="rounded-full bg-panel px-2.5 py-1">Match over</span>
                  </span>
                  {match.teams.map((team) => (
                    <span key={team.id} className="mt-2 flex items-baseline justify-between gap-3 text-xl font-bold text-ink">
                      {team.name}
                      <span className="tabular-nums">{team.runs === null ? 'Yet to bat' : `${team.runs}/${team.wickets} (${team.overs})`}</span>
                    </span>
                  ))}
                  <span className="mt-2 block text-soft">{match.summary}</span>
                </Link>
              </li>
            ))}
        </ul>
      )}
    </div>
  );
}

function StatStrip({ stats, live }: { stats: { label: string; value: string }[]; live: boolean }) {
  if (stats.length === 0) {
    return null;
  }
  return (
    <p className="mt-4 flex flex-wrap items-center gap-2.5">
      {live && (
        <span className="stat-chip border-live/40 text-live">
          <span className="size-1.5 rounded-full bg-live" aria-hidden /> Live now
        </span>
      )}
      {stats.map((stat) => (
        <span key={stat.label} className="stat-chip">
          <b>{stat.value}</b> {stat.value === '1' ? singular(stat.label) : stat.label.toLowerCase()}
        </span>
      ))}
    </p>
  );
}

/** Phones only: the mockup's five shortcuts within reach of the thumb. */
function HomeBottomNav({ matchId }: { matchId: string | undefined }) {
  const { user } = useAuth();
  const to = (path: string) => `/matches/${matchId ?? 'demo'}${path}`;
  const items = [
    { to: to(''), label: 'Live', icon: Play },
    { to: to('/predict'), label: 'Predictions', icon: BarChart3 },
    { to: to('/predict'), label: 'Leaderboard', icon: Trophy },
    { to: to('/fans'), label: 'Chat', icon: MessageCircle },
    { to: user ? to('') : to('/fans'), label: user ? 'You' : 'Join', icon: user ? HomeIcon : MessageCircle },
  ];
  return (
    <nav
      aria-label="Quick access"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-board pb-[env(safe-area-inset-bottom)] sm:hidden"
    >
      <ul className="grid grid-cols-5">
        {items.map(({ to: href, label, icon: Icon }) => (
          <li key={label}>
            <Link
              to={href}
              className="bottom-link flex h-14 flex-col items-center justify-center gap-0.5 text-[11.5px] font-medium text-soft -outline-offset-2"
            >
              <Icon size={20} aria-hidden />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** "Matches" becomes "match" when there is only one. */
const SINGULAR: Record<string, string> = { matches: 'match' };
function singular(label: string): string {
  const word = label.toLowerCase();
  return SINGULAR[word] ?? (word.endsWith('s') ? word.slice(0, -1) : word);
}

function fits(status: MatchStatus, filter: Filter): boolean {
  if (filter === 'All') return true;
  if (filter === 'Live') return status === 'LIVE' || status === 'INNINGS_BREAK';
  if (filter === 'Finished') return status === 'COMPLETED';
  return false;
}
