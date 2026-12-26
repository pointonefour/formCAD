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
          <div className="pdf-panel border border-[#c4b8a1] dark:border-[#2d3138] rounded-[6px] max-w-md w-full p-6 space-y-4">
            <h2 className="text-base font-bold text-[#252019] dark:text-white">Workspace Recovery</h2>
            <p className="text-xs text-[#4d453a] dark:text-[#ece9e2] leading-relaxed">
              {this.state.message || 'The 3D workspace encountered an unexpected error.'}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, message: '' })}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-[#5d4d38] hover:bg-[#493c2b] dark:bg-[#b5894f] dark:hover:bg-[#cfa268] dark:text-[#111214] rounded cursor-pointer"
              >
                Resume Workspace
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-3 py-1.5 text-xs font-medium text-[#4d453a] dark:text-[#ece9e2] bg-[#efe9dc] dark:bg-[#23272e] border border-[#c4b8a1]/40 dark:border-[#383d46] hover:bg-[#dcd2be] dark:hover:bg-[#2c313a] rounded cursor-pointer"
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
