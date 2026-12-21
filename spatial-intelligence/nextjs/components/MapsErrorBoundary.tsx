'use client';

import { Component, type ReactNode } from 'react';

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
        <div className="map-loading-fallback" role="alert">
          <div className="error-card">
            <h2 style={{ margin: '0 0 8px', fontSize: 16 }}>
              Unable to Load Google Maps Platform Libraries
            </h2>
            <p style={{ margin: '0 0 12px', fontSize: 13, color: '#475569' }}>
              {this.state.error.message}
            </p>
            <button type="button" className="action-btn" onClick={this.handleRetry}>
              Retry Maps Initialization
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
