import { Mic, MicOff } from 'lucide-react';
import { useRef, useState } from 'react';

/** Ask the Match with your voice: the browser listens and the question is asked straight away. */

type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: (event: { results: ArrayLike<{ 0: { transcript: string } }> }) => void;
  onend: () => void;
  onerror: () => void;
  start(): void;
  stop(): void;
};

function recognitionCtor(): (new () => Recognition) | null {
  const w = window as unknown as Record<string, unknown>;
  return (w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null) as (new () => Recognition) | null;
}

export function voiceAvailable(): boolean {
  return recognitionCtor() !== null;
}

export function speakAloud(text: string): void {
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
    const said = new SpeechSynthesisUtterance(text);
    said.rate = 1.05;
    window.speechSynthesis.speak(said);
  }
}

export function speakAvailable(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

/** The microphone button. Hidden where the browser cannot listen. */
export function VoiceAsk({ onTranscript, busy }: { onTranscript(text: string): void; busy: boolean }) {
  const [listening, setListening] = useState(false);
  const heard = useRef('');
  const Recognition = recognitionCtor();

  if (!Recognition) {
    return null;
  }

  function stop() {
    setListening(false);
  }

  function listen() {
    if (busy) {
      return;
    }
    if (listening) {
      stop();
      return;
    }
    const Ctor = recognitionCtor();
    if (!Ctor) {
      return;
    }
    const recognition = new Ctor();
    recognition.lang = navigator.language || 'en';
    recognition.interimResults = true;
    recognition.continuous = false;
    heard.current = '';
    recognition.onresult = (event) => {
      let said = '';
      for (let index = 0; index < event.results.length; index += 1) {
        said += event.results[index]?.[0]?.transcript ?? '';
      }
      heard.current = said;
    };
    recognition.onend = () => {
      setListening(false);
      const question = heard.current.trim();
      if (question) {
        onTranscript(question);
      }
    };
    recognition.onerror = () => setListening(false);
    setListening(true);
    recognition.start();
  }

  return (
    <button
      type="button"
      onClick={listen}
      aria-pressed={listening}
      aria-label={listening ? 'Stop listening' : 'Ask with your voice'}
      title={listening ? 'Listening… click to stop' : 'Ask with your voice'}
      className={`grid h-11 w-11 shrink-0 place-items-center rounded-board border transition-colors ${
        listening
          ? 'animate-beat border-live bg-live/20 text-live'
          : 'border-control text-soft hover:border-ink hover:text-ink'
      }`}
    >
      {listening ? <Mic size={20} aria-hidden /> : <MicOff size={20} aria-hidden />}
    </button>
  );
}
