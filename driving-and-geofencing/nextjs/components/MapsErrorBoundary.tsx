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
        <div
          role="alert"
          className="map-fallback-card"
        >
          <div className="map-fallback-inner">
            <h2>Google Maps Failed to Load</h2>
            <p>{this.state.error.message}</p>
            <p className="muted-hint">
              Verify <code>NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> in{' '}
              <code>.env.local</code> and ensure Maps JavaScript API, Places
              API (New), Routes API, and Geocoding API are enabled.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={this.handleRetry}
            >
              Retry Map Load
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
