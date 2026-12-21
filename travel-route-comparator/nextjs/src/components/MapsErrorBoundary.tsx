'use client';

import { Component, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  error: Error | null;
}

export class MapsErrorBoundary extends Component<
  { children: ReactNode },
  ErrorBoundaryState
> {
  override state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  private handleRetry = () => {
    this.setState({ error: null });
  };

  override render() {
    if (this.state.error) {
      return (
        <div role="alert" className="maps-error-card">
          <AlertTriangle size={22} className="text-amber" />
          <div>
            <h3>Unable to load Google Maps</h3>
            <p>{this.state.error.message}</p>
          </div>
          <button
            type="button"
            onClick={this.handleRetry}
            className="btn-secondary"
          >
            <RotateCcw size={14} />
            Retry
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
