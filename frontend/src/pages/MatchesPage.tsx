import { useQuery } from '@tanstack/react-query';
import { ArrowRight, CalendarDays, CheckCheck, LayoutList, Radio } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { TeamBadge } from '../components/Brand';
import { Notice } from '../components/Notice';
import { TopBar } from '../pages/TopBar';
import { FixturePopup } from '../features/matches/FixturePopup';
import { RecordPopup } from '../features/matches/RecordPopup';
import { type Corner, SeriesSchedules } from '../features/matches/SeriesSchedules';
import { CORNER_RATING, RatingsTable } from '../features/home/HomeTables';
import { resultLinesOf, useNow } from '../features/home/tiles';
import { api } from '../services/api';
import { type Fixture, fixtureDate, type ResultLine, upcomingFixtures } from '../services/fixtures';
import { fetchRecordList, mergeRecordLines } from '../services/matchRecords';
import type { Match, MatchSummary } from '../services/types';

/**
 * The matches hub: the game on right now up front and centre, the fixtures still to come with a
 * countdown and a reminder, and every match already in the books with its full record one tap away.
 */
export function MatchesPage() {
  const now = useNow();
  const { data: feed, error, refetch } = useQuery({ queryKey: ['matches-hub', 'home'], queryFn: api.home, refetchInterval: 30_000 });
  const live = (feed?.matches ?? []).find((match) => match.status === 'LIVE' || match.status === 'INNINGS_BREAK') ?? feed?.matches[0];
  const { data: detail } = useQuery({
    queryKey: ['matches-hub', 'detail', live?.id ?? ''],
    queryFn: () => api.match(live!.id),
    enabled: live !== undefined,
    refetchInterval: 15_000,
  });
  const fixtures = upcomingFixtures(now);
  const comingUp = fixtures.slice(0, 6);
  const { data: book } = useQuery({
    queryKey: ['matches-hub', 'records', live?.id ?? 'demo'],
    queryFn: () => fetchRecordList(live?.id ?? 'demo'),
    enabled: true,
  });
  const results = mergeRecordLines(resultLinesOf(detail), book ?? []);
  const [openFixture, setOpenFixture] = useState<Fixture | null>(null);
  const [openRecord, setOpenRecord] = useState<ResultLine | null>(null);
  const [corner, setCorner] = useState<Corner>('t20');

  return (
    <div className="flex page-min flex-col">
      <TopBar />
      <main className="mx-auto w-full max-w-[88rem] flex-1 px-4 pt-6 pb-14 md:px-6">
        <header className="mb-6">
          <h1 className="display-lg">
            Matches <span className="script-word text-[0.7em]">— every ball, every one</span>
          </h1>
          <p className="mt-1 text-soft">The game on now, the ones coming up, and every result in the books.</p>
        </header>

        {/* --- Present: the live match is the primary card ------------------------------- */}
        <section aria-labelledby="now-heading" className="mb-8">
          <h2 id="now-heading" className="mb-3 flex items-center gap-2 text-[19px] font-extrabold font-stretch-semi-expanded">
            <span className="tile-icon tile-icon-green grid size-8 place-items-center rounded-lg" aria-hidden>
              <Radio size={17} />
            </span>
            On now
          </h2>
          {error && !feed && (
            <Notice action={<button type="button" onClick={() => void refetch()} className="cta-azure h-9 px-4 text-[14px]">Try again</button>}>
              {error.message}
            </Notice>
          )}
          {feed && live ? <LivePrimary match={live} detail={detail} /> : !error && <Notice>No match is on right now. The next one appears here the moment it starts.</Notice>}
        </section>

        {/* --- Future: countdown and reminders ------------------------------------------- */}
        <section aria-labelledby="next-heading" className="mb-8">
          <h2 id="next-heading" className="mb-3 flex items-center gap-2 text-[19px] font-extrabold font-stretch-semi-expanded">
            <span className="tile-icon grid size-8 place-items-center rounded-lg" aria-hidden>
              <CalendarDays size={17} />
            </span>
            Coming up
          </h2>
          <ul className="stagger grid gap-3 md:grid-cols-2">
            {comingUp.map((fixture) => (
              <li key={fixture.id}>
                <button
                  type="button"
                  onClick={() => setOpenFixture(fixture)}
                  className="tile card-hover w-full text-left"
                  aria-label={`${fixture.teams[0].name} versus ${fixture.teams[1].name}, ${fixtureDate(fixture.startsAt)} — details and reminder`}
                >
                  <span className="flex items-center gap-3">
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2 font-extrabold" aria-hidden>
                        <TeamBadge code={fixture.teams[0].code} />
                        <span className="text-[12px] font-bold text-soft">vs</span>
                        <TeamBadge code={fixture.teams[1].code} />
                      </span>
                      <span className="mt-1 block text-[15px] font-extrabold">
                        {fixture.teams[0].name} vs {fixture.teams[1].name}
                      </span>
                      <span className="mt-0.5 block text-[12.5px] font-medium text-soft">
                        {fixtureDate(fixture.startsAt)} • {fixture.venue}
                      </span>
                    </span>
                    <span className="view-all shrink-0">
                      Details <ArrowRight size={13} aria-hidden />
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {fixtures.length > comingUp.length && (
            <p className="mt-3 text-[13px] font-medium text-soft">
              Showing the next {comingUp.length} of {fixtures.length} series openers — every series' full schedule is
              just below.
            </p>
          )}
        </section>

        {/* --- Formats: T20, ICC and Test with their complete schedules, and the IPL soon ---- */}
        <section aria-labelledby="formats-heading" className="mb-8">
          <h2 id="formats-heading" className="mb-3 flex items-center gap-2 text-[19px] font-extrabold font-stretch-semi-expanded">
            <span className="tile-icon tile-icon-teal grid size-8 place-items-center rounded-lg" aria-hidden>
              <LayoutList size={17} />
            </span>
            Series &amp; schedules
          </h2>
          <SeriesSchedules now={now} onPick={setOpenFixture} corner={corner} onCornerChange={setCorner} />
        </section>

        {/* --- Player ratings: every format, re-ranked as matches end -------------------- */}
        <section aria-label="Player ratings" className="mb-8">
          {CORNER_RATING[corner] ? (
            <RatingsTable key={corner} matchId="demo" initialFormat={CORNER_RATING[corner]} pinned />
          ) : (
            <p className="tile p-5 text-soft">IPL player ratings start the day the league lands.</p>
          )}
        </section>

        {/* --- Past: every match record, one tap away ------------------------------------ */}
        <section aria-labelledby="past-heading">
          <h2 id="past-heading" className="mb-3 flex items-center gap-2 text-[19px] font-extrabold font-stretch-semi-expanded">
            <span className="tile-icon tile-icon-sun grid size-8 place-items-center rounded-lg" aria-hidden>
              <CheckCheck size={17} />
            </span>
            Previous matches
          </h2>
          <ul className="stagger grid gap-3 md:grid-cols-2">
            {results.map((record) => (
              <li key={record.id}>
                <button
                  type="button"
                  onClick={() => setOpenRecord(record)}
                  className="tile card-hover w-full text-left"
                  aria-label={`Match record: ${record.title}, ${record.result}`}
                >
                  <span className="flex items-center gap-3">
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2 font-extrabold" aria-hidden>
                        <TeamBadge code={record.scores[0].code} />
                        <span className="text-[12px] font-bold text-soft">vs</span>
                        <TeamBadge code={record.scores[1].code} />
                        <span className="ml-1 text-[14px]">{record.title}</span>
                      </span>
                      <span className="mt-0.5 block text-[13px] font-bold text-live">{record.result}</span>
                      <span className="mt-0.5 block text-[12.5px] font-medium text-soft">
                        {record.scores[0].overs ? `${record.scores[0].runs}/${record.scores[0].wickets} (${record.scores[0].overs} ov) • ` : ''}
                        {record.format}
                        {record.playedOn ? ` • ${record.playedOn}` : ''}
                      </span>
                    </span>
                    <span className="view-all shrink-0">
                      Record <ArrowRight size={13} aria-hidden />
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </main>

      {openFixture && <FixturePopup fixture={openFixture} onClose={() => setOpenFixture(null)} />}
      {openRecord && <RecordPopup record={openRecord} matchId={live?.id} onClose={() => setOpenRecord(null)} />}
    </div>
  );
}

/** The game on right now, given the room it deserves: the primary card of the hub. */
function LivePrimary({ match, detail }: { match: MatchSummary; detail: Match | undefined }) {
  const score = detail?.currentScore;
  return (
    <article className="tile tile-live grid gap-4 p-5 md:grid-cols-[1.2fr_1fr] md:p-6">
      <div className="grid content-center gap-3">
        <p className="flex flex-wrap items-center gap-3 text-[13.5px] font-bold text-soft">
          <span className="live-badge">LIVE</span>
          {match.title} • {match.format}
        </p>
        <p className="flex items-center gap-4">
          <span className="grid justify-items-center gap-1">
            <TeamBadge code={match.teams[0]?.shortName ?? 'IND'} large />
            <span className="text-[13px] font-extrabold">{match.teams[0]?.name}</span>
          </span>
          <span className="hero-score text-[clamp(2rem,4vw,3rem)] tabular-nums">
            {score ? `${score.runs}/${score.wickets}` : '–'}
          </span>
          <span className="grid justify-items-center gap-1">
            <TeamBadge code={match.teams[1]?.shortName ?? 'AUS'} large />
            <span className="text-[13px] font-extrabold">{match.teams[1]?.name}</span>
          </span>
        </p>
        <p className="font-bold text-soft">{score?.summary ?? match.summary}</p>
        <p className="flex flex-wrap items-center gap-3">
          <Link to={`/matches/${match.id}`} className="cta-orange">
            Open Match Centre <ArrowRight size={17} aria-hidden />
          </Link>
          <span className="text-[13px] font-medium text-soft">{match.venue}</span>
        </p>
      </div>
      <dl className="grid content-center gap-0 rounded-xl bg-board/45 px-4 py-2">
        {match.teams.map((team) => (
          <div key={team.id} className="info-row">
            <dt>{team.name}</dt>
            <dd>{team.runs === null ? 'Yet to bat' : `${team.runs}/${team.wickets} (${team.overs} ov)`}</dd>
          </div>
        ))}
        {score?.requiredRunRate !== null && score?.requiredRunRate !== undefined && (
          <div className="info-row">
            <dt>Required run rate</dt>
            <dd className="text-live">{score.requiredRunRate.toFixed(2)}</dd>
          </div>
        )}
      </dl>
    </article>
  );
}
