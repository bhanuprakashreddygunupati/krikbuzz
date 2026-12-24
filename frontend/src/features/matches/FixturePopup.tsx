import { Bell, BellRing, CalendarDays, MapPin, Timer } from 'lucide-react';
import { useEffect, useState } from 'react';
import { TeamBadge } from '../../components/Brand';
import { Modal } from '../../components/Modal';
import { useToast } from '../../context/ToastContext';
import { allowNotifications, addReminder, hasReminder, removeReminder } from '../../services/reminders';
import { type Countdown, countdownTo, type Fixture, fixtureDate } from '../../services/fixtures';

/** The popup for a match still to come: when, where, the countdown, and a reminder not to miss it. */
export function FixturePopup({ fixture, onClose }: { fixture: Fixture; onClose(): void }) {
  const toast = useToast();
  const [now, setNow] = useState(() => new Date());
  const [reminded, setReminded] = useState(() => hasReminder(fixture.id));
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  const left = countdownTo(fixture.startsAt, now);
  const title = `${fixture.teams[0].name} vs ${fixture.teams[1].name}`;

  async function toggleReminder() {
    if (reminded) {
      removeReminder(fixture.id);
      setReminded(false);
      toast(`Reminder removed for ${title}.`);
      return;
    }
    setBusy(true);
    const allowed = await allowNotifications();
    addReminder({ fixtureId: fixture.id, title, venue: fixture.venue, startsAt: fixture.startsAt.getTime() });
    setReminded(true);
    setBusy(false);
    toast(
      allowed
        ? `Reminder set. We will notify you 10 minutes before ${title} starts.`
        : `Reminder set. We will call it out here while Krikbuzz is open.`,
    );
  }

  return (
    <Modal title="Coming up" onClose={onClose}>
      <div className="grid gap-4">
        <p className="flex items-center justify-center gap-3">
          <span className="grid justify-items-center gap-1.5">
            <TeamBadge code={fixture.teams[0].code} large />
            <span className="text-[13px] font-extrabold">{fixture.teams[0].name}</span>
          </span>
          <span className="px-1 text-[13px] font-bold text-soft">vs</span>
          <span className="grid justify-items-center gap-1.5">
            <TeamBadge code={fixture.teams[1].code} large />
            <span className="text-[13px] font-extrabold">{fixture.teams[1].name}</span>
          </span>
        </p>

        <dl className="grid gap-0 rounded-xl bg-board/50 px-4 py-2">
          <div className="info-row">
            <dt className="flex items-center gap-2"><CalendarDays size={15} aria-hidden className="text-sky" /> When</dt>
            <dd>{fixtureDate(fixture.startsAt)}</dd>
          </div>
          <div className="info-row">
            <dt className="flex items-center gap-2"><MapPin size={15} aria-hidden className="text-sky" /> Where</dt>
            <dd className="max-w-52">{fixture.venue}</dd>
          </div>
          <div className="info-row">
            <dt className="flex items-center gap-2"><Timer size={15} aria-hidden className="text-sky" /> Series</dt>
            <dd>{fixture.label ? `${fixture.label} • ` : ''}{fixture.series} • {fixture.format}</dd>
          </div>
        </dl>

        <CountdownClock left={left} />

        <div className="grid gap-2">
          <button type="button" onClick={() => void toggleReminder()} disabled={busy} className={reminded ? 'vote-btn w-full justify-center' : 'cta-sun w-full justify-center'}>
            {reminded ? <BellRing size={17} aria-hidden /> : <Bell size={17} aria-hidden />}
            {reminded ? 'Reminder set — tap to remove' : 'Remind me before it starts'}
          </button>
          <p className="text-center text-[12.5px] font-medium text-soft">
            {reminded
              ? 'You will get a heads-up 10 minutes before the first ball and again at the start.'
              : 'Get a notification 10 minutes before the match, and another when it begins.'}
          </p>
        </div>
      </div>
    </Modal>
  );
}

/** The big ticking clock: days, hours, minutes and seconds to the first ball. */
export function CountdownClock({ left }: { left: Countdown }) {
  const parts: [number, string][] = [
    [left.days, 'days'],
    [left.hours, 'hrs'],
    [left.minutes, 'min'],
    [left.seconds, 'sec'],
  ];
  return (
    <div>
      <p className="mb-1.5 text-center text-[12.5px] font-bold tracking-wide text-soft uppercase">Starts in</p>
      <p className="flex items-center justify-center gap-2" aria-label={`Starts in ${left.days} days, ${left.hours} hours and ${left.minutes} minutes`}>
        {parts.map(([value, label]) => (
          <span key={label} className="grid min-w-14 justify-items-center rounded-xl bg-raised/60 px-2 py-1.5">
            <span className="text-[22px] leading-7 font-extrabold tabular-nums">{String(value).padStart(2, '0')}</span>
            <span className="text-[11px] font-bold text-soft uppercase">{label}</span>
          </span>
        ))}
      </p>
    </div>
  );
}
