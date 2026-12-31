import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Something unexpected happened.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('Unhandled UI Error:', error, errorInfo);
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, message: '' });
  };

  public render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-[#050507] text-white flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-[#0D0B14] border border-[#261C3B] rounded-2xl p-6 text-center space-y-4 shadow-[0_24px_64px_rgba(0,0,0,0.65)]">
          <div className="w-12 h-12 rounded-full bg-rose-500/15 border border-rose-500/35 mx-auto flex items-center justify-center">
            <AlertTriangle className="w-6 h-6 text-rose-400" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-lg font-extrabold tracking-tight text-white">
              Something went wrong
            </h1>
            <p className="text-sm text-[#A49EBD] leading-relaxed">{this.state.message}</p>
          </div>
          <button
            type="button"
            onClick={this.handleReset}
            className="min-h-[44px] px-5 rounded-xl bg-[#9333EA] hover:bg-[#A855F7] text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Try again</span>
          </button>
        </div>
      </div>
    );
  }
}
