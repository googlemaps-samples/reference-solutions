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
            <p className="error-boundary-msg">{this.state.error.message}</p>
            <p className="error-boundary-hint">
              Verify that <code>VITE_GOOGLE_MAPS_API_KEY</code> is configured in{' '}
              <code>.env.local</code> with Maps JavaScript API, Places API
              (New), Routes API, and Elevation API enabled.
            </p>
            <button
              type="button"
              className="primary-btn"
              onClick={this.handleRetry}
            >
              <RotateCcw size={16} />
              Retry Loading Maps
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
