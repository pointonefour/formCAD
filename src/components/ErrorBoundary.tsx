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
          <div className="pdf-panel border border-[#478433] rounded-[6px] max-w-md w-full p-6 space-y-4">
            <h2 className="text-base font-bold text-[#162a18]">Workspace Recovery</h2>
            <p className="text-xs text-[#2d4a32] leading-relaxed">
              {this.state.message || 'The 3D workspace encountered an unexpected error.'}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, message: '' })}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-[#2b614e] hover:bg-[#225040] rounded cursor-pointer"
              >
                Resume Workspace
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-3 py-1.5 text-xs font-medium text-[#2d4a32] bg-[#e6f0e1] border border-[#478433]/40 hover:bg-[#c9dfc0] rounded cursor-pointer"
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
