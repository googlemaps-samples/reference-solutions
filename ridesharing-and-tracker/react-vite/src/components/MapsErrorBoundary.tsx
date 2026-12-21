import { Component, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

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

  private handleRetry = (): void => {
    this.setState({ error: null });
  };

  override render(): ReactNode {
    if (this.state.error) {
      return (
        <div className="maps-error-fallback" role="alert">
          <div className="maps-error-card">
            <AlertTriangle size={28} className="maps-error-icon" />
            <h2>Google Maps failed to initialize</h2>
            <p>{this.state.error.message}</p>
            <p className="maps-error-hint">
              Verify that <code>VITE_GOOGLE_MAPS_API_KEY</code> is set in{' '}
              <code>.env.local</code> and that Maps JavaScript API, Places API
              (New), and Routes API are enabled.
            </p>
            <button
              type="button"
              className="btn-primary"
              onClick={this.handleRetry}
            >
              <RotateCcw size={15} />
              Retry Maps Initialization
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
