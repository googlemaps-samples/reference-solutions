'use client';

import { Component, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

export class MapsErrorBoundary extends Component<Props, State> {
  override state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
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
          className="flex h-full w-full flex-col items-center justify-center bg-slate-950 p-6 text-center text-slate-100"
        >
          <div className="max-w-md rounded-xl border border-rose-500/40 bg-slate-900/90 p-6 shadow-xl">
            <AlertTriangle className="mx-auto mb-3 h-8 w-8 text-rose-400" />
            <h2 className="text-base font-semibold text-white">Google Maps Failed to Load</h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              {this.state.error.message || 'Check your NEXT_PUBLIC_GOOGLE_MAPS_API_KEY configuration and enabled APIs.'}
            </p>
            <button
              type="button"
              onClick={this.handleRetry}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-sky-400"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry Map Load
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
