'use client';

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
        <div className="map-fallback-state" role="alert">
          <div className="map-fallback-card">
            <AlertTriangle className="icon-warn" size={28} />
            <h2>3D Map Initialization Error</h2>
            <p className="muted-copy">{this.state.error.message}</p>
            <p className="muted-copy small">
              Verify <code>NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> in{' '}
              <code>.env.local</code> and ensure Maps JavaScript API &amp; Map
              Tiles API (3D Tiles) are enabled.
            </p>
            <button
              type="button"
              className="primary-btn"
              onClick={this.handleRetry}
            >
              <RotateCcw size={15} />
              Retry Loading 3D Map
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
