'use client';

import { Component, type ReactNode } from 'react';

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
        <div role="alert" className="map-placeholder-state">
          <h3>Google Maps failed to initialize</h3>
          <p className="status-note">{this.state.error.message}</p>
          <button type="button" className="primary-btn" onClick={this.handleRetry}>
            Retry Loading Map
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
