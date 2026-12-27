import { inject } from '@vercel/analytics';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { unlockSounds } from './services/sound';
import './styles/index.css';

// Initialize Vercel Web Analytics
inject();

// Browsers only allow audio after the first gesture; arm the match sounds while we wait for one.
unlockSounds();

// A safety net for older mobile browsers (Safari before 15.4) that predate Array.prototype.at.
if (!Array.prototype.at) {
  // eslint-disable-next-line no-extend-native
  Array.prototype.at = function at(index: number) {
    const start = index < 0 ? this.length + index : index;
    return this[start];
  };
}

// The app shell and the scorecard of the open match work offline from here on.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* the app works fine without it */
    });
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
