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
        <div className="min-h-screen bg-[#2a3831] flex items-center justify-center p-6">
          <div className="bg-[#34453c] border border-[#3a4a41] rounded-lg shadow-sm max-w-md w-full p-6 space-y-4">
            <h2 className="text-base font-bold text-[#dce4dd]">Workspace Recovery</h2>
            <p className="text-xs text-[#9fb0a3] leading-relaxed">
              {this.state.message || 'The 3D workspace encountered an unexpected error.'}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, message: '' })}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded cursor-pointer"
              >
                Resume Workspace
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-3 py-1.5 text-xs font-medium text-[#c2cec4] bg-[#34453c] border border-[#45584d] hover:bg-[#2f3e36] rounded cursor-pointer"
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
