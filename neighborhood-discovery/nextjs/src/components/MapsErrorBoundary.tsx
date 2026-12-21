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
        <div
          role="alert"
          className="flex h-full w-full items-center justify-center bg-slate-50 p-6"
        >
          <div className="max-w-md rounded-xl border border-rose-200 bg-white p-6 shadow-sm">
            <div className="flex items-start gap-3">
              <div className="rounded-lg bg-rose-50 p-2 text-rose-600">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="flex-1">
                <h2 className="text-sm font-semibold text-slate-900">
                  Google Maps failed to load
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {this.state.error.message ||
                    'Verify that NEXT_PUBLIC_GOOGLE_MAPS_API_KEY is configured in .env.local and that Maps JavaScript API, Places API (New), and Geocoding API are enabled.'}
                </p>
                <button
                  type="button"
                  onClick={this.handleRetry}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-slate-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Retry loading map
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
