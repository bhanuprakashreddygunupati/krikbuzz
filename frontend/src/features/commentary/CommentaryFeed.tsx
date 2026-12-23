import { Fragment } from 'react';
import { BallChip } from '../../components/BallChip';
import { useLive, useMatch } from '../../context/MatchContext';
import { useSummaries } from '../../hooks/queries';
import { count, overName } from '../../services/format';
import { teamOf } from '../../services/matchState';
import type { Ball, CommentaryLine } from '../../services/types';

/** Balls with their commentary, newest first. An over that is complete gets a summary line above it. */
export function CommentaryFeed({ balls, overSummaries = true }: { balls: Ball[]; overSummaries?: boolean }) {
  const match = useMatch();
  const commentary = useLive((state) => state.commentary);
  const latest = useLive((state) => state.balls.at(-1)?.seq);
  const summaries = useSummaries().data ?? [];

  return (
    <ol>
      {balls.toReversed().map((ball) => {
        const over = ball.score.currentOver;
        const summary = summaries.find((candidate) => candidate.innings === ball.innings);
        return (
          <Fragment key={ball.seq}>
            {ball.score.status !== 'LIVE' && (
              <li className="border-t border-line bg-raised px-4 py-3">
                <p className="font-bold">{ball.score.summary}</p>
                {summary && (
                  <div className="mt-1 max-w-prose">
                    <p>{summary.text}</p>
                    {summary.highlights?.length > 0 && (
                      <ul className="mt-1.5 grid gap-0.5 text-soft">
                        {summary.highlights.map((highlight) => (
                          <li key={highlight} className="flex gap-2">
                            <span aria-hidden="true" className="mt-[0.45em] size-1.5 shrink-0 rounded-full bg-live" />
                            {highlight}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </li>
            )}
            {overSummaries && over?.finished && (
              <li className="flex flex-wrap items-baseline gap-x-4 border-t border-line bg-raised px-4 py-2 tabular-nums">
                <span className="font-bold">End of {overName(ball.over).toLowerCase()}</span>
                <span className="text-soft">
                  {count(over.runs, 'run')}
                  {over.wickets > 0 && `, ${count(over.wickets, 'wicket')}`}
                </span>
                <span className="ml-auto font-bold">
                  {teamOf(match, ball.score.battingTeamId).shortName} {over.score}/{over.wicketsDown}
                </span>
              </li>
            )}
            <BallRow ball={ball} line={commentary.get(ball.seq)} fresh={ball.seq === latest} />
          </Fragment>
        );
      })}
    </ol>
  );
}

function BallRow({ ball, line, fresh }: { ball: Ball; line: CommentaryLine | undefined; fresh: boolean }) {
  return (
    <li className={`grid grid-cols-[2.6rem_2.6rem_minmax(0,1fr)] items-start gap-x-1 border-t border-line px-4 py-2.5 ${fresh ? 'animate-arrive' : ''}`}>
      <span className="pt-0.5 text-soft tabular-nums">
        {ball.over}.{ball.ball}
      </span>
      <BallChip label={ball.label} />
      {/* The facts are there at once. The commentary follows when it is ready; its line is kept free until then. */}
      <span className="min-h-[2.9em]">
        <span className={`block ${ball.isWicket ? 'font-bold text-event' : ball.batRuns >= 4 ? 'font-bold' : ''}`}>
          {ball.text}
        </span>
        {line && <span className="block max-w-prose text-soft">{line.text}</span>}
      </span>
    </li>
  );
}
