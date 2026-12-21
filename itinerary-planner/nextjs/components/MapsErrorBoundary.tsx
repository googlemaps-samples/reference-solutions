'use client';

import { Component, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
  title?: string;
}

interface ErrorBoundaryState {
  error: Error | null;
}

export class MapsErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  private handleRetry = () => {
    this.setState({ error: null });
  };

  override render() {
    if (this.state.error) {
      return (
        <div className="maps-error-card" role="alert">
          <div className="maps-error-header">
            <AlertTriangle size={20} />
            <h3>{this.props.title || 'Google Maps failed to initialize'}</h3>
          </div>
          <p className="maps-error-message">{this.state.error.message}</p>
          <p className="maps-error-hint">
            Verify <code>NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> is set in <code>.env.local</code>{' '}
            and that Maps JavaScript API, Places API (New), Routes API, and Time Zone API are
            enabled.
          </p>
          <button type="button" className="btn-secondary" onClick={this.handleRetry}>
            <RotateCcw size={14} />
            Retry loading map
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
