import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Brand } from '../components/Brand';
import notfoundCricketer from '../assets/notfound-cricketer.png';

/** The sad cricketer of the mockups: nothing at this address, but the pavilion is one tap away. */
export function NotFoundPage() {
  return (
    <main className="grid page-min place-items-center p-6">
      <section className="live-hero grid w-[min(94vw,46rem)] justify-items-center gap-2 p-8 text-center md:p-10">
        <Brand size="text-2xl" />
        <div className="relative mt-2 grid w-full justify-items-center">
          <img src={notfoundCricketer} alt="" aria-hidden className="art-screen w-64 md:w-72" />
          <p aria-hidden className="hero-score -mt-6 text-[clamp(3.4rem,9vw,5.5rem)]">
            404
          </p>
        </div>
        <h1 className="text-xl font-extrabold md:text-2xl">Oops! Page Not Found</h1>
        <p className="max-w-md text-soft">The page you are looking for doesn’t exist or has been moved.</p>
        <Link to="/" className="cta-sun mt-3">
          Go Home <ArrowRight size={17} aria-hidden />
        </Link>
      </section>
    </main>
  );
}
