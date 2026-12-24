/**
 * Match reminders for the fixtures still to come: the fan taps "Remind me", and this device gives
 * them a heads-up ten minutes before the first ball and again when the match starts — as a system
 * notification where the browser allows one, and as an in-page message while Krikbuzz is open.
 */

export interface MatchReminder {
  fixtureId: string;
  title: string;
  venue: string;
  /** Milliseconds since the epoch. */
  startsAt: number;
  /** The heads-up ten minutes before has been given. */
  warned?: boolean;
  /** The match-start call has been given. */
  called?: boolean;
}

const KEY = 'krikbuzz.reminders';
const TEN_MINUTES = 10 * 60_000;
const MATCH_WINDOW = 4 * 3_600_000;

export function listReminders(): MatchReminder[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as MatchReminder[];
  } catch {
    return [];
  }
}

function save(reminders: MatchReminder[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(reminders));
  } catch {
    /* private mode: reminders still work while the page is open */
  }
}

export function hasReminder(fixtureId: string): boolean {
  return listReminders().some((reminder) => reminder.fixtureId === fixtureId);
}

export function addReminder(reminder: MatchReminder): void {
  const rest = listReminders().filter((each) => each.fixtureId !== reminder.fixtureId);
  save([...rest, reminder]);
}

export function removeReminder(fixtureId: string): void {
  save(listReminders().filter((reminder) => reminder.fixtureId !== fixtureId));
}

/** Asks the browser for permission to notify, and says whether the fan granted it. */
export async function allowNotifications(): Promise<boolean> {
  if (typeof Notification === 'undefined') {
    return false;
  }
  if (Notification.permission === 'granted') {
    return true;
  }
  if (Notification.permission === 'denied') {
    return false;
  }
  try {
    return (await Notification.requestPermission()) === 'granted';
  } catch {
    return false;
  }
}

async function notify(title: string, body: string, tag: string): Promise<void> {
  try {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.getRegistration();
      if (registration) {
        await registration.showNotification(title, { body, tag });
        return;
      }
    }
  } catch {
    /* fall through to the plain notification */
  }
  try {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      new Notification(title, { body, tag });
    }
  } catch {
    /* without permission the in-page message still arrives */
  }
}

/**
 * Arms the timers for every stored reminder and calls `onFire` with the words to show in the page.
 * Returns the function that disarms them again. Also catches up on a match that started while the
 * fan was away, as long as it is still being played.
 */
export function scheduleReminders(onFire: (text: string) => void): () => void {
  const timers: ReturnType<typeof setTimeout>[] = [];
  const now = Date.now();

  for (const reminder of listReminders()) {
    const arm = (at: number, fire: () => void) => {
      const wait = at - Date.now();
      if (wait <= 0) {
        return;
      }
      // Browsers hold timers to signed 32-bit delays; fixtures never sit further out than this anyway.
      timers.push(setTimeout(fire, Math.min(wait, 2 ** 31 - 1)));
    };
    const update = (patch: Partial<MatchReminder>) => {
      const current = listReminders().map((each) => (each.fixtureId === reminder.fixtureId ? { ...each, ...patch } : each));
      save(current);
    };

    const warnText = `${reminder.title} starts in 10 minutes — ${reminder.venue}`;
    const startText = `${reminder.title} is starting now!`;

    if (!reminder.warned && reminder.startsAt - TEN_MINUTES > now) {
      arm(reminder.startsAt - TEN_MINUTES, () => {
        update({ warned: true });
        void notify('Match reminder', warnText, `warn:${reminder.fixtureId}`);
        onFire(warnText);
      });
    }
    if (!reminder.called && reminder.startsAt > now) {
      arm(reminder.startsAt, () => {
        update({ called: true });
        void notify('It is match time', startText, `start:${reminder.fixtureId}`);
        onFire(startText);
      });
    } else if (!reminder.called && now - reminder.startsAt < MATCH_WINDOW) {
      // The match began while the fan was away but is still on: say so once.
      update({ called: true });
      onFire(`${reminder.title} started at its scheduled time — it may still be on!`);
    }
  }
  return () => timers.forEach(clearTimeout);
}
