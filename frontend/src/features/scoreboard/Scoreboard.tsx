import { BallChip } from '../../components/BallChip';
import { TeamBadge } from '../../components/Brand';
import { useLive, useMatch } from '../../context/MatchContext';
import { overName, rate } from '../../services/format';
import { BALLS_PER_OVER, teamOf } from '../../services/matchState';
import type { Match } from '../../services/types';
import { ScorePlates } from './ScorePlates';

/** The score, the state of the chase and the current over. It stays in view on every tab. */
export function Scoreboard() {
  const match = useMatch();
  const score = match.currentScore;
  const batting = teamOf(match, score.battingTeamId);
  const fielding = teamOf(match, score.bowlingTeamId);
  const theirs = match.innings.find((innings) => innings.battingTeamId === fielding.id);

  return (
    <section aria-label="Score" className="bg-board/40">
      <p className="sr-only">
        {batting.name} {score.runs} for {score.wickets} after {score.overs} overs. {score.summary}.
      </p>

      {/* Phones: two compact lines */}
      <div className="px-4 py-2.5 md:hidden" aria-hidden>
        <div className="flex items-baseline gap-2">
          <TeamBadge code={batting.shortName} />
          <span className="text-lg font-bold font-stretch-semi-expanded">{batting.shortName}</span>
          <span className="text-[28px]/8 font-bold tabular-nums">
            {score.runs}/{score.wickets}
          </span>
          <span className="text-soft tabular-nums">{score.overs} ov</span>
          <span className="ml-auto text-soft tabular-nums">
            {fielding.shortName} {theirs ? `${theirs.runs}/${theirs.wickets}` : 'yet to bat'}
          </span>
        </div>
        <div className="mt-0.5 flex items-baseline justify-between gap-3">
          <span className="truncate font-medium">{score.summary}</span>
          <span className="shrink-0 text-sm text-soft tabular-nums">
            {score.requiredRunRate === null ? `CRR ${rate(score.runRate)}` : `RRR ${rate(score.requiredRunRate)}`}
          </span>
        </div>
      </div>

      <div className="mx-auto hidden max-w-[88rem] grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-6 px-6 py-3 md:grid lg:gap-10">
        <div>
          <p className="mb-1.5 flex items-center justify-between gap-4">
            <span className="flex items-center gap-2.5 text-xl font-bold font-stretch-expanded">
              <TeamBadge code={batting.shortName} large />
              {batting.name}
            </span>
            <span className="text-soft tabular-nums">{score.overs} overs</span>
          </p>
          <span className="text-[52px] lg:text-[60px]">
            <ScorePlates runs={score.runs} wickets={score.wickets} />
          </span>
        </div>

        <div className="min-w-0">
          <p className="text-[22px]/7 font-bold text-balance lg:text-2xl">{score.summary}</p>
          <Rates match={match} />
          <CurrentOver match={match} />
        </div>

        <div className="self-start text-right">
          <p className="mb-1.5 flex items-center justify-end gap-2.5 text-xl font-bold font-stretch-expanded">
            {fielding.name}
            <TeamBadge code={fielding.shortName} large />
          </p>
          {theirs ? (
            <>
              <p className="text-3xl font-bold tabular-nums">
                {theirs.runs}/{theirs.wickets}
              </p>
              <p className="text-soft tabular-nums">{theirs.overs} overs</p>
            </>
          ) : (
            <p className="text-soft">Yet to bat</p>
          )}
        </div>
      </div>
    </section>
  );
}

function Rates({ match }: { match: Match }) {
  const score = match.currentScore;
  const rates: [string, string][] = [['CRR', rate(score.runRate)]];
  if (score.target !== null) {
    rates.push(['RRR', rate(score.requiredRunRate)], ['Target', String(score.target)]);
  } else if (score.legalBalls >= BALLS_PER_OVER) {
    rates.push(['At this rate', String(Math.round(score.runRate * match.oversPerInnings))]);
  }
  return (
    <dl className="mt-0.5 flex flex-wrap gap-x-5 tabular-nums">
      {rates.map(([name, value]) => (
        <div key={name} className="flex gap-1.5">
          <dt className="text-soft">{name}</dt>
          <dd className="font-bold">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function CurrentOver({ match }: { match: Match }) {
  const lastBall = useLive((state) => state.balls.at(-1));
  const over = match.currentScore.currentOver;
  if (!over || !lastBall) {
    return <p className="mt-2 h-7 text-soft">Waiting for the first ball</p>;
  }
  return (
    <div className="mt-2 flex h-7 items-center gap-3">
      <span className="shrink-0 text-soft">{overName(over.over)}</span>
      <span className="flex shrink-0 gap-1">
        {over.deliveries.map((label, index) => (
          <BallChip key={`${over.over}-${index}`} label={label} fresh={index === over.deliveries.length - 1} />
        ))}
      </span>
      <span
        key={lastBall.seq}
        className={`hidden truncate lg:block ${lastBall.isWicket ? 'font-bold text-event' : 'text-soft'}`}
      >
        {match.currentScore.freeHit ? `${lastBall.text}. Free hit next.` : lastBall.text}
      </span>
    </div>
  );
}
