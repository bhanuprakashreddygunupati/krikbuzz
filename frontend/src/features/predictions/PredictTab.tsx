import { Button } from '../../components/Button';
import { Notice } from '../../components/Notice';
import { Panel } from '../../components/Panel';
import { useAuth } from '../../context/AuthContext';
import { useMatch } from '../../context/MatchContext';
import { useMyPredictions } from '../../hooks/queries';
import { overName, range } from '../../services/format';
import { battingTeam, openOvers } from '../../services/matchState';
import type { Match, Prediction } from '../../services/types';
import { InningsCompare } from '../analysis/InningsCompare';
import { Leaderboard } from '../leaderboard/Leaderboard';
import { BeNumberOne, PredictWinHero } from './PredictWin';
import { WinnerPoll } from './WinnerPoll';
import { BucketPicker } from './BucketPicker';
import { NextOverPrediction } from './NextOverPrediction';

const AHEAD = 4;

export function PredictTab() {
  const match = useMatch();
  const later = openOvers(match, AHEAD + 1).slice(1);
  return (
    <div className="columns-main">
      <div className="grid min-w-0 content-start gap-3">
        <PredictWinHero />
        <div id="call-the-over" className="scroll-mt-32">
          <NextOverPrediction />
        </div>
        {/* How both innings have flowed, over by over — read the game, then call the next one. */}
        <InningsCompare kind="batting" />
        <InningsCompare kind="bowling" />
        {later.length > 0 && (
          <Panel title="Call later overs now">
            <ol>
              {later.map((over) => (
                <li
                  key={`${match.cycle}-${over.innings}-${over.over}`}
                  className="grid items-center gap-x-4 gap-y-2 border-t border-line px-4 py-3 sm:grid-cols-[8rem_1fr]"
                >
                  <span>
                    {overName(over.over)} <span className="text-soft">{battingTeam(match, over.innings).shortName}</span>
                  </span>
                  <BucketPicker over={over} />
                </li>
              ))}
            </ol>
          </Panel>
        )}
        <MyPredictions match={match} />
      </div>
      <div className="column-side">
        <WinnerPoll />
        <Leaderboard />
        <BeNumberOne />
      </div>
    </div>
  );
}

function MyPredictions({ match }: { match: Match }) {
  const { user, requireSignIn } = useAuth();
  const { data: mine, isPending, error, refetch } = useMyPredictions();
  if (!user) {
    return (
      <Panel title="Your predictions">
        <Notice action={<Button look="quiet" onClick={() => void requireSignIn()}>Sign in</Button>}>
          Sign in to see how your predictions turned out.
        </Notice>
      </Panel>
    );
  }
  return (
    <Panel title="Your predictions">
      {isPending && <Notice>Loading your predictions…</Notice>}
      {error && <Notice action={<Button look="quiet" onClick={() => void refetch()}>Try again</Button>}>{error.message}</Notice>}
      {mine?.length === 0 && <Notice>None in this match yet. Pick a range above and it will be listed here.</Notice>}
      {mine && mine.length > 0 && (
        <table className="stats">
          <thead>
            <tr>
              <th scope="col">Over</th>
              <th scope="col">You said</th>
              <th scope="col">Runs</th>
              <th scope="col">Points</th>
            </tr>
          </thead>
          <tbody>
            {[...mine]
              .sort((a, b) => b.innings - a.innings || b.over - a.over)
              .map((prediction) => (
                <tr key={`${prediction.innings}-${prediction.over}`}>
                  <th scope="row" className="w-full">
                    {overName(prediction.over)}{' '}
                    <span className="text-soft">{battingTeam(match, prediction.innings).shortName}</span>
                  </th>
                  <td>{range(prediction.bucket)}</td>
                  <Outcome match={match} prediction={prediction} />
                </tr>
              ))}
          </tbody>
        </table>
      )}
    </Panel>
  );
}

function Outcome({ match, prediction }: { match: Match; prediction: Prediction }) {
  if (prediction.status === 'SETTLED') {
    return (
      <>
        <td>{prediction.runs}</td>
        <td className={prediction.points > 0 ? 'font-bold text-live' : ''}>{prediction.points}</td>
      </>
    );
  }
  const innings = match.innings.find(({ number }) => number === prediction.innings);
  const notBowled =
    prediction.status === 'VOID' ||
    (innings?.complete && !innings.overSummaries.some(({ over }) => over === prediction.over));
  return (
    <td colSpan={2} className="whitespace-nowrap text-soft">
      {notBowled ? 'Not bowled' : 'To come'}
    </td>
  );
}
