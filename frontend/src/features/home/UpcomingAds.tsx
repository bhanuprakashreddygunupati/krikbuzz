import { BellRing, ChevronRight, Pause, Play } from 'lucide-react';
import { useEffect, useState } from 'react';
import { TeamBadge } from '../../components/Brand';
import { type Fixture, countdownTo, fixtureDate } from '../../services/fixtures';

const SLIDE_EVERY_MS = 5_000;
const ADS_SHOWN = 2;

interface Props {
  fixtures: Fixture[];
  now: Date;
  /** Opens the fixture's full details, with the reminder. */
  onPick: (fixture: Fixture) => void;
}

/**
 * The upcoming matches, advertised like the promos between overs: two fixtures in the spotlight, sliding to
 * the next one every five seconds so nobody can miss what is coming to the arena. Hovering or focusing pauses
 * the slide, and a small button stops it for good.
 */
export function UpcomingAds({ fixtures, now, onPick }: Props) {
  const [at, setAt] = useState(0);
  const [paused, setPaused] = useState(false);
  const n = fixtures.length;

  useEffect(() => {
    if (n < 2 || paused) {
      return;
    }
    const timer = setInterval(() => setAt((current) => (current + 1) % n), SLIDE_EVERY_MS);
    return () => clearInterval(timer);
  }, [n, paused]);

  if (n === 0) {
    return null;
  }
  const shown = Array.from({ length: Math.min(ADS_SHOWN, n) }, (_, offset) => fixtures[(at + offset) % n])
    .filter((fixture): fixture is Fixture => fixture !== undefined);

  return (
    <section
      aria-label="Upcoming matches advertisement"
      aria-roledescription="carousel"
      className="ad-strip mt-4"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <p className="flex flex-wrap items-center gap-3">
        <span className="ad-badge" aria-hidden>
          <BellRing size={13} /> Coming up in the arena
        </span>
        <span className="ml-auto flex items-center gap-1.5" aria-hidden>
          {fixtures.map((fixture, index) => (
            <span key={fixture.id} className={index === at ? 'h-1.5 w-5 rounded-full bg-live' : 'size-1.5 rounded-full bg-control/70'} />
          ))}
        </span>
        {n > 1 && (
          <button
            type="button"
            onClick={() => setPaused((current) => !current)}
            aria-label={paused ? 'Resume the upcoming matches slideshow' : 'Pause the upcoming matches slideshow'}
            className="grid size-8 place-items-center rounded-full border border-line text-soft transition-colors hover:text-ink"
          >
            {paused ? <Play size={14} aria-hidden /> : <Pause size={14} aria-hidden />}
          </button>
        )}
      </p>
      <ul className="mt-3 grid gap-3 md:grid-cols-2" aria-live="off">
        {shown.map((fixture) => {
          const left = countdownTo(fixture.startsAt, now);
          return (
            <li key={`${at}-${fixture.id}`} className="ad-slide">
              <button
                type="button"
                onClick={() => onPick(fixture)}
                className="ad-card w-full text-left"
                aria-label={`Upcoming match advert: ${fixture.teams[0].name} vs ${fixture.teams[1].name}, ${fixtureDate(fixture.startsAt)} — details and reminder`}
              >
                <span className="flex items-center gap-3">
                  <span className="flex shrink-0 items-center gap-1.5" aria-hidden>
                    <TeamBadge code={fixture.teams[0].code} large />
                    <span className="text-[12px] font-bold text-soft">vs</span>
                    <TeamBadge code={fixture.teams[1].code} large />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[16px] font-extrabold">
                      {fixture.teams[0].name} vs {fixture.teams[1].name}
                    </span>
                    <span className="mt-0.5 block truncate text-[12.5px] font-medium text-soft">
                      {fixtureDate(fixture.startsAt)} • {fixture.venue}
                    </span>
                  </span>
                  <span className="count-chip shrink-0" aria-label={`Starts in ${left.days} days ${left.hours} hours`}>
                    <span>{left.days}d</span>
                    <span>
                      {left.hours}h {left.minutes}m
                    </span>
                  </span>
                  <span className="hidden shrink-0 items-center gap-1 text-[13px] font-extrabold text-live sm:flex" aria-hidden>
                    Details <ChevronRight size={14} />
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
