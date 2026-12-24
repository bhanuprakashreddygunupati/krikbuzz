import { Bell, BellRing, CalendarDays, CheckCircle2, Trophy } from 'lucide-react';
import { useState } from 'react';
import { TeamBadge } from '../../components/Brand';
import { useToast } from '../../context/ToastContext';
import { type Fixture, type FormatKind, fixtureDate, seriesSchedules } from '../../services/fixtures';

export type Corner = FormatKind | 'ipl';

export const CORNERS: { id: Corner; name: string }[] = [
  { id: 't20', name: 'T20' },
  { id: 'icc', name: 'ICC' },
  { id: 'test', name: 'Test' },
  { id: 'ipl', name: 'IPL' },
];

const CORNER_NOTES: Record<FormatKind, string> = {
  t20: 'The shortest format, the loudest nights — every bilateral series with its full schedule.',
  icc: 'The tournaments that crown champions — every fixture on the road to the trophy.',
  test: 'The long game, five days of theatre — every Test with its dates and ground.',
};

interface Props {
  now: Date;
  /** Opens one scheduled match's full details, with the reminder. */
  onPick: (fixture: Fixture) => void;
  /** The format on show, when the page wants to follow it (the ratings below do). */
  corner?: Corner;
  onCornerChange?: (corner: Corner) => void;
}

/**
 * The game by its formats: T20, ICC and Test, each with the complete schedule of every series — and the IPL,
 * teased the way a broadcast teases the season.
 */
export function SeriesSchedules({ now, onPick, corner: controlled, onCornerChange }: Props) {
  const [own, setOwn] = useState<Corner>('t20');
  const corner = controlled ?? own;
  const choose = (next: Corner) => {
    setOwn(next);
    onCornerChange?.(next);
  };
  const schedules = seriesSchedules(now);

  return (
    <div className="grid gap-4">
      <div role="group" aria-label="Series format" className="flex flex-wrap gap-2.5">
        {CORNERS.map((each) => (
          <button
            key={each.id}
            type="button"
            aria-pressed={corner === each.id}
            onClick={() => choose(each.id)}
            className="filter-pill"
          >
            {each.name}
            {each.id === 'ipl' && <span className="rounded-full bg-sun/20 px-2 py-0.5 text-[10.5px] font-extrabold text-sun uppercase">Soon</span>}
          </button>
        ))}
      </div>

      {corner === 'ipl' ? (
        <IplComingSoon />
      ) : (
        <>
          <p className="text-[14px] font-medium text-soft">{CORNER_NOTES[corner]}</p>
          <div className="grid gap-4 lg:grid-cols-2">
            {schedules
              .filter((series) => series.kind === corner)
              .map((series) => (
                <article key={series.id} aria-label={`${series.name} schedule`} className="tile p-5">
                  <header className="mb-3 flex flex-wrap items-center gap-3">
                    <span className="flex items-center gap-1.5" aria-hidden>
                      <TeamBadge code={series.teams[0].code} large />
                      <span className="text-[12px] font-bold text-soft">vs</span>
                      <TeamBadge code={series.teams[1].code} large />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15.5px] font-extrabold">{series.name}</span>
                      <span className="block text-[12.5px] font-medium text-soft">
                        {series.format} • {series.matches.length} {series.matches.length === 1 ? 'match' : 'matches'}
                      </span>
                    </span>
                  </header>
                  <ol className="grid gap-2" aria-label={`${series.name} full schedule`}>
                    {series.matches.map((fixture, index) => {
                      // ICC cards mix fixtures from different teams; name the sides right in the row when they
                      // are not the pair on the card header.
                      const mixed =
                        fixture.teams[0].code !== series.teams[0].code || fixture.teams[1].code !== series.teams[1].code;
                      return (
                      <li key={fixture.id}>
                        <button
                          type="button"
                          onClick={() => onPick(fixture)}
                          className="home-row w-full text-left"
                          aria-label={`Series schedule: ${fixture.label ?? 'Match'}, ${fixture.teams[0].name} vs ${fixture.teams[1].name}, ${fixtureDate(fixture.startsAt)}, ${fixture.venue} — details and reminder`}
                        >
                          <span className="over-chip shrink-0">{fixture.label ?? `Match ${index + 1}`}</span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[13.5px] font-bold">
                              {mixed ? `${fixture.teams[0].name} vs ${fixture.teams[1].name}` : fixture.venue}
                            </span>
                            <span className="block text-[12px] font-medium text-soft">
                              {mixed ? `${fixture.venue} • ${fixtureDate(fixture.startsAt)}` : fixtureDate(fixture.startsAt)}
                            </span>
                          </span>
                          {index === 0 ? (
                            <span className="live-badge shrink-0">Next up</span>
                          ) : (
                            <span className="hidden shrink-0 items-center gap-1 text-[12px] font-bold text-soft sm:flex" aria-hidden>
                              <CalendarDays size={13} /> Scheduled
                            </span>
                          )}
                        </button>
                      </li>
                      );
                    })}
                  </ol>
                </article>
              ))}
          </div>
        </>
      )}
    </div>
  );
}

const IPL_KEY = 'krikbuzz.ipl.notify';

/** The IPL, teased: the biggest league in the game is on its way to the arena. */
export function IplComingSoon() {
  const toast = useToast();
  const [notified, setNotified] = useState(() => {
    try {
      return localStorage.getItem(IPL_KEY) === 'yes';
    } catch {
      return false;
    }
  });

  return (
    <article aria-label="IPL coming soon" className="tile tile-purple place-items-center gap-3 p-10 text-center">
      <span className="tile-icon tile-icon-sun grid size-14 place-items-center rounded-2xl" aria-hidden>
        <Trophy size={26} />
      </span>
      <p className="text-[13px] font-extrabold tracking-[0.2em] text-sun uppercase">Coming soon</p>
      <h3 className="text-[26px] font-extrabold font-stretch-semi-expanded">Indian Premier League</h3>
      <p className="max-w-md text-soft">
        The biggest T20 league on earth is warming up in the Krikbuzz nets. Full schedule, every franchise, points
        table, orange-cap race and playoff fever — landing soon.
      </p>
      <button
        type="button"
        className="cta-orange mt-2"
        disabled={notified}
        onClick={() => {
          try {
            localStorage.setItem(IPL_KEY, 'yes');
          } catch {
            /* the wish is still noted while the page is open */
          }
          setNotified(true);
          toast('You are on the list. We will announce the IPL the day it lands.');
        }}
      >
        {notified ? <CheckCircle2 size={16} aria-hidden /> : <BellRing size={16} aria-hidden />}
        {notified ? 'You are on the list' : 'Tell me when it lands'}
      </button>
      {!notified && (
        <p className="flex items-center gap-1.5 text-[12.5px] font-medium text-soft" aria-hidden>
          <Bell size={13} /> One tap, no spam — just the announcement.
        </p>
      )}
    </article>
  );
}
