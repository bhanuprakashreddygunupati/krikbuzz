import type { FullRecord, RecordInnings } from '../../services/matchRecords';

const strikeRate = (runs: number, balls: number) => (balls === 0 ? '–' : ((runs * 100) / balls).toFixed(1));

/** Both innings as tables anyone can read: who faced what, and who bowled what. */
export function RecordScorecard({ record }: { record: FullRecord }) {
  return (
    <div className="grid gap-4">
      {record.innings.map((card) => (
        <InningsTables key={card.number} card={card} />
      ))}
    </div>
  );
}

function InningsTables({ card }: { card: RecordInnings }) {
  const title = `${card.battingTeam} innings`;
  return (
    <section aria-label={`${title} scorecard`} className="tile p-5">
      <header className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-[17px] font-extrabold font-stretch-semi-expanded">
          {card.number === 1 ? '1st innings' : '2nd innings'} — {card.battingTeam}
        </h3>
        <p className="text-[19px] font-extrabold tabular-nums" aria-label={`${title} score`}>
          {card.runs}/{card.wickets} <span className="text-[14px] font-bold text-soft">({card.overs} overs)</span>
        </p>
      </header>

      <div
        className="overflow-x-auto"
        tabIndex={0} // NOSONAR: scroll regions need a tab stop to be keyboard-scrollable; Safari never auto-focuses scrollers (WCAG 2.1.1, axe scrollable-region-focusable)
        role="region"
        aria-label={`${title} batting table`}
      >
        <table className="record-table min-w-[36rem]" aria-label={`${card.battingTeam} batting scorecard`}>
          <thead>
            <tr>
              <th scope="col">Batter</th>
              <th scope="col">How out</th>
              <th scope="col" className="num">R</th>
              <th scope="col" className="num">B</th>
              <th scope="col" className="num">4s</th>
              <th scope="col" className="num">6s</th>
              <th scope="col" className="num">SR</th>
            </tr>
          </thead>
          <tbody>
            {card.batting.map((row) => (
              <tr key={row.name}>
                <td className="font-extrabold whitespace-nowrap">{row.name}</td>
                <td className={row.out ? 'text-soft' : 'font-bold text-live'}>{row.dismissal}</td>
                <td className="num font-extrabold">{row.runs}</td>
                <td className="num">{row.balls}</td>
                <td className="num">{row.fours}</td>
                <td className="num">{row.sixes}</td>
                <td className="num">{strikeRate(row.runs, row.balls)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h4 className="mt-5 mb-2 text-[14.5px] font-extrabold text-soft">{card.bowlingTeam} bowling</h4>
      <div
        className="overflow-x-auto"
        tabIndex={0} // NOSONAR: scroll regions need a tab stop to be keyboard-scrollable; Safari never auto-focuses scrollers (WCAG 2.1.1, axe scrollable-region-focusable)
        role="region"
        aria-label={`${title} bowling table`}
      >
        <table className="record-table min-w-[30rem]" aria-label={`${card.bowlingTeam} bowling figures`}>
          <thead>
            <tr>
              <th scope="col">Bowler</th>
              <th scope="col" className="num">O</th>
              <th scope="col" className="num">M</th>
              <th scope="col" className="num">R</th>
              <th scope="col" className="num">W</th>
              <th scope="col" className="num">Econ</th>
            </tr>
          </thead>
          <tbody>
            {card.bowling.map((row) => (
              <tr key={row.name}>
                <td className="font-extrabold whitespace-nowrap">{row.name}</td>
                <td className="num">{row.overs}</td>
                <td className="num">{row.maidens}</td>
                <td className="num">{row.runs}</td>
                <td className={`num font-extrabold ${row.wickets >= 3 ? 'text-live' : ''}`}>{row.wickets}</td>
                <td className="num">{row.economy.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
