import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BrushStroke, TeamBadge } from '../../components/Brand';
import type { HomeFeed, Match, MatchSummary } from '../../services/types';
import heroBatter from '../../assets/hero-batter.png';

interface Props {
  feed: HomeFeed | undefined;
  featured: MatchSummary | undefined;
  detail: Match | undefined;
}

/** The broadcast hero of the mockups: the live score on the left, the batter and the script line on the right. */
export function HeroBroadcast({ feed, featured, detail }: Props) {
  const score = detail?.currentScore;
  const live = featured?.status === 'LIVE' || featured?.status === 'INNINGS_BREAK';
  const batting = detail?.teams.find((team) => team.id === score?.battingTeamId);
  const bowling = detail?.teams.find((team) => team.id === score?.bowlingTeamId);
  const ctaHref = feed?.hero.primaryCta.href ?? (featured ? `/matches/${featured.id}` : '/matches');
  const ctaLabel = feed?.hero.primaryCta.label ?? 'Open Match Centre';

  return (
    <section aria-label="Match of the moment" className="live-hero grid gap-6 p-5 md:grid-cols-[1.15fr_0.85fr] md:p-7">
      <div className="min-w-0">
        {featured && live && score && batting && bowling ? (
          <>
            <p className="flex flex-wrap items-center gap-3 text-[14px] font-bold text-sky">
              <span className="live-badge">LIVE</span>
              <span className="truncate text-soft">
                {detail?.title ?? featured.title} • {detail?.format ?? featured.format} • Match {detail?.cycle ?? featured.cycle ?? 1}
              </span>
            </p>
            <div className="mt-5 flex items-center gap-4 sm:gap-6">
              <div className="grid justify-items-center gap-1.5">
                <TeamBadge code={batting.shortName} large />
                <span className="text-[13px] font-extrabold tracking-wide">{batting.name.toUpperCase()}</span>
              </div>
              <div className="text-center">
                <p className="hero-score tabular-nums">
                  {score.runs}/{score.wickets}
                </p>
                <p className="mt-1 text-[15px] font-bold text-soft tabular-nums">({score.overs} Overs)</p>
              </div>
              <div className="grid justify-items-center gap-1.5">
                <TeamBadge code={bowling.shortName} large />
                <span className="text-[13px] font-extrabold tracking-wide">{bowling.name.toUpperCase()}</span>
              </div>
            </div>
            {score.status === 'LIVE' && score.runsNeeded !== null && (
              <p className="mt-4">
                <span className="chase-line">
                  <span>{batting.name} need</span> <strong>{score.runsNeeded} runs</strong>{' '}
                  <span>from {score.ballsRemaining} balls</span>
                </span>
              </p>
            )}
            {score.status !== 'LIVE' && <p className="mt-4 font-bold text-soft">{score.summary}</p>}
            {score.currentOver && score.currentOver.deliveries.length > 0 && (
              <div className="mt-4 flex items-center gap-3">
                <span className="text-[13px] font-bold text-soft">This over</span>
                <p className="flex flex-wrap items-center gap-1.5" aria-label="Balls of the current over">
                  {score.currentOver.deliveries.map((label, index) => (
                    <span key={`${index}-${label}`} className="ball-dot" data-tone={toneOf(label)}>
                      {label}
                    </span>
                  ))}
                </p>
              </div>
            )}
          </>
        ) : (
          <>
            <p className="flex flex-wrap items-center gap-3 text-[14px] font-bold text-sky">
              <span className="live-badge">LIVE</span>
              <span className="text-soft">Live cricket, ball by ball</span>
            </p>
            <p className="mt-5 text-2xl font-extrabold text-ink">{feed?.hero.sub ?? 'Every ball. Every fan. One place.'}</p>
            <p className="mt-2 max-w-xl text-soft">
              {feed?.hero.body ?? 'Ball-by-ball scores, predictions, fan chat and AI answers — as it happens.'}
            </p>
          </>
        )}
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <Link to={ctaHref} className="cta-orange">
            {ctaLabel}
            <ArrowRight size={18} aria-hidden />
          </Link>
          {featured && (
            <Link to={`/matches/${featured.id}/fans`} className="text-[15px] font-bold text-sky transition-colors hover:text-ink">
              Join the Crowd
            </Link>
          )}
        </div>
        <div className="mt-6 flex items-center gap-1.5" aria-hidden>
          <span className="h-1.5 w-6 rounded-full bg-live shadow-[0_0_10px_color-mix(in_srgb,var(--color-live)_80%,transparent)]" />
          <span className="size-1.5 rounded-full bg-control/70" />
          <span className="size-1.5 rounded-full bg-control/70" />
        </div>
      </div>

      <div className="relative min-h-56 overflow-hidden rounded-plate border border-line/60 max-md:order-first md:min-h-0">
        <img src={heroBatter} alt="" className="absolute inset-0 size-full object-cover object-top" />
        <div
          aria-hidden
          className="absolute inset-0 bg-[linear-gradient(200deg,transparent_30%,color-mix(in_srgb,var(--color-ground)_72%,transparent)_92%)]"
        />
        <h1 className="absolute inset-x-0 bottom-4 grid justify-items-center px-4 text-center">
          <span className="sr-only">Krikbuzz Live — Cricket Lives Here!</span>
          <span aria-hidden className="script-word text-[clamp(1.9rem,3.4vw,2.9rem)]">
            Cricket Lives Here!
            <BrushStroke className="mx-auto" />
          </span>
        </h1>
      </div>
    </section>
  );
}

function toneOf(label: string): string {
  if (label.startsWith('W')) return 'wicket';
  if (label === '6') return 'six';
  if (label === '4') return 'four';
  return 'plain';
}
