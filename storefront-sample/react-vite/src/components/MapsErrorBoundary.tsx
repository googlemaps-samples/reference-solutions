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
        <div className="error-fallback" role="alert">
          <div className="error-fallback-card">
            <AlertTriangle size={24} className="error-icon" />
            <h2>Unable to load Google Maps Platform</h2>
            <p className="error-detail">{this.state.error.message}</p>
            <p className="error-hint">
              Verify that <code>VITE_GOOGLE_MAPS_API_KEY</code> is valid in{' '}
              <code>.env.local</code> and that Maps JavaScript API, Places API (New),
              and Routes API are enabled.
            </p>
            <button
              type="button"
              className="btn-primary"
              onClick={this.handleRetry}
            >
              <RotateCcw size={15} />
              <span>Retry loading</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
