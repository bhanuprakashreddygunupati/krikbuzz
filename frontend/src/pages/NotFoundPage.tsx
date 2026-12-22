import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <main className="grid min-h-dvh place-content-center justify-items-start gap-4 p-6">
      <h1 className="text-2xl font-bold font-stretch-semi-expanded">There is nothing at this address</h1>
      <Link to="/" className="font-bold underline underline-offset-4">Go to the match</Link>
    </main>
  );
}
