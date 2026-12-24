import { ArrowRight, CalendarClock, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BrushStroke, TeamBadge } from '../../components/Brand';
import { type FullRecord, bestBowlerOf, topScorerOf } from '../../services/matchRecords';
import { type Fixture, countdownTo, fixtureDate } from '../../services/fixtures';
import type { HomeFeed, Match, MatchSummary } from '../../services/types';
import heroBatter from '../../assets/hero-batter.png';

type Slide = 'past' | 'present' | 'future';

const SLIDES: readonly Slide[] = ['past', 'present', 'future'];
const SLIDE_EVERY_MS = 5_000;
const CONTROL =
  'grid size-11 place-items-center rounded-full border border-line text-soft transition-colors hover:text-ink disabled:opacity-40 sm:size-9';

interface Props {
  feed: HomeFeed | undefined;
  featured: MatchSummary | undefined;
  detail: Match | undefined;
  /** Completed games, newest first. The past slide browses them, an older match at each press. */
  past: FullRecord[];
  /** The next scheduled fixture, for the next-up slide. */
  next: Fixture | undefined;
  now: Date;
  onOpenFixture: (fixture: Fixture) => void;
}

/**
 * The broadcast hero: past highlights, the live score and the next match take turns in the same panel, every five
 * seconds, with arrows to step through them by hand. Hovering or focusing pauses the turn.
 */
export function HeroBroadcast({ feed, featured, detail, past, next, now, onOpenFixture }: Props) {
  const [slide, setSlide] = useState<Slide>('present');
  const [pastAt, setPastAt] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) {
      return;
    }
    const timer = window.setTimeout(() => setSlide((current) => shiftSlide(current, 1)), SLIDE_EVERY_MS);
    return () => window.clearTimeout(timer);
  }, [slide, paused]);

  const pastCount = past.length;
  const pastIndex = Math.min(pastAt, Math.max(pastCount - 1, 0));
  const pastRecord = past[pastIndex];

  const renderSlide = () => {
    if (slide === 'past' && pastRecord) {
      return (
        <PastSlide
          record={pastRecord}
          at={pastIndex}
          count={pastCount}
          onOlder={() => setPastAt(Math.min(pastIndex + 1, pastCount - 1))}
          onNewer={() => setPastAt(Math.max(pastIndex - 1, 0))}
        />
      );
    }
    if (slide === 'future' && next) {
      return <NextSlide fixture={next} now={now} onOpen={onOpenFixture} />;
    }
    return <PresentSlide feed={feed} featured={featured} detail={detail} />;
  };

  return (
    <section
      aria-label="Match of the moment"
      aria-roledescription="carousel"
      className="live-hero grid gap-6 p-5 md:grid-cols-[1.15fr_0.85fr] md:p-7"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <div className="min-w-0">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-label="Previous spotlight"
            onClick={() => setSlide((current) => shiftSlide(current, -1))}
            className={CONTROL}
          >
            <ChevronLeft size={18} aria-hidden />
          </button>
          <div role="group" aria-label="Match spotlight" className="flex flex-wrap gap-1.5">
            {SLIDES.map((id) => (
              <button key={id} type="button" aria-pressed={slide === id} onClick={() => setSlide(id)} className="filter-pill">
                {SLIDE_LABEL[id]}
              </button>
            ))}
          </div>
          <button
            type="button"
            aria-label="Next spotlight"
            onClick={() => setSlide((current) => shiftSlide(current, 1))}
            className={CONTROL}
          >
            <ChevronRight size={18} aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => setPaused((current) => !current)}
            aria-label={paused ? 'Resume the spotlight' : 'Pause the spotlight'}
            className={`${CONTROL} ml-auto`}
          >
            {paused ? <Play size={14} aria-hidden /> : <Pause size={14} aria-hidden />}
          </button>
        </div>

        <div key={slide} className="ad-slide min-h-[17rem]">
          {renderSlide()}
        </div>
      </div>

      <div className="relative min-h-56 overflow-hidden rounded-plate border border-line/60 max-md:order-first md:min-h-0">
        <img src={heroBatter} alt="" className="absolute inset-0 size-full object-cover object-top" />
        <div
          aria-hidden
          className="absolute inset-0 bg-[linear-gradient(200deg,transparent_30%,color-mix(in_srgb,var(--color-ground)_72%,transparent)_92%)]"
        />
        <h1 className="absolute inset-x-0 bottom-4 grid justify-items-center px-4 text-center">
          <span className="sr-only">Krikbuzz Live — Cricket Lives Here!</span>
          <span aria-hidden className="script-word text-[clamp(1.9rem,3.4vw,2.9rem)]">
            Cricket Lives Here!
            <BrushStroke className="mx-auto" />
          </span>
        </h1>
      </div>
    </section>
  );
}

const SLIDE_LABEL: Record<Slide, string> = { past: 'Past', present: 'Live', future: 'Next up' };

function shiftSlide(current: Slide, by: number): Slide {
  const index = SLIDES.indexOf(current);
  return SLIDES[(index + by + SLIDES.length) % SLIDES.length] ?? 'present';
}

function PresentSlide({ feed, featured, detail }: Pick<Props, 'feed' | 'featured' | 'detail'>) {
  const score = detail?.currentScore;
  const live = featured?.status === 'LIVE' || featured?.status === 'INNINGS_BREAK';
  const batting = detail?.teams.find((team) => team.id === score?.battingTeamId);
  const bowling = detail?.teams.find((team) => team.id === score?.bowlingTeamId);
  const ctaHref = feed?.hero.primaryCta.href ?? (featured ? `/matches/${featured.id}` : '/matches');
  const ctaLabel = feed?.hero.primaryCta.label ?? 'Open Match Centre';

  return (
    <>
      {featured && live && score && batting && bowling ? (
        <>
          <p className="flex flex-wrap items-center gap-3 text-[14px] font-bold text-sky">
            <span className="live-badge">LIVE</span>
            <span className="truncate text-soft">
              {detail?.title ?? featured.title} • {detail?.format ?? featured.format} • Match {detail?.cycle ?? featured.cycle ?? 1}
            </span>
          </p>
          <div className="mt-5 flex items-center gap-4 sm:gap-6">
            <div className="grid justify-items-center gap-1.5">
              <TeamBadge code={batting.shortName} large />
              <span className="text-[13px] font-extrabold tracking-wide">{batting.name.toUpperCase()}</span>
            </div>
            <div className="text-center">
              <p className="hero-score tabular-nums">
                {score.runs}/{score.wickets}
              </p>
              <p className="mt-1 text-[15px] font-bold text-soft tabular-nums">({score.overs} Overs)</p>
            </div>
            <div className="grid justify-items-center gap-1.5">
              <TeamBadge code={bowling.shortName} large />
              <span className="text-[13px] font-extrabold tracking-wide">{bowling.name.toUpperCase()}</span>
            </div>
          </div>
          {score.status === 'LIVE' && score.runsNeeded !== null && (
            <p className="mt-4">
              <span className="chase-line">
                <span>{batting.name} need</span> <strong>{score.runsNeeded} runs</strong>{' '}
                <span>from {score.ballsRemaining} balls</span>
              </span>
            </p>
          )}
          {score.status !== 'LIVE' && <p className="mt-4 font-bold text-soft">{score.summary}</p>}
          {score.currentOver && score.currentOver.deliveries.length > 0 && (
            <div className="mt-4 flex items-center gap-3">
              <span className="text-[13px] font-bold text-soft">This over</span>
              <p className="flex flex-wrap items-center gap-1.5" aria-label="Balls of the current over">
                {score.currentOver.deliveries.map((label, index) => (
                  <span key={`${index}-${label}`} className="ball-dot" data-tone={toneOf(label)}>
                    {label}
                  </span>
                ))}
              </p>
            </div>
          )}
        </>
      ) : (
        <>
          <p className="flex flex-wrap items-center gap-3 text-[14px] font-bold text-sky">
            <span className="live-badge">LIVE</span>
            <span className="text-soft">Live cricket, ball by ball</span>
          </p>
          <p className="mt-5 text-2xl font-extrabold text-ink">{feed?.hero.sub ?? 'Every ball. Every fan. One place.'}</p>
          <p className="mt-2 max-w-xl text-soft">
            {feed?.hero.body ?? 'Ball-by-ball scores, predictions, fan chat and AI answers — as it happens.'}
          </p>
        </>
      )}
      <div className="mt-6 flex flex-wrap items-center gap-4">
        <Link to={ctaHref} className="cta-orange">
          {ctaLabel}
          <ArrowRight size={18} aria-hidden />
        </Link>
        {featured && (
          <Link to={`/matches/${featured.id}/fans`} className="tap-link text-[15px] font-bold text-sky transition-colors hover:text-ink">
            Join the Crowd
          </Link>
        )}
      </div>
    </>
  );
}

function PastSlide({
  record,
  at,
  count,
  onOlder,
  onNewer,
}: {
  record: FullRecord;
  at: number;
  count: number;
  onOlder: () => void;
  onNewer: () => void;
}) {
  const [home, away] = record.teams;
  const title = home && away ? `${home.name} vs ${away.name}` : record.title;

  return (
    <div className="grid gap-3">
      <p className="flex flex-wrap items-center gap-3 text-[14px] font-bold text-sky">
        <span className="over-chip">Past • Highlights</span>
        <span className="truncate text-soft">
          {record.format} • {record.endedAt ? fixtureDate(new Date(record.endedAt)) : record.venue}
        </span>
      </p>
      <p className="flex items-center gap-3">
        {home && <TeamBadge code={home.shortName} large />}
        <span className="text-xl font-extrabold">{title}</span>
        {away && <TeamBadge code={away.shortName} large />}
      </p>
      <p className="text-[19px] font-extrabold text-live">{record.result}</p>
      <ul className="grid gap-2">
        {record.innings.map((card) => {
          const top = topScorerOf(card);
          const best = bestBowlerOf(card);
          return (
            <li key={card.number} className="rounded-2xl border border-line/60 bg-board/60 px-4 py-2.5">
              <p className="flex items-baseline justify-between gap-3 font-bold">
                <span>{card.battingTeam}</span>
                <span className="tabular-nums">
                  {card.runs}/{card.wickets} ({card.overs})
                </span>
              </p>
              <p className="mt-0.5 text-[13px] text-soft">
                {top ? `Top score ${top.name} ${top.runs} (${top.balls})` : 'No batting card'}
                {best ? ` • Best ${best.name} ${best.wickets}/${best.runs}` : ''}
              </p>
            </li>
          );
        })}
      </ul>
      {record.manOfTheMatch && (
        <p className="text-[13.5px] text-soft">
          Player of the match <b className="text-ink">{record.manOfTheMatch}</b>
        </p>
      )}
      <div className="mt-1 flex flex-wrap items-center gap-3">
        <button type="button" aria-label="Earlier match" onClick={onOlder} disabled={at >= count - 1} className={CONTROL}>
          <ChevronLeft size={18} aria-hidden />
        </button>
        <span className="text-[13px] font-bold text-soft tabular-nums">
          Match {at + 1} of {count}
        </span>
        <button type="button" aria-label="More recent match" onClick={onNewer} disabled={at === 0} className={CONTROL}>
          <ChevronRight size={18} aria-hidden />
        </button>
        <Link to={`/matches/records/${record.id}`} className="cta-orange ml-auto">
          Full highlights
          <ArrowRight size={18} aria-hidden />
        </Link>
      </div>
    </div>
  );
}

function NextSlide({ fixture, now, onOpen }: { fixture: Fixture; now: Date; onOpen: (fixture: Fixture) => void }) {
  const left = countdownTo(fixture.startsAt, now);
  const [home, away] = fixture.teams;

  return (
    <div className="grid gap-3">
      <p className="flex flex-wrap items-center gap-3 text-[14px] font-bold text-sky">
        <span className="live-badge">Next up</span>
        <span className="truncate text-soft">
          {fixture.series}
          {fixture.label ? ` • ${fixture.label}` : ''}
        </span>
      </p>
      <p className="flex items-center gap-3">
        <TeamBadge code={home.code} large />
        <span className="text-[12px] font-bold text-soft">vs</span>
        <TeamBadge code={away.code} large />
      </p>
      <p className="text-xl font-extrabold">
        {home.name} vs {away.name}
      </p>
      <p className="flex flex-wrap items-center gap-2 text-[13px] font-bold text-soft">
        <CalendarClock size={15} aria-hidden />
        <span className="count-chip">{left.days}d</span>
        <span className="count-chip">
          {left.hours}h {left.minutes}m
        </span>
        to first ball
      </p>
      <p className="text-soft">
        {fixtureDate(fixture.startsAt)} • {fixture.venue}
      </p>
      <div>
        <button type="button" onClick={() => onOpen(fixture)} className="cta-orange">
          Details & reminder
          <ArrowRight size={18} aria-hidden />
        </button>
      </div>
    </div>
  );
}

function toneOf(label: string): string {
  if (label.startsWith('W')) return 'wicket';
  if (label === '6') return 'six';
  if (label === '4') return 'four';
  return 'plain';
}
