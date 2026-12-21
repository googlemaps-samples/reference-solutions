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

  private handleRetry = (): void => {
    this.setState({ error: null });
  };

  override render(): ReactNode {
    if (this.state.error) {
      return (
        <div className="map-fallback-card" role="alert">
          <AlertTriangle size={28} className="fallback-icon-warn" />
          <h3>Unable to load Google Maps Platform</h3>
          <p className="fallback-message">{this.state.error.message}</p>
          <p className="fallback-hint">
            Verify <code>VITE_GOOGLE_MAPS_API_KEY</code> in <code>.env.local</code> and
            ensure Maps JavaScript API, Places API (New), and Routes API are enabled.
          </p>
          <button
            type="button"
            className="btn-primary"
            onClick={this.handleRetry}
          >
            <RotateCcw size={15} />
            Retry Maps Load
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
