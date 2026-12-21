'use client';

import { Component, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface MapsErrorBoundaryProps {
  children: ReactNode;
  title?: string;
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
        <div role="alert" className="maps-error-card">
          <div className="maps-error-icon">
            <AlertTriangle size={22} />
          </div>
          <h3>{this.props.title ?? 'Google Maps could not be loaded'}</h3>
          <p>{this.state.error.message}</p>
          <p className="maps-error-hint">
            Verify that <code>NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> is configured
            in <code>.env.local</code> with Maps JavaScript API, Places API (New),
            and Routes API enabled.
          </p>
          <button
            type="button"
            className="btn-secondary"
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
