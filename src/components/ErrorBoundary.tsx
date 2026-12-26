import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('StudyNest ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed?.error) friendly = parsed.error;
      } catch {
        // non-JSON message
      }
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F6F7FB] dark:bg-[#0B1020] p-6">
          <div className="max-w-md w-full rounded-xl bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 p-8 text-center">
            <AlertTriangle className="w-10 h-10 text-[#FF6B6B] mx-auto mb-4" />
            <h2 className="text-xl font-bold text-[#0B1020] dark:text-white mb-2">
              Something went wrong
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mb-6 break-words">
              {friendly}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#7C5CFF] text-white text-sm font-medium hover:bg-[#6A48F5] transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Reload StudyNest
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
