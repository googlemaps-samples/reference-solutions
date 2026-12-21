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
            <AlertTriangle size={24} className="error-icon" />
            <h2>Google Maps Platform failed to initialize</h2>
            <p className="error-message">{this.state.error.message}</p>
            <p className="error-hint">
              Verify <code>VITE_GOOGLE_MAPS_API_KEY</code> in{' '}
              <code>.env.local</code> and ensure Maps JavaScript API, Places API
              (New), and Elevation API are enabled.
            </p>
            <button
              type="button"
              className="btn-primary"
              onClick={this.handleRetry}
            >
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
