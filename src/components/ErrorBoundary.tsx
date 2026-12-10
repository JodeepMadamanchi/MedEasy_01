/**
 * @module components/ErrorBoundary
 * Fault-tolerant React error boundary catching unexpected rendering or parsing
 * exceptions and providing an accessible recovery card with a 1-click session reset.
 */
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
  sectionName?: string;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: null,
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected rendering issue occurred.',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    if (typeof console !== 'undefined' && typeof console.error === 'function') {
      console.error(
        `[MedEasy ErrorBoundary:${this.props.sectionName ?? 'Workspace'}]`,
        error,
        info.componentStack
      );
    }
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, errorMessage: null });
    this.props.onReset?.();
  };

  public render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const label = this.props.sectionName ?? 'Application Workspace';

    return (
      <div
        role="alert"
        className="mx-auto my-6 max-w-2xl rounded-xl border border-rose-200 bg-white p-6 text-slate-900 shadow-xs"
      >
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-700">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h2 className="font-display text-lg font-bold text-slate-900">
              Something interrupted {label}
            </h2>
            <p className="text-sm leading-relaxed text-slate-700">
              MedEasy caught an unexpected display issue so your session stayed safe. Click below to reset the current view and continue.
            </p>
            {this.state.errorMessage && (
              <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-700">
                {this.state.errorMessage}
              </p>
            )}
            <div className="pt-2">
              <button
                type="button"
                onClick={this.handleReset}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-blue-700 px-4 text-xs font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Reset Session &amp; Recover</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }
}
