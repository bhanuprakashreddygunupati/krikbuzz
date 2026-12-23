import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLive } from '../context/MatchContext';
import { api } from '../services/api';
import { alertsEnabled, disableAlerts, enableAlerts, notificationsAvailable, rememberAlerts, showWicketAlert } from '../services/alerts';

/**
 * The bell for wicket alerts. Turning it on subscribes this device to push, or falls back to local notifications;
 * either way a falling wicket rings even while the fan is somewhere else in the app.
 */
export function AlertsToggle() {
  const match = useLive((state) => state.match);
  const { user, requireSignIn } = useAuth();
  const [on, setOn] = useState(() => alertsEnabled());
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const matchId = match?.id ?? '';
  const seen = useRef(0);

  // New wickets ring the bell. Only live ones — the opening backlog is history.
  const balls = useLive((state) => state.balls);
  const connection = useLive((state) => state.connection);
  useEffect(() => {
    if (connection !== 'live') {
      seen.current = Math.max(seen.current, balls.at(-1)?.seq ?? 0);
      return;
    }
    const latest = balls.at(-1);
    if (!latest || latest.seq <= seen.current) {
      return;
    }
    seen.current = latest.seq;
    if (on && latest.isWicket && matchId) {
      void showWicketAlert(matchId, latest.text);
    }
  }, [balls, connection, on, matchId]);

  if (!notificationsAvailable()) {
    return null;
  }

  async function toggle() {
    if (busy) {
      return;
    }
    setBusy(true);
    setProblem(null);
    try {
      if (on) {
        await disableAlerts((endpoint) => api.pushUnsubscribe(endpoint));
        setOn(false);
      } else {
        if (user === null && !(await requireSignIn('Create an account to get wicket alerts.'))) {
          return;
        }
        await enableAlerts(matchId, (id, subscription) => api.pushSubscribe(id, subscription));
        setOn(true);
      }
    } catch (failure) {
      setProblem((failure as Error).message);
      rememberAlerts(false);
      setOn(false);
    }
    setBusy(false);
  }

  return (
    <button
      type="button"
      onClick={() => void toggle()}
      aria-pressed={on}
      title={problem ?? (on ? 'Wicket alerts are on' : 'Get a notification when a wicket falls')}
      className={`inline-flex h-9 items-center gap-2 rounded-full border px-4 text-[13px] font-bold transition-colors ${
        on
          ? 'border-live bg-live/15 text-live shadow-[0_0_18px_-4px_color-mix(in_srgb,var(--color-live)_65%,transparent)]'
          : 'border-line bg-board text-soft hover:border-control hover:text-ink'
      }`}
    >
      <span aria-hidden="true">{on ? '🔔' : '🔕'}</span>
      {on ? 'Alerts on' : 'Wicket alerts'}
    </button>
  );
}
