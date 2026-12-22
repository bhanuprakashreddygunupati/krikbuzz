import { Component, type ReactNode } from 'react';
import { Button } from './Button';

/** Shows a way out instead of a blank page when a component fails. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    if (!this.state.failed) {
      return this.props.children;
    }
    return (
      <main className="grid min-h-dvh place-content-center justify-items-start gap-4 p-6">
        <h1 className="text-2xl font-bold font-stretch-semi-expanded">This page stopped working</h1>
        <p className="max-w-prose text-soft">The match goes on. Reload to get back to it.</p>
        <Button onClick={() => window.location.reload()}>Reload</Button>
      </main>
    );
  }
}
