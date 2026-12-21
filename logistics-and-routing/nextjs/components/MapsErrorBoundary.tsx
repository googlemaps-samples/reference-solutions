'use client';

import { Component, type ReactNode } from 'react';

interface MapsErrorBoundaryProps {
  children: ReactNode;
  compact?: boolean;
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
      if (this.props.compact) {
        return (
          <div className="autocomplete-fallback" role="alert">
            <span>Search unavailable</span>
            <button type="button" className="retry-link" onClick={this.handleRetry}>
              Retry
            </button>
          </div>
        );
      }

      return (
        <div className="map-error-state" role="alert">
          <div className="map-error-card">
            <h3>Unable to load Google Maps</h3>
            <p>{this.state.error.message}</p>
            <p className="map-error-hint">
              Verify <code>NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> in <code>.env.local</code>{' '}
              and ensure Maps JavaScript API is enabled.
            </p>
            <button type="button" className="btn-primary" onClick={this.handleRetry}>
              Retry Map Load
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
