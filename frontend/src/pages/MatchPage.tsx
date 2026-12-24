import { useEffect, useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { AlertsToggle } from '../components/AlertsToggle';
import { BigEventOverlay } from '../components/EventOverlay';
import { CheerPicker } from '../components/CheerPicker';
import { SupportPrompt } from '../components/SupportPrompt';
import { Button } from '../components/Button';
import crowdBanner from '../assets/crowd-banner.png';
import { MatchProvider, useLive, useMatch } from '../context/MatchContext';
import { useToast } from '../context/ToastContext';
import { AskTab, type Exchange } from '../features/ask-match/AskTab';
import { MatchAnalysis } from '../features/analysis/InningsCompare';
import { ChatTab } from '../features/chat/ChatTab';
import { CommentaryTab } from '../features/commentary/CommentaryTab';
import { LiveCommentary } from '../features/commentary/LiveCommentary';
import { Leaderboard } from '../features/leaderboard/Leaderboard';
import { WinnerPoll } from '../features/predictions/WinnerPoll';
import { MatchInfo } from '../features/scoreboard/MatchInfo';
import { NextOverPrediction } from '../features/predictions/NextOverPrediction';
import { PredictTab } from '../features/predictions/PredictTab';
import { AtTheCrease } from '../features/scoreboard/AtTheCrease';
import { RecentBalls } from '../features/scoreboard/RecentBalls';
import { RunsPerOver } from '../features/scoreboard/RunsPerOver';
import { Scoreboard } from '../features/scoreboard/Scoreboard';
import { ScorecardTab } from '../features/scorecard/ScorecardTab';
import { useMyPredictions } from '../hooks/queries';
import { count, overName } from '../services/format';
import { teamOf } from '../services/matchState';
import { BottomNav, MatchTabs, TABS } from './MatchTabs';
import { TopBar } from './TopBar';

export function MatchPage() {
  const { matchId = '', tab = 'overview' } = useParams();
  if (!TABS.some(({ path }) => path === tab)) {
    return <Navigate to={`/matches/${matchId}`} replace />;
  }
  return (
    <MatchProvider key={matchId} matchId={matchId}>
      <MatchCentre tab={tab} />
    </MatchProvider>
  );
}

function MatchCentre({ tab }: { tab: string }) {
  const loaded = useLive((state) => state.match !== null);
  return (
    <div className="flex page-min flex-col">
      <TopBar />
      {loaded ? <LoadedMatch tab={tab} /> : <Loading />}
    </div>
  );
}

function Loading() {
  const unreachable = useLive((state) => state.unreachable);
  return (
    <main className="grid flex-1 place-content-center justify-items-center gap-4 p-6 text-center">
      <h1 className="text-2xl font-bold font-stretch-semi-expanded">
        {unreachable ? 'The match is out of reach' : 'Taking you to the match'}
      </h1>
      {unreachable && (
        <>
          <p className="max-w-prose text-soft">The server does not answer. We keep trying, so you can leave this page open.</p>
          <Button look="quiet" onClick={() => window.location.reload()}>Reload</Button>
        </>
      )}
    </main>
  );
}

function LoadedMatch({ tab }: { tab: string }) {
  const [conversation, setConversation] = useState<Exchange[]>([]);
  // Loaded on every tab, so that a fan hears how a prediction turned out wherever they are.
  useMyPredictions();
  useScoreInTitle();
  useRecoveryToast();

  return (
    <>
      <BigEventOverlay />
      <SupportPrompt />
      <div className="score-strip safe-top sticky top-0 z-20">
        <div className="flex items-center gap-3 px-3 py-1.5 md:px-6">
          <CheerPicker />
          <div className="ml-auto">
            <AlertsToggle />
          </div>
        </div>
        <Scoreboard />
        <MatchTabs active={tab} />
      </div>
      <main className="mx-auto w-full max-w-[88rem] flex-1 p-3 max-sm:pb-20 md:px-6">
        <h1 className="sr-only">{TABS.find(({ path }) => path === tab)?.name}</h1>
        {tab === 'overview' && <Overview />}
        {tab === 'scorecard' && <ScorecardTab />}
        {tab === 'commentary' && <CommentaryTab />}
        {tab === 'predict' && <PredictTab />}
        {tab === 'fans' && <ChatTab />}
        {tab === 'ask' && <AskTab conversation={conversation} onChange={setConversation} />}
      </main>
      <Announcements />
      <BottomNav active={tab} />
    </>
  );
}

/** The ground at night, with the fixture written across it — the mockup's stadium card. */
function StadiumBanner() {
  const match = useMatch();
  return (
    <section aria-label="The ground" className="vibes min-h-40 max-md:hidden">
      <img src={crowdBanner} alt="" aria-hidden className="absolute inset-0 size-full object-cover" />
      <div className="relative z-10 flex h-full flex-col justify-end gap-0.5 p-4">
        <p className="text-[12.5px] font-bold tracking-wide text-sky uppercase">{match.format} • Match {match.cycle}</p>
        <p className="text-lg font-extrabold">{match.venue}</p>
        <p className="text-[13px] font-medium text-soft">{match.title}</p>
      </div>
    </section>
  );
}

/** Two columns side by side. On phones they become one, in the order that matters while a ball is being bowled. */
function Overview() {
  return (
    <>
      <div className="columns-main max-md:flex max-md:flex-col">
        <div className="grid min-w-0 content-start gap-3 max-md:contents">
          <StadiumBanner />
          <AtTheCrease />
          <RecentBalls />
          <MatchInfo className="max-md:order-2" />
          <LiveCommentary className="max-md:order-1" />
        </div>
        <div className="column-side max-md:contents">
          <NextOverPrediction />
          <WinnerPoll className="max-md:order-2" />
          <RunsPerOver className="max-md:order-2" />
          <Leaderboard top={5} className="max-md:order-2" />
        </div>
      </div>
      <MatchAnalysis />
    </>
  );
}

/** Keeps the score visible in the browser tab. */
function useScoreInTitle() {
  const match = useMatch();
  const { battingTeamId, runs, wickets, overs } = match.currentScore;
  const title = `${teamOf(match, battingTeamId).shortName} ${runs}/${wickets} (${overs}) | Krikbuzz Live`;
  useEffect(() => {
    document.title = title;
    return () => {
      document.title = 'Krikbuzz Live';
    };
  }, [title]);
}

function useRecoveryToast() {
  const toast = useToast();
  const recovered = useLive((state) => state.recovered);
  useEffect(() => {
    if (recovered && recovered.missed > 0) {
      toast(`You are back. ${count(recovered.missed, 'ball')} caught up.`);
    }
  }, [recovered, toast]);
}

/** For screen readers: wickets and the score after each over. Every single ball would be too much. */
function Announcements() {
  const last = useLive((state) => state.balls.at(-1));
  const [text, setText] = useState('');
  useEffect(() => {
    if (!last) {
      return;
    }
    const { runs, wickets, currentOver, status, summary } = last.score;
    if (status !== 'LIVE') {
      setText(summary);
    } else if (last.isWicket) {
      setText(`Wicket. ${last.text}. ${runs} for ${wickets}.`);
    } else if (currentOver?.finished) {
      setText(`End of ${overName(currentOver.over).toLowerCase()}. ${runs} for ${wickets}.`);
    }
  }, [last]);
  return (
    <p aria-live="polite" className="sr-only">
      {text}
    </p>
  );
}
