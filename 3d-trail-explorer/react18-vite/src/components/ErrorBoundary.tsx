import React from 'react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallbackTitle?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected rendering error occurred.'
    };
  }

  override componentDidCatch(error: Error): void {
    console.error('3D Trail Explorer boundary caught error:', error);
  }

  override render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="map-fallback-banner" role="alert">
          <div className="map-fallback-card">
            <h3>{this.props.fallbackTitle ?? '3D Map Unavailable'}</h3>
            <p>
              {this.state.errorMessage ??
                'Photorealistic 3D Maps requires WebGL2 hardware acceleration.'}
            </p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
