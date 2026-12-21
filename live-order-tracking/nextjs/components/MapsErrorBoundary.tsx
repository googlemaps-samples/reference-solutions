'use client';

import { Component, type ReactNode } from 'react';

interface MapsErrorBoundaryProps {
  children: ReactNode;
}

interface MapsErrorBoundaryState {
  error: Error | null;
}

export class MapsErrorBoundary extends Component<
  MapsErrorBoundaryProps,
  MapsErrorBoundaryState
> {
  override state: MapsErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): MapsErrorBoundaryState {
    return { error };
  }

  private handleRetry = () => {
    this.setState({ error: null });
  };

  override render() {
    if (this.state.error) {
      return (
        <div className="error-boundary-panel" role="alert">
          <h2>Unable to load Google Maps Platform</h2>
          <p>{this.state.error.message}</p>
          <p className="muted-note">
            Verify that <code>NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> is set in{' '}
            <code>.env.local</code> and that Maps JavaScript API and Places API
            (New) are enabled.
          </p>
          <button
            type="button"
            className="btn-primary"
            onClick={this.handleRetry}
          >
            Retry Loading Map
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
