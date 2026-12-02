import { Component } from 'react';
import { Button } from '@/components/ui';

/** Catches render errors so one broken view never blanks the whole app. */
export class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('UI error', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="grid min-h-[60vh] place-items-center px-6 text-center">
        <div>
          <p className="eyebrow">Unexpected error</p>
          <h1 className="mt-2 text-2xl font-semibold">This page hit a snag.</h1>
          <p className="mt-2 text-sm text-muted">Your work on the server is safe. Reload to try again.</p>
          <Button variant="dark" className="mt-6" onClick={() => window.location.reload()}>
            Reload page
          </Button>
        </div>
      </div>
    );
  }
}
