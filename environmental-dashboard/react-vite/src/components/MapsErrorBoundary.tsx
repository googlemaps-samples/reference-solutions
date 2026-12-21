import { Component, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface MapsErrorBoundaryProps {
  children: ReactNode;
  variant?: 'map' | 'search';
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
      if (this.props.variant === 'search') {
        return (
          <div className="search-fallback" role="alert">
            <span>Places Autocomplete unavailable ({this.state.error.message})</span>
            <button type="button" className="retry-link" onClick={this.handleRetry}>
              Retry
            </button>
          </div>
        );
      }

      return (
        <div className="map-error-fallback" role="alert">
          <div className="map-error-card">
            <AlertTriangle size={28} />
            <h3>Google Maps could not be loaded</h3>
            <p>
              Verify that <code>VITE_GOOGLE_MAPS_API_KEY</code> is configured in{' '}
              <code>.env.local</code> with Maps JavaScript API and Places API (New) enabled.
            </p>
            <p className="map-error-detail">{this.state.error.message}</p>
            <button type="button" className="btn btn-primary" onClick={this.handleRetry}>
              <RotateCcw size={15} />
              Retry Map Load
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
