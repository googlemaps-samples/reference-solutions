'use client';

import { Component, type ReactNode } from 'react';

interface MapsErrorBoundaryProps {
  children: ReactNode;
  variant?: 'inline' | 'map';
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
      if (this.props.variant === 'inline') {
        return (
          <input
            type="text"
            className="autocomplete-placeholder"
            readOnly
            value="Search unavailable — check API key"
            aria-label="Place search unavailable"
          />
        );
      }

      return (
        <div className="map-fallback" role="alert">
          <p style={{ margin: '0 0 10px', fontWeight: 700 }}>
            Unable to load Google Maps JavaScript API
          </p>
          <p style={{ margin: '0 0 14px', fontSize: '0.84rem', maxWidth: 420 }}>
            {this.state.error.message}
          </p>
          <button
            type="button"
            className="header-btn is-active"
            onClick={this.handleRetry}
          >
            Retry Map Load
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
