import { Component, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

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
        <div className="map-error-fallback" role="alert">
          <div className="map-error-card">
            <AlertTriangle size={28} className="error-icon" />
            <h2>Google Maps Failed to Load</h2>
            <p>
              {this.state.error.message ||
                'Verify that VITE_GOOGLE_MAPS_API_KEY is set in .env.local and Maps JavaScript API is enabled.'}
            </p>
            <button type="button" className="btn-primary" onClick={this.handleRetry}>
              <RefreshCw size={16} />
              Retry Loading Map
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
