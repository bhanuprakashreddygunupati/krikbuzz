import { ArrowRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useMatch } from '../../context/MatchContext';
import trophyArt from '../../assets/trophy.png';
import predictArt from '../../assets/predict-art.png';

/** The purple "Predict & Win" banner at the top of the predictions tab, as on the mockup. */
export function PredictWinHero() {
  return (
    <section aria-label="Predict and win" className="tile tile-purple relative overflow-hidden p-5">
      <div className="relative z-10 max-w-[70%]">
        <p className="script-word script-white text-[1.9rem]">Predict &amp; Win</p>
        <p className="mt-1.5 text-[14.5px] font-medium text-white/85">Guess the winner and earn exciting rewards!</p>
        <a
          href="#call-the-over"
          className="cta-sun mt-4 inline-flex"
          onClick={(event) => {
            event.preventDefault();
            document.getElementById('call-the-over')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }}
        >
          Make Prediction <ArrowRight size={16} aria-hidden />
        </a>
      </div>
      <img
        src={predictArt}
        alt=""
        aria-hidden
        className="art-screen pointer-events-none absolute -top-6 -right-3 h-[130%] opacity-95 max-sm:opacity-60"
      />
    </section>
  );
}

/** The trophy call-out under the leaderboard: "Be the #1 Fan!". */
export function BeNumberOne({ className = '' }: { className?: string }) {
  const { user, requireSignIn } = useAuth();
  const match = useMatch();
  return (
    <section aria-label="Join the leaderboard" className={`tile relative overflow-hidden ${className}`}>
      <div className="relative z-10 flex items-center gap-3 p-1">
        <img src={trophyArt} alt="" aria-hidden className="art-screen w-16 shrink-0" />
        <div className="min-w-0">
          <p className="script-word text-[1.45rem]">Be the #1 Fan!</p>
          {user ? (
            <p className="mt-1 text-[13px] font-medium text-soft">Every right call climbs the table. Go get them.</p>
          ) : (
            <button
              type="button"
              onClick={() => void requireSignIn('Create an account and take your place on the leaderboard.')}
              className="cta-sun mt-2 h-9 px-4 text-[13.5px]"
            >
              Join the Leaderboard <ArrowRight size={15} aria-hidden />
            </button>
          )}
        </div>
      </div>
      <span className="sr-only">Leaderboard of match {match.title}</span>
    </section>
  );
}
