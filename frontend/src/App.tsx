import { SpeedInsights } from '@vercel/speed-insights/react';
import { Analytics } from '@vercel/analytics/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LivePulse } from './components/LivePulse';
import { ReminderWatcher } from './components/ReminderWatcher';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { HomePage } from './pages/HomePage';
import { MatchesPage } from './pages/MatchesPage';
import { MatchPage } from './pages/MatchPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { RecordPage } from './pages/RecordPage';
import { ApiError } from './services/api';

const queries = new QueryClient({
  defaultOptions: {
    queries: {
      // The socket keeps these up to date, so there is no need to ask again on every tab change.
      staleTime: Infinity,
      gcTime: Infinity,
      // Asking again does not help when the server has understood the request and said no.
      retry: (failures, error) => failures < 3 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
    },
  },
});

export function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queries}>
        <ToastProvider>
          <ReminderWatcher />
          <LivePulse />
          <AuthProvider>
            <BrowserRouter>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/matches" element={<MatchesPage />} />
                <Route path="/matches/records/:recordId" element={<RecordPage />} />
                <Route path="/matches/:matchId/:tab?" element={<MatchPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </BrowserRouter>
          </AuthProvider>
          <SpeedInsights />
          <Analytics />
        </ToastProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
