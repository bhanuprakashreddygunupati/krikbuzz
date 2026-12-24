import { Volume2, VolumeX } from 'lucide-react';
import { useState } from 'react';
import { sound } from '../services/sound';

/** Mute or unmute the match sounds. The choice is remembered. */
export function SoundToggle() {
  const [on, setOn] = useState(sound.enabled);
  return (
    <button
      type="button"
      aria-pressed={on}
      title={on ? 'Match sounds are on' : 'Match sounds are off'}
      aria-label={on ? 'Turn match sounds off' : 'Turn match sounds on'}
      onClick={() => setOn(sound.toggle())}
      className={`grid size-11 shrink-0 place-items-center rounded-full border sm:size-9 transition-colors ${
        on ? 'border-live/50 bg-live/10 text-live' : 'border-line bg-board text-soft hover:border-control hover:text-ink'
      }`}
    >
      {on ? <Volume2 size={18} aria-hidden /> : <VolumeX size={18} aria-hidden />}
    </button>
  );
}
