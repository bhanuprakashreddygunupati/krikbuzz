import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Brand } from '../../components/Brand';

type InfoPage = 'about' | 'privacy' | 'terms';

const INFO: Record<InfoPage, { title: string; paragraphs: string[] }> = {
  about: {
    title: 'About Krikbuzz',
    paragraphs: [
      'Krikbuzz Live is a cricket arena built for fans who never leave the game: ball-by-ball scores, predictions that earn you a place on the leaderboard, a fan chat that never sleeps and an assistant that answers your questions about the match.',
      'The match on the site is a simulation that plays real cricket, over after over, with commentary, wickets, reviews and results. Everything you do here — predictions, chat, votes — is part of the show.',
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    paragraphs: [
      'We store what you give us when you create an account — your name, email address and mobile number — so that you can sign in, keep your points and appear on the leaderboard.',
      'Your chat messages and predictions are shown to other fans under your display name. We never sell your details, and you can sign out and ask us to delete your account at any time.',
    ],
  },
  terms: {
    title: 'Terms & Conditions',
    paragraphs: [
      'Krikbuzz Live is free entertainment. Points, ranks and rewards are part of the game and carry no monetary value.',
      'Keep the chat friendly: no abuse, no spam, no cheating. The live match is a simulation provided for fun and practice — do not use anything on this site as betting advice.',
    ],
  },
};

const icon = (paths: ReactNode) => (
  <svg viewBox="0 0 24 24" width={17} height={17} fill="currentColor" aria-hidden>
    {paths}
  </svg>
);

const SOCIALS = [
  {
    label: 'Krikbuzz on YouTube',
    href: 'https://www.youtube.com/results?search_query=cricket+highlights',
    glyph: icon(<path d="M21.6 7.2a2.8 2.8 0 0 0-2-2C17.9 4.8 12 4.8 12 4.8s-5.9 0-7.6.4a2.8 2.8 0 0 0-2 2A29 29 0 0 0 2 12a29 29 0 0 0 .4 4.8 2.8 2.8 0 0 0 2 2c1.7.4 7.6.4 7.6.4s5.9 0 7.6-.4a2.8 2.8 0 0 0 2-2A29 29 0 0 0 22 12a29 29 0 0 0-.4-4.8ZM10 15.2V8.8L15.2 12Z" />),
  },
  {
    label: 'Krikbuzz on X',
    href: 'https://twitter.com/intent/tweet?text=Cricket%20lives%20here!',
    glyph: icon(<path d="M17.7 3h3l-6.6 7.6L22 21h-6.1l-4.8-6.3L5.6 21h-3l7.1-8.1L2 3h6.3l4.3 5.7Zm-1 16.2h1.7L7.4 4.7H5.6Z" />),
  },
  {
    label: 'Krikbuzz on Instagram',
    href: 'https://www.instagram.com/',
    glyph: icon(
      <>
        <path d="M12 4.3c2.5 0 2.8 0 3.8.1 2.5.1 3.7 1.3 3.8 3.8 0 1 .1 1.3.1 3.8s0 2.8-.1 3.8c-.1 2.5-1.3 3.7-3.8 3.8-1 0-1.3.1-3.8.1s-2.8 0-3.8-.1c-2.5-.1-3.7-1.3-3.8-3.8 0-1-.1-1.3-.1-3.8s0-2.8.1-3.8c.1-2.5 1.3-3.7 3.8-3.8 1 0 1.3-.1 3.8-.1ZM12 2.5c-2.6 0-2.9 0-3.9.1-3.4.2-5.3 2-5.5 5.5-.1 1-.1 1.3-.1 3.9s0 2.9.1 3.9c.2 3.4 2 5.3 5.5 5.5 1 .1 1.3.1 3.9.1s2.9 0 3.9-.1c3.4-.2 5.3-2 5.5-5.5.1-1 .1-1.3.1-3.9s0-2.9-.1-3.9c-.2-3.4-2-5.3-5.5-5.5-1-.1-1.3-.1-3.9-.1Zm0 4.6a4.9 4.9 0 1 0 0 9.8 4.9 4.9 0 0 0 0-9.8Zm0 8a3.2 3.2 0 1 1 0-6.3 3.2 3.2 0 0 1 0 6.3Zm5.1-8.2a1.1 1.1 0 1 0 0-2.3 1.1 1.1 0 0 0 0 2.3Z" />
      </>,
    ),
  },
  {
    label: 'Krikbuzz on Discord',
    href: 'https://discord.com/',
    glyph: icon(<path d="M19.3 5.6A16 16 0 0 0 15.4 4.4l-.2.4a15 15 0 0 1 3.5 1.7 12.7 12.7 0 0 0-10.6 0A15 15 0 0 1 11.6 4.8l-.2-.4a16 16 0 0 0-3.9 1.2C5 9 4.3 12.4 4.6 15.8a16 16 0 0 0 4.9 2.5l.6-1a10 10 0 0 1-1.6-.8l.4-.3a11.4 11.4 0 0 0 9.8 0l.4.3a10 10 0 0 1-1.6.8l.6 1a16 16 0 0 0 4.9-2.5c.4-3.9-.7-7.3-2.7-10.2ZM9.7 13.9c-.8 0-1.4-.7-1.4-1.6s.6-1.6 1.4-1.6 1.4.7 1.4 1.6-.6 1.6-1.4 1.6Zm4.6 0c-.8 0-1.4-.7-1.4-1.6s.6-1.6 1.4-1.6 1.4.7 1.4 1.6-.6 1.6-1.4 1.6Z" />),
  },
];

/** The footer of the mockups: brand, real pages in small print, the socials and the sign-off. */
export function HomeFooter() {
  const [open, setOpen] = useState<InfoPage | null>(null);
  return (
    <footer className="footer-band mt-2">
      <div className="mx-auto grid max-w-[88rem] gap-6 px-4 py-9 md:px-6">
        <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
          <div>
            <Brand size="text-2xl" />
            <p className="mt-1 text-[12.5px] font-bold tracking-wide text-soft">Score • Predict • Engage</p>
          </div>
          <nav aria-label="Site" className="flex flex-wrap items-center gap-x-6 gap-y-2">
            {(Object.keys(INFO) as InfoPage[]).map((page) => (
              <button key={page} type="button" onClick={() => setOpen(page)} className="footer-link capitalize">
                {page === 'terms' ? 'Terms & Conditions' : page === 'privacy' ? 'Privacy Policy' : 'About'}
              </button>
            ))}
            <a href="mailto:hello@krikbuzz.live" className="footer-link">
              Contact Us
            </a>
          </nav>
          <div className="ml-auto flex items-center gap-2.5">
            {SOCIALS.map(({ label, href, glyph }) => (
              <a key={label} href={href} target="_blank" rel="noreferrer" aria-label={label} className="social-dot">
                {glyph}
              </a>
            ))}
          </div>
          <p className="script-word text-[1.35rem] whitespace-nowrap">
            Cricket. Forever. <span aria-hidden>❤️</span>
          </p>
        </div>
      </div>
      {open && <InfoDialog page={open} onClose={() => setOpen(null)} />}
    </footer>
  );
}

function InfoDialog({ page, onClose }: { page: InfoPage; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const info = INFO[page];
  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onClick={(event) => event.target === dialog.current && onClose()}
      className="panel m-auto w-[min(92vw,34rem)] p-0 text-ink backdrop:bg-ground/80"
    >
      <div className="p-6">
        <h2 className="display-lg">{info.title}</h2>
        {info.paragraphs.map((paragraph) => (
          <p key={paragraph.slice(0, 24)} className="mt-3 text-[15px] text-soft">
            {paragraph}
          </p>
        ))}
        <form method="dialog" className="mt-5 text-right">
          <button type="submit" className="cta-secondary h-11 px-6 text-[15px]">Close</button>
        </form>
      </div>
    </dialog>
  );
}
