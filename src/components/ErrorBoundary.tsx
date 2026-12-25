import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: unknown) {
    console.error('Application ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen sage-atmosphere flex items-center justify-center p-6">
          <div className="pdf-panel border border-[#c4b8a1] rounded-[6px] max-w-md w-full p-6 space-y-4">
            <h2 className="text-base font-bold text-[#252019]">Workspace Recovery</h2>
            <p className="text-xs text-[#4d453a] leading-relaxed">
              {this.state.message || 'The 3D workspace encountered an unexpected error.'}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, message: '' })}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-[#5d4d38] hover:bg-[#493c2b] rounded cursor-pointer"
              >
                Resume Workspace
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-3 py-1.5 text-xs font-medium text-[#4d453a] bg-[#efe9dc] border border-[#c4b8a1]/40 hover:bg-[#dcd2be] rounded cursor-pointer"
              >
                Reload Page
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
