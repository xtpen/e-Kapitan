import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '../ui';

interface State {
  error: Error | null;
}

const isChunkError = (err: Error | null) =>
  Boolean(err?.message && /dynamically imported module|loading chunk|importing a module script failed/i.test(err.message));

/**
 * Catches unexpected runtime or lazy-chunk errors so the app shows a friendly recovery screen
 * instead of a blank page.
 */
export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('eKapitan UI error:', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    const chunk = isChunkError(this.state.error);
    return (
      <div className="min-h-screen bg-canvas grid place-items-center p-4">
        <div role="alert" className="w-full max-w-md rounded-card border border-line bg-surface p-6 text-center shadow-float">
          <span aria-hidden="true" className="mx-auto mb-3 w-12 h-12 rounded-full bg-warning-bg text-warning-fg grid place-items-center">
            <AlertTriangle className="w-6 h-6" />
          </span>
          <h1 className="font-display text-h2 font-bold text-ink">
            {chunk ? 'A newer version is ready' : 'Something went wrong'}
          </h1>
          <p className="mt-2 text-meta text-muted">
            {chunk
              ? 'eKapitan was updated while this page was open. Reload to get the latest version.'
              : 'This screen ran into an unexpected error. Your saved requests are safe.'}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            {!chunk && (
              <Button variant="secondary" onClick={() => this.setState({ error: null })}>
                Try again
              </Button>
            )}
            <Button variant="brand" icon={<RefreshCw className="w-4 h-4" aria-hidden="true" />} onClick={() => window.location.reload()}>
              Reload page
            </Button>
          </div>
        </div>
      </div>
    );
  }
}
