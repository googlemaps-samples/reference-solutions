import { Component, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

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
        <div className="error-boundary-shell" role="alert">
          <div className="error-boundary-card">
            <div className="error-boundary-icon">
              <AlertTriangle size={24} />
            </div>
            <h2>Unable to load Google Maps Platform</h2>
            <p className="error-boundary-message">
              {this.state.error.message ||
                'Check your VITE_GOOGLE_MAPS_API_KEY and enabled APIs (Maps JavaScript API, Places API New, Geocoding API).'}
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={this.handleRetry}
            >
              <RotateCcw size={15} />
              Retry loading maps
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
