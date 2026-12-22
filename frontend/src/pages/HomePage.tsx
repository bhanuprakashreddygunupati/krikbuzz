import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import heroArt from '../assets/hero-art.jpg';
import { api } from '../services/api';
import type { MatchSummary } from '../services/types';

/**
 * The landing screen of the sample design: a split hero with display heading,
 * twin pill CTAs and the royal-blue artwork stage, then the match cards grid.
 */
export function HomePage() {
  const { data: home, error, refetch } = useQuery({ queryKey: ['home'], queryFn: api.home });
  const matches = home?.matches;
  return (
    <main>
      <section className="mx-auto grid max-w-[88rem] items-center gap-8 px-4 py-10 md:grid-cols-[1.05fr_1fr] md:px-6 md:py-14">
        <div>
          <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-line bg-board px-3 py-1.5 text-[13px] font-bold text-soft">
            <span className="size-2 rounded-full bg-live animate-beat" />
            Live cricket, ball by ball
          </p>
          <h1 className="display-xl text-ink">
            Krikbuzz <span className="text-live">Live</span>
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
              <div key={stat.label} className="border-t border-line pt-3">
                <dt className="text-[13px] font-medium uppercase tracking-wide text-soft">{stat.label}</dt>
                <dd className="display-lg text-ink">{stat.value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <HeroStage featured={matches?.[0]} />
      </section>

      <section className="mx-auto max-w-[88rem] px-4 pb-16 md:px-6">
        <div className="mb-5 flex items-end justify-between gap-4">
          <h2 className="display-lg">Matches</h2>
          <p className="text-soft">Scores refresh on every ball.</p>
        </div>
        {error && (
          <div className="card p-6">
            <p className="text-soft">{error.message}</p>
            <button type="button" onClick={() => void refetch()} className="cta-secondary mt-4">
              Try again
            </button>
          </div>
        )}
        {matches?.length === 0 && !error && <p className="text-soft">No match is on right now.</p>}
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {matches?.map((match) => (
            <li key={match.id}>
              <MatchCard match={match} />
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

/** The artwork stage of the sample hero, with the featured match floating on it. */
function HeroStage({ featured }: { featured?: MatchSummary }) {
  return (
    <div className="hero-stage relative aspect-[4/3] overflow-hidden rounded-board border border-line">
      <img src={heroArt} alt="" className="hero-art" />
      {featured && (
        <Link
          to={`/matches/${featured.id}`}
          className="card-hover card absolute inset-x-4 bottom-4 block bg-ground/85 p-4 backdrop-blur"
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
    <Link to={`/matches/${match.id}`} className="card card-hover block p-5">
      <span className="flex items-center justify-between gap-3 text-[13px] font-bold text-soft">
        <span>{match.title}, {match.format}</span>
        {match.status === 'LIVE' && <span className="rounded-full bg-live/15 px-2.5 py-1 text-live">Live</span>}
        {match.status === 'COMPLETED' && <span className="rounded-full bg-panel px-2.5 py-1">Match over</span>}
      </span>
      {match.teams.map((team) => (
        <span key={team.id} className="mt-2 flex items-baseline justify-between gap-3 text-xl font-bold text-ink">
          {team.name}
          <span className="tabular-nums">{team.runs === null ? 'Yet to bat' : `${team.runs}/${team.wickets} (${team.overs})`}</span>
        </span>
      ))}
      <span className="mt-2 block text-soft">{match.summary}</span>
    </Link>
  );
}
