import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import heroArt from '../assets/hero-art.jpg';
import { api } from '../services/api';
import type { MatchStatus, MatchSummary } from '../services/types';
import { TopBar } from './TopBar';

const FILTERS = ['All', 'Live', 'Upcoming', 'Finished'] as const;
type Filter = (typeof FILTERS)[number];

/**
 * The landing screen of the sample design: a split hero with display heading,
 * twin pill CTAs and the royal-blue artwork stage, then the match cards grid.
 */
export function HomePage() {
  const { data: home, error, refetch, isLoading } = useQuery({ queryKey: ['home'], queryFn: api.home });
  const [filter, setFilter] = useState<Filter>('All');
  const matches = home?.matches ?? [];
  const shown = matches.filter((match) => fits(match.status, filter));
  return (
    <div className="flex page-min flex-col">
      <TopBar />
      <main className="flex-1">
      <section className="mx-auto grid max-w-[88rem] items-center gap-8 px-4 py-10 md:grid-cols-[1.05fr_1fr] md:px-6 md:py-14">
        <div>
          <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-line/70 bg-board/70 px-3 py-1.5 text-[13px] font-bold text-soft shadow-[0_10px_28px_-16px_color-mix(in_srgb,var(--color-royal)_90%,transparent)] backdrop-blur">
            <span className="size-2 rounded-full bg-live animate-beat shadow-[0_0_10px_color-mix(in_srgb,var(--color-live)_80%,transparent)]" />
            Live cricket, ball by ball
          </p>
          <h1 className="display-xl text-ink">
            Krikbuzz <span className="glow-text text-live">Live</span>
          </h1>
          <p className="mt-5 max-w-xl text-xl text-soft">
            {home?.hero.sub ?? 'Every ball. Every fan. One place.'}
          </p>
          <p className="mt-3 max-w-xl text-ink/85">
            {home?.hero.body ?? 'Ball-by-ball scores, predictions, fan chat and AI answers — as it happens.'}
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to={home?.hero.primaryCta.href ?? '/matches/demo'} className="cta-primary">
              {home?.hero.primaryCta.label ?? 'Open Match Centre'}
            </Link>
            <Link to={home?.hero.secondaryCta.href ?? '/matches/demo/fans'} className="cta-secondary">
              {home?.hero.secondaryCta.label ?? 'Join the Crowd'}
            </Link>
          </div>
          <dl className="mt-9 grid max-w-lg grid-cols-3 gap-4">
            {(home?.stats ?? []).map((stat) => (
              <div key={stat.label} className="stat">
                <dt className="text-[13px] font-medium uppercase tracking-wide text-soft">{stat.label}</dt>
                <dd className="display-lg text-ink">{stat.value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <HeroStage featured={matches[0]} />
      </section>

      <section className="mx-auto max-w-[88rem] px-4 pb-16 md:px-6">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <h2 className="display-lg">Matches</h2>
          <div role="group" aria-label="Filter matches" className="flex flex-wrap gap-2">
            {FILTERS.map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={filter === name}
                onClick={() => setFilter(name)}
                className={`h-9 rounded-full border px-4 text-[14px] font-bold transition-colors ${
                  filter === name
                    ? 'border-live bg-live/15 text-live shadow-[0_0_20px_-4px_color-mix(in_srgb,var(--color-live)_65%,transparent)]'
                    : 'border-line bg-board/70 text-soft hover:border-control hover:text-ink'
                }`}
              >
                {name}
              </button>
            ))}
          </div>
        </div>
        {error && (
          <div className="card p-6">
            <p className="text-soft">{error.message}</p>
            <button type="button" onClick={() => void refetch()} className="cta-secondary mt-4">
              Try again
            </button>
          </div>
        )}
        {isLoading && (
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-hidden="true">
            {[0, 1, 2].map((n) => (
              <li key={n} className="card animate-pulse p-5">
                <div className="h-3 w-1/3 rounded bg-raised" />
                <div className="mt-4 h-6 w-2/3 rounded bg-raised" />
                <div className="mt-2 h-6 w-1/2 rounded bg-raised" />
                <div className="mt-4 h-3 w-5/6 rounded bg-board" />
              </li>
            ))}
          </ul>
        )}
        {!isLoading && shown.length === 0 && !error && (
          <div className="card grid place-items-center gap-2 p-10 text-center">
            <p className="text-lg font-bold">{matches.length === 0 ? 'No match is on right now' : `Nothing ${filter.toLowerCase()} right now`}</p>
            <p className="text-soft">
              {matches.length === 0
                ? 'The next game will appear here the moment it starts.'
                : 'Try another filter — the other games are still on.'}
            </p>
          </div>
        )}
        <ul className="stagger grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((match) => (
            <li key={match.id}>
              <MatchCard match={match} />
            </li>
          ))}
        </ul>
      </section>

      <footer className="footer-band">
        <div className="mx-auto flex max-w-[88rem] flex-wrap items-center gap-x-8 gap-y-3 px-4 py-8 text-soft md:px-6">
          <p className="flex items-center gap-2 font-bold text-ink">
            <span className="size-2 rounded-full bg-live shadow-[0_0_10px_color-mix(in_srgb,var(--color-live)_80%,transparent)]" />
            Krikbuzz Live
          </p>
          <p>Ball-by-ball scores, predictions, fan chat and Ask the Match.</p>
          <p className="ml-auto text-[13px]">Built for fans who never leave the game.</p>
        </div>
      </footer>
      </main>
    </div>
  );
}

function fits(status: MatchStatus, filter: Filter): boolean {
  if (filter === 'All') return true;
  if (filter === 'Live') return status === 'LIVE' || status === 'INNINGS_BREAK';
  if (filter === 'Finished') return status === 'COMPLETED';
  return false;
}

/** The artwork stage of the sample hero, with the featured match floating on it. */
function HeroStage({ featured }: { featured?: MatchSummary }) {
  const scored = featured?.teams.find((team) => team.runs !== null);
  return (
    <div className="hero-stage relative aspect-[4/3] overflow-hidden rounded-bowl border border-line shadow-[0_40px_90px_-30px_color-mix(in_srgb,var(--color-royal)_75%,transparent)]">
      <img src={heroArt} alt="" className="hero-art" />
      <div className="hero-beams" aria-hidden="true">
        <span />
        <span />
      </div>
      {scored && (
        <p className="hero-ghost" aria-hidden="true">
          {scored.runs}/{scored.wickets}
        </p>
      )}
      {featured && (
        <Link
          to={`/matches/${featured.id}`}
          className="card-hover card absolute inset-x-4 bottom-4 z-10 block bg-ground/85 p-4 backdrop-blur"
        >
          <span className="flex items-center justify-between gap-3 text-[13px] font-bold text-soft">
            <span>{featured.title}</span>
            {featured.status === 'LIVE' && (
              <span className="rounded-full bg-live/15 px-2.5 py-1 text-live">Live</span>
            )}
          </span>
          {featured.teams.map((team) => (
            <span key={team.id} className="mt-1 flex items-baseline justify-between gap-3 text-lg font-bold text-ink">
              {team.name}
              <span className="tabular-nums">{team.runs === null ? 'Yet to bat' : `${team.runs}/${team.wickets} (${team.overs})`}</span>
            </span>
          ))}
        </Link>
      )}
    </div>
  );
}

function MatchCard({ match }: { match: MatchSummary }) {
  return (
    <Link
      to={`/matches/${match.id}`}
      className={`${match.status === 'LIVE' ? 'card-live ' : ''}card card-hover group block p-5`}
    >
      <span className="flex items-center justify-between gap-3 text-[13px] font-bold text-soft">
        <span className="flex items-center gap-2">
          <span
            className={`size-2 rounded-full ${
              match.status === 'LIVE' ? 'bg-live animate-beat' : match.status === 'COMPLETED' ? 'bg-control' : 'bg-event'
            }`}
          />
          {match.title}, {match.format}
        </span>
        {match.status === 'LIVE' && <span className="rounded-full bg-live/15 px-2.5 py-1 text-live">Live</span>}
        {match.status === 'COMPLETED' && <span className="rounded-full bg-panel px-2.5 py-1">Match over</span>}
        {match.status === 'INNINGS_BREAK' && <span className="rounded-full bg-event/15 px-2.5 py-1 text-event">Innings break</span>}
      </span>
      {match.teams.map((team) => (
        <span key={team.id} className="mt-2 flex items-baseline justify-between gap-3 text-xl font-bold text-ink">
          {team.name}
          <span className="tabular-nums">{team.runs === null ? 'Yet to bat' : `${team.runs}/${team.wickets} (${team.overs})`}</span>
        </span>
      ))}
      <span className="mt-2 block text-soft">{match.summary}</span>
      <span className="mt-3 flex items-center gap-2 text-[13px] font-bold text-soft transition-colors group-hover:text-live">
        Match centre
        <span aria-hidden="true">→</span>
        <span className="ml-auto">{match.venue}</span>
      </span>
    </Link>
  );
}
