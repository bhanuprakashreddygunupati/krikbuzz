import { CalendarDays, Star } from 'lucide-react';
import { useMemo, useState } from 'react';
import { TeamBadge } from '../../components/Brand';
import { ScrollRegion } from '../../components/ScrollRegion';
import { useRecordBook } from '../../hooks/useRecordBook';
import { type Corner, CORNERS, IplComingSoon } from '../matches/SeriesSchedules';
import { type Fixture, fixtureDate, seriesSchedules } from '../../services/fixtures';
import { RATING_FORMATS, type RatingFormat, type RatingRow, ratingBoard } from '../../services/ratings';

const TOP_PLAYERS = 10;

/** The ratings board that follows each format. ICC tournaments are rated on the ODI board; the IPL has none yet. */
export const CORNER_RATING: Partial<Record<Corner, RatingFormat>> = { t20: 'T20I', icc: 'ODI', test: 'Test' };
const TH = 'px-2.5 py-2 text-left text-[11.5px] font-extrabold tracking-wide text-soft uppercase whitespace-nowrap';
const TH_NUM = `${TH} text-right`;
const TD = 'border-t border-line/60 px-2.5 py-2.5 text-[13.5px]';
const TD_NUM = `${TD} text-right tabular-nums`;
const HEAD_ICON = 'tile-icon grid size-9 shrink-0 place-items-center rounded-xl';
const FORMAT_PILL = 'filter-pill';

/**
 * The players, ranked: every format its own table, re-ranked from the books the moment a match in that format is
 * over — the points it earned and the change since its last game show right in the row.
 */
export function RatingsTable({
  matchId,
  initialFormat = 'T20I',
  pinned = false,
}: {
  matchId: string;
  initialFormat?: RatingFormat;
  /** A format's own corner: the table stays on that format and shows no format switch. */
  pinned?: boolean;
}) {
  const [chosen, setChosen] = useState<RatingFormat>(initialFormat);
  const format = pinned ? initialFormat : chosen;
  const [showAll, setShowAll] = useState(false);
  const { data: book } = useRecordBook(matchId);
  const board = useMemo(() => ratingBoard(format, book ?? []), [format, book]);
  const rows = showAll ? board.rows : board.rows.slice(0, TOP_PLAYERS);

  return (
    <section aria-labelledby="ratings-heading" className="tile p-5">
      <header className="mb-4 flex flex-wrap items-center gap-3">
        <span className={`${HEAD_ICON} tile-icon-sun`} aria-hidden>
          <Star size={16} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="ratings-heading" className="text-[17px] font-extrabold">
            Player ratings
          </h2>
          <p className="text-[12.5px] font-medium text-soft">Re-ranked the moment a {format} match is over</p>
          <p className="text-[11.5px] font-medium text-soft">Starting points are placeholders, not real career figures.</p>
        </div>
        {!pinned && (
          <div role="group" aria-label="Rating format" className="flex w-full flex-wrap gap-2 sm:w-auto">
            {RATING_FORMATS.map((each) => (
              <button
                key={each}
                type="button"
                aria-pressed={format === each}
                onClick={() => {
                  setChosen(each);
                  setShowAll(false);
                }}
                className={FORMAT_PILL}
              >
                {each}
              </button>
            ))}
          </div>
        )}
      </header>

      <ScrollRegion label={`${format} player ratings`}>
        <table aria-label={`${format} player ratings`} className="w-full min-w-[36rem] border-separate border-spacing-0">
          <thead>
            <tr>
              <th scope="col" className={TH}>#</th>
              <th scope="col" className={TH}>Player</th>
              <th scope="col" className={TH}>Team</th>
              <th scope="col" className={TH}>Role</th>
              <th scope="col" className={TH_NUM}>Mat</th>
              <th scope="col" className={TH_NUM}>Runs</th>
              <th scope="col" className={TH_NUM}>Wkts</th>
              <th scope="col" className={TH_NUM}>Rating</th>
              <th scope="col" className={TH_NUM}>Change</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <RatingLine key={row.key} row={row} rank={index + 1} />
            ))}
          </tbody>
        </table>
      </ScrollRegion>

      <footer className="mt-3 flex flex-wrap items-center gap-3 text-[12.5px] font-medium text-soft">
        <span>
          {board.lastMatch
            ? `Last update: ${board.lastMatch.title}, ${board.lastMatch.result}${board.lastMatch.endedAt ? ` • ${fixtureDate(new Date(board.lastMatch.endedAt))}` : ''}`
            : `No ${format} match in the books yet — ratings stand at the career starting points.`}
        </span>
        {board.rows.length > TOP_PLAYERS && (
          <button
            type="button"
            onClick={() => setShowAll((current) => !current)}
            className="tap-link ml-auto font-extrabold text-sky transition-colors hover:text-ink"
          >
            {showAll ? `Show top ${TOP_PLAYERS}` : `Show all ${board.rows.length} players`}
          </button>
        )}
      </footer>
    </section>
  );
}

function RatingLine({ row, rank }: { row: RatingRow; rank: number }) {
  return (
    <tr className={rank <= 3 ? 'bg-live/5' : undefined}>
      <td className={`${TD} font-extrabold tabular-nums`}>{rank}</td>
      <td className={`${TD} font-bold whitespace-nowrap`}>{row.name}</td>
      <td className={TD}>
        <span className="flex items-center gap-2">
          <TeamBadge code={row.team} />
          <span className="font-semibold">{row.team}</span>
        </span>
      </td>
      <td className={`${TD} text-soft`}>{row.role}</td>
      <td className={TD_NUM}>{row.matches}</td>
      <td className={TD_NUM}>{row.runs}</td>
      <td className={TD_NUM}>{row.wickets}</td>
      <td className={`${TD_NUM} font-extrabold text-ink`}>{row.rating}</td>
      <td className={TD_NUM}>
        <ChangeCell change={row.change} />
      </td>
    </tr>
  );
}

function ChangeCell({ change }: { change: number | null }) {
  if (change === null || change === 0) {
    return <span className="text-soft">—</span>;
  }
  return change > 0 ? (
    <span className="font-extrabold text-live">▲ {change}</span>
  ) : (
    <span className="font-extrabold text-event">▼ {Math.abs(change)}</span>
  );
}

/** Every series and its matches — T20, ICC, Test and the IPL — in one table, each fixture opening its details. */
export function SeriesTable({
  now,
  onPick,
  initialCorner = 't20',
  pinned = false,
}: {
  now: Date;
  onPick: (fixture: Fixture) => void;
  initialCorner?: Corner;
  /** A format's own corner: only that format's series and matches, with no format switch. */
  pinned?: boolean;
}) {
  const [chosen, setChosen] = useState<Corner>(initialCorner);
  const corner = pinned ? initialCorner : chosen;
  const rows = seriesSchedules(now)
    .filter((series) => series.kind === corner)
    .flatMap((series) => series.matches.map((fixture, index) => ({ series, fixture, index })));
  const cornerName = CORNERS.find((each) => each.id === corner)?.name ?? corner;

  return (
    <section aria-labelledby="series-table-heading" className="tile p-5">
      <header className="mb-4 flex flex-wrap items-center gap-3">
        <span className={`${HEAD_ICON} tile-icon-teal`} aria-hidden>
          <CalendarDays size={16} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="series-table-heading" className="text-[17px] font-extrabold">
            Series & matches
          </h2>
          <p className="text-[12.5px] font-medium text-soft">Every fixture of the season, with its date and ground</p>
        </div>
        {!pinned && (
          <div role="group" aria-label="Series format" className="flex w-full flex-wrap gap-2 sm:w-auto">
            {CORNERS.map((each) => (
              <button
                key={each.id}
                type="button"
                aria-pressed={corner === each.id}
                onClick={() => setChosen(each.id)}
                className={FORMAT_PILL}
              >
                {each.name}
                {each.id === 'ipl' && <span className="rounded-full bg-sun/20 px-2 py-0.5 text-[10.5px] font-extrabold text-sun uppercase">Soon</span>}
              </button>
            ))}
          </div>
        )}
      </header>

      {corner === 'ipl' ? (
        <IplComingSoon />
      ) : (
        <div
          role="region"
          aria-label={`${cornerName} series and matches`}
          tabIndex={0}
          className="max-h-[28rem] overflow-auto rounded-2xl"
        >
          <table aria-label={`${cornerName} series and matches`} className="w-full min-w-[38rem] border-separate border-spacing-0">
            <thead className="sticky top-0 bg-panel">
              <tr>
                <th scope="col" className={TH}>Series</th>
                <th scope="col" className={TH}>Match</th>
                <th scope="col" className={TH}>Fixture</th>
                <th scope="col" className={TH}>Ground</th>
                <th scope="col" className={TH_NUM}>When</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ series, fixture, index }) => (
                <tr key={fixture.id}>
                  <td className={TD}>
                    <span className="block font-bold">{series.name}</span>
                    <span className="text-[12px] font-medium text-soft">{series.format}</span>
                  </td>
                  <td className={`${TD} font-semibold whitespace-nowrap`}>{fixture.label ?? `Match ${index + 1}`}</td>
                  <td className={TD}>
                    <button
                      type="button"
                      onClick={() => onPick(fixture)}
                      className="tap-link text-left font-bold text-sky transition-colors hover:text-ink"
                    >
                      {fixture.teams[0].name} vs {fixture.teams[1].name}
                    </button>
                  </td>
                  <td className={`${TD} text-soft`}>{fixture.venue}</td>
                  <td className={`${TD_NUM} whitespace-nowrap`}>{fixtureDate(fixture.startsAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
