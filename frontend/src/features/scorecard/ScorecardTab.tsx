import { type ReactNode, useState } from 'react';
import { Choice } from '../../components/Choice';
import { Panel } from '../../components/Panel';
import { ScrollRegion } from '../../components/ScrollRegion';
import { useMatch } from '../../context/MatchContext';
import { ordinal, rate } from '../../services/format';
import { currentInnings, teamOf } from '../../services/matchState';
import type { Extras, Innings, Match, Partnership } from '../../services/types';
import { RunsPerOver } from '../scoreboard/RunsPerOver';

export function ScorecardTab() {
  const match = useMatch();
  // Follows the live innings until the fan picks one. The game is part of the choice, because the next one starts over.
  const [picked, setPicked] = useState<{ cycle: number; innings: number } | null>(null);
  const innings =
    (picked?.cycle === match.cycle && match.innings.find(({ number }) => number === picked.innings)) || currentInnings(match);
  const team = teamOf(match, innings.battingTeamId);

  return (
    <div className="columns-main">
      <div className="grid min-w-0 content-start gap-3">
        <Choice
          label="Innings"
          options={match.innings.map((each) => ({
            value: String(each.number),
            label: `${teamOf(match, each.battingTeamId).name} ${each.runs}/${each.wickets}`,
          }))}
          value={String(innings.number)}
          onChange={(number) => setPicked({ cycle: match.cycle, innings: Number(number) })}
        />
        <Batting match={match} innings={innings} title={`${team.name} batting`} />
        <Bowling innings={innings} title={`${teamOf(match, innings.bowlingTeamId).name} bowling`} />
      </div>
      <div className="column-side">
        <Partnerships partnerships={innings.partnerships} />
        <FallOfWickets innings={innings} />
        <RunsPerOver />
        <Results match={match} />
      </div>
    </div>
  );
}

function Batting({ match, innings, title }: { match: Match; innings: Innings; title: string }) {
  const batted = new Set(innings.batting.map((line) => line.playerId));
  const waiting = teamOf(match, innings.battingTeamId).players.filter((player) => !batted.has(player.id));
  return (
    <Panel title={title}>
      <ScrollRegion label={`${title} table`} className="strip">
        <table className="stats">
          <thead>
            <tr>
              <th scope="col">Batter</th>
              <th scope="col">R</th>
              <th scope="col">B</th>
              <th scope="col">4s</th>
              <th scope="col">6s</th>
              <th scope="col">SR</th>
            </tr>
          </thead>
          <tbody>
            {innings.batting.map((line) => (
              <tr key={line.playerId}>
                <th scope="row" className="w-full">
                  <span className={line.out ? '' : 'font-bold'}>{line.name}</span>
                  <span className="block text-[13px] text-soft">{line.dismissal}</span>
                </th>
                <td className="font-bold">{line.runs}</td>
                <td>{line.balls}</td>
                <td>{line.fours}</td>
                <td>{line.sixes}</td>
                <td className="text-soft">{line.strikeRate.toFixed(1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollRegion>
      <dl className="grid gap-y-1 border-t border-line px-4 py-3 tabular-nums">
        <Total name="Extras" note={describeExtras(innings.extras)}>{innings.extras.total}</Total>
        <Total name="Total" note={`${innings.overs} overs, ${rate(innings.runRate)} an over`}>
          {innings.runs}/{innings.wickets}
        </Total>
      </dl>
      {waiting.length > 0 && (
        <p className="border-t border-line px-4 py-3">
          <span className="text-soft">{innings.complete ? 'Did not bat:' : 'Yet to bat:'}</span>{' '}
          {waiting.map((player) => player.name).join(', ')}
        </p>
      )}
    </Panel>
  );
}

function Total({ name, note, children }: { name: string; note: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline gap-2">
      <dt className="font-bold">{name}</dt>
      <dd className="flex flex-1 items-baseline justify-between gap-4">
        <span className="text-soft">{note}</span>
        <span className="font-bold">{children}</span>
      </dd>
    </div>
  );
}

function describeExtras({ wides, noBalls, byes, legByes }: Extras): string {
  const parts = [
    [wides, 'wd'],
    [noBalls, 'nb'],
    [byes, 'b'],
    [legByes, 'lb'],
  ].filter(([number]) => number !== 0);
  return parts.length === 0 ? 'none' : parts.map(([number, name]) => `${number} ${name}`).join(', ');
}

function Bowling({ innings, title }: { innings: Innings; title: string }) {
  return (
    <Panel title={title}>
      <ScrollRegion label={`${title} table`} className="strip">
        <table className="stats">
          <thead>
            <tr>
              <th scope="col">Bowler</th>
              <th scope="col">O</th>
              <th scope="col">M</th>
              <th scope="col">R</th>
              <th scope="col">W</th>
              <th scope="col">Econ</th>
            </tr>
          </thead>
          <tbody>
            {innings.bowling.map((line) => (
              <tr key={line.playerId}>
                <th scope="row" className="w-full">{line.name}</th>
                <td>{line.overs}</td>
                <td>{line.maidens}</td>
                <td>{line.runs}</td>
                <td className="font-bold">{line.wickets}</td>
                <td className="text-soft">{rate(line.economy)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollRegion>
      {innings.bowling.length === 0 && <p className="border-t border-line px-4 py-3 text-soft">Nobody has bowled yet.</p>}
    </Panel>
  );
}

function Partnerships({ partnerships }: { partnerships: Partnership[] }) {
  const longest = Math.max(1, ...partnerships.map((stand) => stand.runs));
  return (
    <Panel title="Partnerships" secondary>
      <ol>
        {partnerships.map((stand) => (
          <li key={stand.wicket} className="border-t border-line px-4 py-2.5 tabular-nums">
            <div className="flex items-baseline justify-between gap-3">
              <span className="min-w-0">
                {stand.batter1} <span className="text-soft">{stand.batter1Runs}</span>, {stand.batter2}{' '}
                <span className="text-soft">{stand.batter2Runs}</span>
              </span>
              <span className="shrink-0">
                <span className="font-bold">{stand.runs}</span> <span className="text-soft">({stand.balls})</span>
              </span>
            </div>
            <div className="mt-1.5 flex items-center gap-3">
              <span aria-hidden className="h-1.5 flex-1">
                <span
                  className={`block h-full ${stand.unbroken ? 'bg-live' : 'bg-control'}`}
                  style={{ width: `${(stand.runs / longest) * 100}%` }}
                />
              </span>
              <span className="text-[13px] text-soft">{ordinal(stand.wicket)} wicket</span>
            </div>
          </li>
        ))}
      </ol>
    </Panel>
  );
}

function FallOfWickets({ innings }: { innings: Innings }) {
  return (
    <Panel title="Fall of wickets" secondary>
      {innings.fallOfWickets.length === 0 ? (
        <p className="px-4 pb-4 text-soft">No wicket has fallen.</p>
      ) : (
        <ol>
          {innings.fallOfWickets.map((fall) => (
            <li key={fall.wicket} className="flex gap-3 border-t border-line px-4 py-2 tabular-nums">
              <span className="w-14 font-bold">{fall.score}/{fall.wicket}</span>
              <span className="mr-auto">{fall.name}</span>
              <span className="text-soft">{fall.overs} overs</span>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}

function Results({ match }: { match: Match }) {
  if (match.recentResults.length === 0) {
    return null;
  }
  return (
    <Panel title="Earlier results" secondary>
      <ol>
        {match.recentResults.map((past) => (
          <li key={past.cycle} className="border-t border-line px-4 py-2.5 tabular-nums">
            <p className="font-medium">{past.result}</p>
            <p className="text-soft">
              {past.scores.map((score) => `${score.shortName} ${score.runs}/${score.wickets} (${score.overs})`).join(', ')}
            </p>
          </li>
        ))}
      </ol>
    </Panel>
  );
}
