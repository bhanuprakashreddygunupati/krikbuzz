import { useEffect } from 'react';
import { useToast } from '../context/ToastContext';
import { scheduleReminders } from '../services/reminders';

/** Keeps the fan's match reminders armed for as long as Krikbuzz is open. Renders nothing. */
export function ReminderWatcher() {
  const toast = useToast();
  useEffect(() => scheduleReminders((text) => toast(text)), [toast]);
  return null;
}
