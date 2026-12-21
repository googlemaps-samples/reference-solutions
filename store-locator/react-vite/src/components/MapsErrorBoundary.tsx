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

  private handleRetry = (): void => {
    this.setState({ error: null });
  };

  override render(): ReactNode {
    if (this.state.error) {
      return (
        <div className="maps-error-state" role="alert">
          <div className="maps-error-card">
            <h2>Google Maps Failed to Load</h2>
            <p className="maps-error-message">{this.state.error.message}</p>
            <p className="maps-error-hint">
              Verify <code>VITE_GOOGLE_MAPS_API_KEY</code> in your{' '}
              <code>.env.local</code> file and ensure Maps JavaScript API, Places
              API (New), Routes API, and Geocoding API are enabled.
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
