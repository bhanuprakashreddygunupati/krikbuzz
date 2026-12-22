import { useState } from 'react';
import { Notice } from '../../components/Notice';
import { Panel } from '../../components/Panel';
import { Choice } from '../../components/Choice';
import { useLive } from '../../context/MatchContext';
import type { Ball } from '../../services/types';
import { NextOverPrediction } from '../predictions/NextOverPrediction';
import { AtTheCrease } from '../scoreboard/AtTheCrease';
import { CommentaryFeed } from './CommentaryFeed';

const FILTERS: Record<string, { label: string; keep: (ball: Ball) => boolean; empty: string }> = {
  all: { label: 'All balls', keep: () => true, empty: 'Commentary starts with the first ball.' },
  wickets: { label: 'Wickets', keep: (ball) => ball.isWicket, empty: 'No wicket has fallen in this match yet.' },
  boundaries: { label: 'Fours and sixes', keep: (ball) => ball.batRuns === 4 || ball.batRuns === 6, empty: 'No four or six in this match yet.' },
};

export function CommentaryTab() {
  const balls = useLive((state) => state.balls);
  const [filter, setFilter] = useState('all');
  const { keep, empty } = FILTERS[filter]!;
  const shown = balls.filter(keep);
  return (
    <div className="columns-main">
      <Panel
        title="Ball by ball"
        aside={
          <Choice
            label="Show"
            options={Object.entries(FILTERS).map(([value, { label }]) => ({ value, label }))}
            value={filter}
            onChange={setFilter}
          />
        }
      >
        {shown.length === 0 ? <Notice>{empty}</Notice> : <CommentaryFeed balls={shown} overSummaries={filter === 'all'} />}
      </Panel>
      <div className="column-side">
        <NextOverPrediction />
        <AtTheCrease secondary />
      </div>
    </div>
  );
}
