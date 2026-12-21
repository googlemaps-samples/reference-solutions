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
        <div className="maps-error-fallback" role="alert">
          <div className="maps-error-card">
            <h2>Unable to Load Google Maps</h2>
            <p>{this.state.error.message}</p>
            <p className="maps-error-hint">
              Verify that <code>NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> is set in{' '}
              <code>.env.local</code> and has Maps JavaScript API, Places API
              (New), Routes API, and Geocoding API enabled.
            </p>
            <button
              type="button"
              className="btn-primary"
              onClick={this.handleRetry}
            >
              Retry Loading Maps
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
