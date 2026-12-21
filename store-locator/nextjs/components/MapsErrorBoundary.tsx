'use client';

import { Component, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

export class MapsErrorBoundary extends Component<
  ErrorBoundaryProps,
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
        <div className="map-error-panel" role="alert">
          <h2>Google Maps failed to initialize</h2>
          <p>{this.state.error.message}</p>
          <p>
            Verify that <code>NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> is set in{' '}
            <code>.env.local</code> with Maps JavaScript API, Places API (New),
            Routes API, and Geocoding API enabled.
          </p>
          <button
            type="button"
            className="map-retry-btn"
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
