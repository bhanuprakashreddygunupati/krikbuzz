import { CloudSun, Medal, Trophy } from 'lucide-react';
import { type FullRecord, bestBowlerOf, pitchKnowledge, topScorerOf } from '../../services/matchRecords';

/** The names of the day, the innings at a glance, and the conditions — everything the record is famous for. */
export function RecordSummaryTab({ record }: { record: FullRecord }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section aria-labelledby="awards-heading" className="tile p-5">
        <h3 id="awards-heading" className="tile-head mb-3 text-[17px] font-extrabold">
          The names of the day
        </h3>
        <ul className="grid gap-2">
          {record.manOfTheMatch && (
            <li className="award-row">
              <span className="award-icon tile-icon tile-icon-sun" aria-hidden>
                <Trophy size={16} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[12.5px] font-bold text-soft">Player of the match</span>
                <span className="block text-[15.5px] font-extrabold">{record.manOfTheMatch}</span>
              </span>
            </li>
          )}
          <li className="award-row">
            <span className="award-icon tile-icon tile-icon-green" aria-hidden>
              <Medal size={16} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[12.5px] font-bold text-soft">Player of the series</span>
              <span className="block text-[15.5px] font-extrabold">
                {record.manOfTheSeries ?? 'Standalone match — no series award'}
              </span>
            </span>
          </li>
          {record.innings.map((card) => {
            const top = topScorerOf(card);
            const best = bestBowlerOf(card);
            return [
              top && (
                <li key={`top-${card.number}`} className="award-row">
                  <span className="award-icon tile-icon" aria-hidden>
                    <Trophy size={16} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[12.5px] font-bold text-soft">Top scorer — {card.battingTeam}</span>
                    <span className="block text-[15.5px] font-extrabold">
                      {top.name} <span className="font-bold text-soft">{top.runs} ({top.balls})</span>
                    </span>
                  </span>
                </li>
              ),
              best && (
                <li key={`bowl-${card.number}`} className="award-row">
                  <span className="award-icon tile-icon tile-icon-green" aria-hidden>
                    <Medal size={16} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[12.5px] font-bold text-soft">Best bowler — {card.bowlingTeam}</span>
                    <span className="block text-[15.5px] font-extrabold">
                      {best.name} <span className="font-bold text-soft">{best.wickets}/{best.runs} ({best.overs} ov)</span>
                    </span>
                  </span>
                </li>
              ),
            ];
          })}
        </ul>
      </section>

      <div className="grid content-start gap-4">
        <section aria-labelledby="glance-heading" className="tile p-5">
          <h3 id="glance-heading" className="tile-head mb-3 text-[17px] font-extrabold">
            The innings at a glance
          </h3>
          <table className="record-table" aria-label="Innings scores">
            <thead>
              <tr>
                <th scope="col">Innings</th>
                <th scope="col">Team</th>
                <th scope="col" className="num">Score</th>
                <th scope="col" className="num">Overs</th>
              </tr>
            </thead>
            <tbody>
              {record.innings.map((card) => (
                <tr key={card.number}>
                  <td>{card.number === 1 ? '1st' : '2nd'}</td>
                  <td className="font-extrabold">{card.battingTeam}</td>
                  <td className="num text-[16px] font-extrabold">
                    {card.runs}/{card.wickets}
                  </td>
                  <td className="num">{card.overs}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-[13.5px] font-bold text-live">{record.result}</p>
        </section>

        <section aria-labelledby="conditions-heading" className="tile p-5">
          <h3 id="conditions-heading" className="tile-head mb-3 flex items-center gap-2 text-[17px] font-extrabold">
            <span className="tile-icon grid size-8 place-items-center rounded-lg" aria-hidden>
              <CloudSun size={16} />
            </span>
            The conditions it was played in
          </h3>
          <dl className="grid gap-0">
            <div className="info-row">
              <dt>Pitch</dt>
              <dd className="max-w-72 text-right">{record.pitch}</dd>
            </div>
            <div className="info-row">
              <dt>Weather</dt>
              <dd className="max-w-72 text-right">{record.weather}</dd>
            </div>
          </dl>
          <p className="mt-2 text-[13.5px] text-soft">{pitchKnowledge(record.pitch)}</p>
        </section>
      </div>
    </div>
  );
}
