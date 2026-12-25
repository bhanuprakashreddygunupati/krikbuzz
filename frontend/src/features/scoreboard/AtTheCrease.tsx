import { Panel } from '../../components/Panel';
import { ScrollRegion } from '../../components/ScrollRegion';
import { useMatch } from '../../context/MatchContext';
import { count, rate } from '../../services/format';
import { currentInnings } from '../../services/matchState';

/** The two batters, their partnership and the bowler. */
export function AtTheCrease({ className = '', secondary = false }: { className?: string; secondary?: boolean }) {
  const match = useMatch();
  const { striker, nonStriker, bowler, partnership } = match.currentScore;
  const innings = currentInnings(match);
  const lastWicket = innings.fallOfWickets.at(-1);
  // In batting order, so the rows stay where they are when the strike changes.
  const batters = [striker, nonStriker].filter((line) => line !== null).sort((a, b) => a.position - b.position);

  return (
    <Panel title="At the crease" secondary={secondary} className={className}>
      <ScrollRegion label="At the crease table" className="strip">
        <table className="stats">
          <thead>
            <tr>
              <th scope="col">Batting</th>
              <th scope="col"><abbr title="Runs" className="no-underline">R</abbr></th>
              <th scope="col"><abbr title="Balls" className="no-underline">B</abbr></th>
              <th scope="col">4s</th>
              <th scope="col">6s</th>
              <th scope="col"><abbr title="Strike rate" className="no-underline">SR</abbr></th>
            </tr>
          </thead>
          <tbody>
            {batters.map((line) => {
              const facing = match.status === 'LIVE' && line.playerId === striker?.playerId;
              return (
                <tr key={line.playerId}>
                  <th scope="row" className="w-full whitespace-nowrap">
                    <span className={facing ? 'font-bold' : ''}>{line.name}</span>
                    {facing && (
                      <span className="ml-1.5 text-live">
                        <span aria-hidden>*</span>
                        <span className="sr-only">on strike</span>
                      </span>
                    )}
                  </th>
                  <td className="font-bold">{line.runs}</td>
                  <td>{line.balls}</td>
                  <td>{line.fours}</td>
                  <td>{line.sixes}</td>
                  <td className="text-soft">{line.strikeRate.toFixed(1)}</td>
                </tr>
              );
            })}
          </tbody>
          {bowler && (
            <>
              <thead>
                <tr>
                  <th scope="col" className="border-t border-line">Bowling</th>
                  <th scope="col" className="border-t border-line"><abbr title="Overs" className="no-underline">O</abbr></th>
                  <th scope="col" className="border-t border-line"><abbr title="Maidens" className="no-underline">M</abbr></th>
                  <th scope="col" className="border-t border-line"><abbr title="Runs" className="no-underline">R</abbr></th>
                  <th scope="col" className="border-t border-line"><abbr title="Wickets" className="no-underline">W</abbr></th>
                  <th scope="col" className="border-t border-line"><abbr title="Economy" className="no-underline">Econ</abbr></th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row" className="whitespace-nowrap">{bowler.name}</th>
                  <td>{bowler.overs}</td>
                  <td>{bowler.maidens}</td>
                  <td>{bowler.runs}</td>
                  <td className="font-bold">{bowler.wickets}</td>
                  <td className="text-soft">{rate(bowler.economy)}</td>
                </tr>
              </tbody>
            </>
          )}
        </table>
      </ScrollRegion>
      <p className="border-t border-line px-4 py-2.5 text-soft tabular-nums">
        {partnership?.unbroken ? `Partnership ${partnership.runs} (${partnership.balls})` : `${count(innings.wickets, 'wicket')} down`}
        {lastWicket && (
          <>
            <span className="mx-2" aria-hidden>·</span>
            Last wicket {lastWicket.name}, {lastWicket.score}/{lastWicket.wicket} in {lastWicket.overs} overs
          </>
        )}
      </p>
    </Panel>
  );
}
