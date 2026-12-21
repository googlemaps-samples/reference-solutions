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
        <div className="map-status-banner" role="alert">
          <div className="status-box">
            <h2>Unable to Load Google Maps 3D</h2>
            <p>{this.state.error.message}</p>
            <p>
              Ensure <code>VITE_GOOGLE_MAPS_API_KEY</code> is set in <code>.env.local</code> with
              Maps JavaScript API, Map Tiles API, Places API (New), and Elevation API enabled.
            </p>
            <button type="button" className="text-search-submit" onClick={this.handleRetry}>
              Retry Loading Maps
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
