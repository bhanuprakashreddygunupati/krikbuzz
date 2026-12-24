import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight, CalendarDays, CheckCheck, Crown, Flame, MessageCircle, Radio, Send, Sparkles, Trophy,
} from 'lucide-react';
import { type FormEvent, type ReactNode, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AvatarDot, TeamBadge } from '../../components/Brand';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import {
  countdownTo, type Fixture, fixtureDate, type ResultLine, seededHistory,
} from '../../services/fixtures';
import { range } from '../../services/format';
import type { Bucket, ChatMessage, LeaderboardData, Match, MatchSummary } from '../../services/types';
import crowdBanner from '../../assets/crowd-banner.png';
import aiRobot from '../../assets/ai-robot.png';
import trophyArt from '../../assets/trophy.png';

/** "2m ago", "3h ago" — the way the mockup stamps the chat. */
function timeAgo(timestamp: string): string {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(timestamp).getTime()) / 60_000));
  if (minutes < 1) return 'now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  return hours < 24 ? `${hours}h ago` : `${Math.round(hours / 24)}d ago`;
}

/** Ticks the countdowns once a minute, so the fixtures always look alive. */
export function useNow(everyMs = 30_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), everyMs);
    return () => clearInterval(timer);
  }, [everyMs]);
  return now;
}

function TileHead({ icon, tone, title, aside }: { icon: ReactNode; tone?: string; title: string; aside?: ReactNode }) {
  return (
    <div className="tile-head">
      <span className={`tile-icon ${tone ?? ''}`} aria-hidden>
        {icon}
      </span>
      <h2 className="whitespace-nowrap text-[15.5px] xl:text-[16.5px]">{title}</h2>
      {aside}
    </div>
  );
}

/* ---- Live match ---------------------------------------------------------- */

export function LiveMatchTile({ match, detail }: { match: MatchSummary; detail: Match | undefined }) {
  const teams = match.teams;
  const chased = teams.find((team) => team.runs !== null);
  const other = teams.find((team) => team.id !== chased?.id);
  const score = detail?.currentScore;
  return (
    <article className="tile tile-live">
      <TileHead icon={<Flame size={16} />} title="Live Match" />
      <Link to={`/matches/${match.id}`} className="group grid flex-1 content-center gap-3">
        <p className="flex items-center justify-center gap-3">
          <TeamBadge code={teams[0]?.shortName ?? 'IND'} large />
          <span className="text-center">
            <span className="block text-lg font-extrabold group-hover:text-live">
              {teams[0]?.shortName} vs {teams[1]?.shortName}
            </span>
            <span className="block text-[12.5px] font-medium text-soft">
              {match.title} • {match.format}
            </span>
          </span>
          <TeamBadge code={teams[1]?.shortName ?? 'AUS'} large />
        </p>
        <p className="grid grid-cols-[1fr_auto_1fr] items-center text-center">
          <span className="grid justify-items-center">
            <span className="text-[26px] font-extrabold tabular-nums">
              {teams[0]?.runs !== null && teams[0]?.runs !== undefined ? `${teams[0].runs}/${teams[0].wickets}` : 'Yet to bat'}
            </span>
            <span className="text-[13px] font-medium text-soft tabular-nums">
              {teams[0]?.overs ? `(${teams[0].overs} ov)` : ''}
            </span>
          </span>
          <span className="px-2 text-[13px] font-bold text-soft">vs</span>
          <span className="grid justify-items-center">
            <span className="text-[26px] font-extrabold tabular-nums">
              {teams[1]?.runs !== null && teams[1]?.runs !== undefined ? `${teams[1].runs}/${teams[1].wickets}` : 'Yet to bat'}
            </span>
            <span className="text-[13px] font-medium text-soft tabular-nums">
              {teams[1]?.overs ? `(${teams[1].overs} ov)` : ''}
            </span>
          </span>
        </p>
        <p className="rounded-full bg-live/12 px-3 py-2 text-center text-[13.5px] font-bold text-live shadow-[0_0_0_1px_color-mix(in_srgb,var(--color-live)_30%,transparent)_inset]">
          {score?.summary ?? match.summary}
        </p>
        {score?.currentOver && score.currentOver.deliveries.length > 0 && (
          <p className="flex items-center justify-center gap-1.5 pt-1" aria-label="Balls of the current over">
            {score.currentOver.deliveries.map((label, index) => (
              <span key={`${index}-${label}`} className="ball-dot" data-tone={label.startsWith('W') ? 'wicket' : label === '6' ? 'six' : label === '4' ? 'four' : 'plain'}>
                {label}
              </span>
            ))}
          </p>
        )}
        <p className="text-center text-[12.5px] font-medium text-soft">{match.venue}</p>
      </Link>
      <Link
        to={`/matches/${match.id}/commentary`}
        className="tap-link mt-3 inline-flex items-center justify-center gap-2 text-[14px] font-extrabold text-ink transition-colors hover:text-live"
      >
        <span className="grid size-6 place-items-center rounded-full bg-event text-ground" aria-hidden>
          <Radio size={13} />
        </span>
        Live Commentary
        <ArrowRight size={15} aria-hidden />
      </Link>
      <span className="sr-only">{other && chased ? `${chased.name} ${chased.runs}/${chased.wickets}` : ''}</span>
    </article>
  );
}

/* ---- Upcoming matches ----------------------------------------------------- */

export function FixtureRows({ fixtures, now, wide = false, onPick }: {
  fixtures: Fixture[];
  now: Date;
  wide?: boolean;
  /** Opens the full details of the fixture — the same popup the matches page shows. */
  onPick?: (fixture: Fixture) => void;
}) {
  return (
    <ul className={wide ? 'grid gap-2 md:grid-cols-2' : 'grid gap-2'}>
      {fixtures.map((fixture) => {
        const left = countdownTo(fixture.startsAt, now);
        const row = (
          <>
            <div className="min-w-0 flex-1">
              <p className="text-[12px] font-bold text-soft">{fixtureDate(fixture.startsAt)}</p>
              <p className="mt-1 flex items-center gap-2 font-extrabold" aria-label={`${fixture.teams[0].name} versus ${fixture.teams[1].name}`}>
                <TeamBadge code={fixture.teams[0].code} title={fixture.teams[0].name} />
                <span className="text-[12px] font-bold text-soft">vs</span>
                <TeamBadge code={fixture.teams[1].code} title={fixture.teams[1].name} />
              </p>
              <p className="mt-0.5 truncate text-[12.5px] font-medium text-soft">{fixture.series}</p>
            </div>
            <p className="count-chip" aria-label={`Starts in ${left.days} days ${left.hours} hours ${left.minutes} minutes`}>
              <span>{left.days}d</span>
              <span>
                {left.hours}h {left.minutes}m
              </span>
            </p>
          </>
        );
        return (
          <li key={fixture.id}>
            {onPick ? (
              <button
                type="button"
                onClick={() => onPick(fixture)}
                className="home-row w-full text-left"
                aria-label={`${fixture.teams[0].name} versus ${fixture.teams[1].name}, ${fixtureDate(fixture.startsAt)} — details and reminder`}
              >
                {row}
              </button>
            ) : (
              <span className="home-row">{row}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function UpcomingTile({ fixtures, now, onPick }: { fixtures: Fixture[]; now: Date; onPick?: (fixture: Fixture) => void }) {
  return (
    <article className="tile">
      <TileHead
        icon={<CalendarDays size={16} />}
        title="Upcoming Matches"
        aside={
          <Link to="/matches" className="view-all">
            View All <ArrowRight size={13} aria-hidden />
          </Link>
        }
      />
      <FixtureRows fixtures={fixtures.slice(0, 3)} now={now} onPick={onPick} />
    </article>
  );
}

/* ---- Recent results ------------------------------------------------------- */

export function resultLinesOf(detail: Match | undefined): ResultLine[] {
  const real: ResultLine[] = (detail?.recentResults ?? []).map((past) => ({
    id: `cycle-${past.cycle}`,
    title: past.scores.map((score) => score.shortName).join(' vs '),
    result: past.result,
    format: detail?.format ?? '',
    scores: past.scores.map((score) => ({
      code: score.shortName,
      runs: score.runs,
      wickets: score.wickets,
      overs: score.overs,
    })) as ResultLine['scores'],
    venue: detail?.venue,
    playedOn: past.endedAt
      ? new Date(past.endedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
      : undefined,
    note: 'Played in the Krikbuzz Live arena — the scoreboard keeps the record.',
  }));
  const filled = [...real];
  for (const seeded of seededHistory()) {
    // The real cycles and the seeded story can tell the same fixture; never list it twice.
    if (!filled.some((line) => line.title === seeded.title || line.result === seeded.result)) {
      filled.push(seeded);
    }
  }
  return filled.slice(0, 8);
}

export function ResultRows({ results, wide = false, onPick }: {
  results: ResultLine[];
  wide?: boolean;
  /** Opens the full record of the match — the same popup the matches page shows. */
  onPick?: (result: ResultLine) => void;
}) {
  return (
    <ul className={wide ? 'grid gap-2 md:grid-cols-2' : 'grid gap-2'}>
      {results.map((result) => {
        const row = (
          <>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 font-extrabold" aria-label={result.title}>
                <TeamBadge code={result.scores[0].code} />
                <span className="text-[12px] font-bold text-soft">vs</span>
                <TeamBadge code={result.scores[1].code} />
                <span className="sr-only">{result.title}</span>
              </p>
              <p className="mt-0.5 truncate text-[12.5px] font-bold text-live">{result.result}</p>
            </div>
            {result.scores[0].overs && (
              <p className="shrink-0 text-right">
                <span className="block text-[16px] font-extrabold tabular-nums">
                  {result.scores[0].runs}/{result.scores[0].wickets}
                </span>
                <span className="block text-[12px] font-medium text-soft tabular-nums">({result.scores[0].overs} ov)</span>
              </p>
            )}
          </>
        );
        return (
          <li key={result.id}>
            {onPick ? (
              <button
                type="button"
                onClick={() => onPick(result)}
                className="home-row w-full text-left"
                aria-label={`Match record: ${result.title}, ${result.result}`}
              >
                {row}
              </button>
            ) : (
              <span className="home-row">{row}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function ResultsTile({ results, onPick }: { results: ResultLine[]; onPick?: (result: ResultLine) => void }) {
  return (
    <article className="tile">
      <TileHead
        icon={<CheckCheck size={16} />}
        tone="tile-icon-green"
        title="Recent Results"
        aside={
          <Link to="/matches" className="view-all">
            View All <ArrowRight size={13} aria-hidden />
          </Link>
        }
      />
      <ResultRows results={results.slice(0, 3)} onPick={onPick} />
    </article>
  );
}

/* ---- Leaderboard ---------------------------------------------------------- */

export function LeaderboardTile({ matchId }: { matchId: string }) {
  const [by, setBy] = useState<'points' | 'fans'>('points');
  const { data } = useQuery<LeaderboardData>({
    queryKey: ['home', 'leaderboard', matchId],
    queryFn: () => api.leaderboard(matchId),
    refetchInterval: 30_000,
  });
  const rows = [...(data?.leaderboard ?? [])]
    .sort((a, b) => (by === 'points' ? a.rank - b.rank : b.correct / Math.max(1, b.predictions) - a.correct / Math.max(1, a.predictions)))
    .slice(0, 5);

  return (
    <article className="tile">
      <TileHead
        icon={<Trophy size={16} />}
        tone="tile-icon-sun"
        title="Leaderboard"
        aside={
          <Link to={`/matches/${matchId}/predict`} className="view-all">
            View All <ArrowRight size={13} aria-hidden />
          </Link>
        }
      />
      <div role="group" aria-label="Leaderboard order" className="mb-2 flex gap-4 border-b border-line/70">
        {(['points', 'fans'] as const).map((mode) => (
          <button
            key={mode}
            type="button"
            aria-pressed={by === mode}
            onClick={() => setBy(mode)}
            className={`tap-link -mb-px border-b-2 pb-1.5 text-[13.5px] font-bold transition-colors ${
              by === mode ? 'border-live text-ink' : 'border-transparent text-soft hover:text-ink'
            }`}
          >
            {mode === 'points' ? 'Top 5' : 'Top Fans'}
          </button>
        ))}
      </div>
      {rows.length === 0 && <p className="py-3 text-[13.5px] text-soft">Nobody has scored yet — the first prediction takes the crown.</p>}
      <ol className="grid gap-1">
        {rows.map((entry, index) => (
          <li key={entry.userId} className={`flex items-center gap-2.5 rounded-lg px-1.5 py-1 ${entry.rank === 1 ? 'bg-raised/50' : ''}`}>
            <span className={`w-5 text-center text-[14px] font-extrabold tabular-nums ${index === 0 ? 'text-sun' : 'text-soft'}`}>
              {index === 0 ? <Crown size={16} aria-hidden className="mx-auto" /> : index + 1}
            </span>
            <AvatarDot name={entry.name} index={index} />
            <span className="min-w-0 flex-1 truncate text-[14px] font-bold">{entry.name}</span>
            <span className="shrink-0 text-[14px] font-extrabold tabular-nums">
              {by === 'points' ? entry.points : `${Math.round((entry.correct / Math.max(1, entry.predictions)) * 100)}%`}
              <span className="ml-1 text-[11.5px] font-bold text-soft">{by === 'points' ? 'pts' : ''}</span>
            </span>
          </li>
        ))}
      </ol>
    </article>
  );
}

/* ---- Predict the next over (purple) --------------------------------------- */

export function PredictOverTile({ matchId, detail }: { matchId: string; detail: Match | undefined }) {
  const { user, requireSignIn } = useAuth();
  const queries = useQueryClient();
  const [picked, setPicked] = useState<Bucket | null>(null);
  const over = detail?.upcomingOver ?? null;
  const { data: mine } = useQuery({
    queryKey: ['home', 'predictions', matchId, user?.id ?? ''],
    queryFn: () => api.myPredictions(matchId),
    enabled: user !== null,
  });
  const saved = over ? mine?.find((p) => p.innings === over.innings && p.over === over.over)?.bucket ?? null : null;
  const chosen = saved ?? picked;
  const predict = useMutation({
    mutationFn: async (bucket: Bucket) => {
      if (!over || !(await requireSignIn('Create an account to save your prediction and earn points.'))) {
        return null;
      }
      return api.predict(matchId, over, bucket);
    },
    onSuccess: (savedPrediction, bucket) => {
      if (savedPrediction) {
        setPicked(bucket);
        void queries.invalidateQueries({ queryKey: ['home', 'predictions'] });
      }
    },
  });

  return (
    <article className="tile tile-purple">
      <img src={trophyArt} alt="" aria-hidden className="art-screen pointer-events-none absolute -top-2 right-0 w-16 opacity-95" />
      <div className="pr-12">
        <TileHead icon={<Sparkles size={16} />} title="Predict the Next Over" />
      </div>
      <p className="text-[13.5px] font-medium text-white/80">What will be the score?</p>
      {over ? (
        <>
          <div role="group" aria-label="Runs in the next over" className="mt-3 flex gap-2">
            {(['0-5', '6-10', '11+'] as const).map((bucket) => (
              <button
                key={bucket}
                type="button"
                aria-pressed={chosen === bucket}
                disabled={chosen !== null || predict.isPending}
                onClick={() => predict.mutate(bucket)}
                className="bucket-pill tabular-nums"
              >
                {range(bucket)}
              </button>
            ))}
          </div>
          <p className="mt-2.5 text-[12.5px] font-bold text-white/75">
            {chosen ? `You said ${range(chosen)} — 10 points if you are right!` : '10 points for the right range.'}
          </p>
        </>
      ) : (
        <p className="mt-3 text-[13.5px] font-medium text-white/80">Predictions open again when the next match starts.</p>
      )}
      {predict.error && (
        <p role="alert" className="mt-2 text-[13px] font-bold text-sun">
          {predict.error.message}
        </p>
      )}
    </article>
  );
}

/* ---- Fan chat -------------------------------------------------------------- */

export function FanChatTile({ matchId }: { matchId: string }) {
  const { user, requireSignIn } = useAuth();
  const queries = useQueryClient();
  const [text, setText] = useState('');
  const { data: messages = [] } = useQuery<ChatMessage[]>({
    queryKey: ['home', 'chat', matchId],
    queryFn: () => api.chat(matchId),
    refetchInterval: 20_000,
  });
  const post = useMutation({
    mutationFn: async (message: string) => {
      if (!(await requireSignIn('Create an account to join the fan chat.'))) {
        return null;
      }
      return api.postChat(matchId, message);
    },
    onSuccess: (posted) => {
      if (posted) {
        setText('');
        queries.setQueryData<ChatMessage[]>(['home', 'chat', matchId], (known = []) => [...known, posted].slice(-50));
      }
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const message = text.trim();
    if (message) {
      post.mutate(message);
    }
  }

  const latest = messages.slice(-3);
  return (
    <article className="tile">
      <TileHead
        icon={<MessageCircle size={16} />}
        title="Fan Chat"
        aside={
          <>
            <span className="mr-3 inline-flex items-center gap-1.5 text-[12.5px] font-bold text-live">
              <span className="size-1.5 rounded-full bg-live" aria-hidden /> Live
            </span>
            <Link to={`/matches/${matchId}/fans`} className="view-all">
              View All <ArrowRight size={13} aria-hidden />
            </Link>
          </>
        }
      />
      <ul className="grid min-h-28 flex-1 content-start gap-2.5">
        {latest.length === 0 && <li className="text-[13.5px] text-soft">The stands are quiet — say the first word!</li>}
        {latest.map((message, index) => {
          // Same rule as the full chat: your own words on the right, the crowd on the left.
          const mine = user !== null && message.userId === user.id;
          return mine ? (
            <li key={message.id} className="flex justify-end">
              <div className="grid max-w-[85%] justify-items-end gap-0.5">
                <p className="flex flex-row-reverse items-baseline gap-2">
                  <span className="text-[12.5px] font-extrabold text-live">You</span>
                  <span className="text-[11.5px] font-medium text-soft">{timeAgo(message.timestamp)}</span>
                </p>
                <p className="chat-bubble chat-bubble-mine">{message.text}</p>
              </div>
            </li>
          ) : (
            <li key={message.id} className="flex items-start gap-2.5">
              <AvatarDot name={message.name} index={index} />
              <div className="min-w-0">
                <p className="flex items-baseline gap-2">
                  <span className="truncate text-[13.5px] font-extrabold">{message.name}</span>
                  <span className="shrink-0 text-[11.5px] font-medium text-soft">{timeAgo(message.timestamp)}</span>
                </p>
                <p className="chat-bubble mt-0.5">{message.text}</p>
              </div>
            </li>
          );
        })}
      </ul>
      <form onSubmit={submit} className="mt-3 flex gap-2">
        <label htmlFor="home-chat" className="sr-only">
          Say something to the fans
        </label>
        <input
          id="home-chat"
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={280}
          placeholder="Type a message…"
          autoComplete="off"
          enterKeyHint="send"
          className="h-11 min-w-0 flex-1 rounded-full border border-line bg-ground/60 sm:h-10 px-4 text-[14px] outline-none transition-colors placeholder:text-soft focus:border-azure"
        />
        <button
          type="submit"
          aria-label="Post to the chat"
          disabled={post.isPending || !text.trim()}
          className="grid size-11 shrink-0 place-items-center rounded-full bg-azure text-white sm:size-10 shadow-[0_10px_22px_-10px_color-mix(in_srgb,var(--color-azure)_80%,transparent)] transition-transform enabled:hover:-translate-y-0.5 disabled:opacity-50"
        >
          <Send size={17} aria-hidden />
        </button>
      </form>
    </article>
  );
}

/* ---- Ask the Match AI ------------------------------------------------------ */

export function AskAiTile({ matchId }: { matchId: string }) {
  return (
    <article className="tile overflow-visible">
      <TileHead icon={<Bot />} title="Ask the Match AI" />
      <p className="-mt-2 pl-9 text-[12.5px] font-bold text-soft">Your Cricket Assistant</p>
      <div className="relative mt-3 flex flex-1 flex-col">
        <p className="max-w-full rounded-2xl rounded-tl-sm bg-raised/60 px-4 py-3 pr-24 text-[13.5px] font-medium text-ink/90">
          Ask anything about this match… <span className="text-soft">(e.g. who will win?, key players?)</span>
        </p>
        <img
          src={aiRobot}
          alt=""
          aria-hidden
          className="art-screen pointer-events-none absolute -right-1 -bottom-1 w-28 max-sm:w-24"
        />
        <Link to={`/matches/${matchId}/ask`} className="cta-azure mt-auto self-start max-sm:mb-1 sm:mb-2">
          Ask Now <ArrowRight size={16} aria-hidden />
        </Link>
      </div>
    </article>
  );
}

function Bot() {
  return (
    <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
      <rect x="5" y="8" width="14" height="10" rx="3" />
      <path d="M12 8V4M9 4h6M9 13h.01M15 13h.01" strokeLinecap="round" />
    </svg>
  );
}

/* ---- Vibes banner ----------------------------------------------------------- */

export function VibesBanner({ matchId }: { matchId: string }) {
  return (
    <article className="vibes min-h-64">
      <img src={crowdBanner} alt="" aria-hidden className="absolute inset-0 size-full object-cover" />
      <div className="relative z-10 grid h-full content-center justify-items-center gap-2 p-6 text-center">
        <p className="script-word script-white text-[clamp(1.7rem,2.6vw,2.3rem)]">Feel the</p>
        <p className="script-word -mt-3 text-[clamp(2.1rem,3.4vw,3rem)]">Cricket Vibes!</p>
        <p className="mt-1 text-[13.5px] font-extrabold tracking-wide text-ink/90">Live Scores • Predictions • Fan Community</p>
        <Link to={`/matches/${matchId}/fans`} className="cta-sun mt-3">
          Explore More <ArrowRight size={16} aria-hidden />
        </Link>
      </div>
    </article>
  );
}
