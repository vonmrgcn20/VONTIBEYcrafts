import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let displayMessage = 'Something went wrong while loading this view.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed.error === 'string') {
        displayMessage = parsed.error.includes('permission')
          ? 'You do not have permission to complete that action. Please sign in and try again.'
          : parsed.error;
      }
    } catch {
      if (error.message && error.message.length < 180) {
        displayMessage = error.message;
      }
    }
    return { hasError: true, message: displayMessage };
  }

  componentDidCatch(error: Error): void {
    console.error('VONTIBEY crafts ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#f6f4f1] px-6">
          <div className="max-w-md w-full bg-white border border-[#dcd7d0] rounded-xl p-8 text-center">
            <h1 className="text-2xl font-semibold text-[#38383a] mb-3">
              Unable to load VONTIBEY crafts
            </h1>
            <p className="text-sm text-[#5e5c5a] leading-relaxed mb-6">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 text-sm font-medium text-[#f6f4f1] bg-[#8b1e24] rounded-lg hover:bg-[#6d1419] transition-colors cursor-pointer"
            >
              Reload page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
