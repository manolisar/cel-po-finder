import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ViewErrorBoundaryProps {
  viewName: string;
  children: React.ReactNode;
}

interface ViewErrorBoundaryState {
  error: Error | null;
}

export class ViewErrorBoundary extends React.Component<
  ViewErrorBoundaryProps,
  ViewErrorBoundaryState
> {
  state: ViewErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ViewErrorBoundaryState {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div
          role="alert"
          className="studio-panel flex flex-col items-start gap-3 rounded-xl p-6"
        >
          <div
            className="flex items-center gap-2 text-[15px] font-bold"
            style={{ color: 'var(--st-red-fg)' }}
          >
            <AlertTriangle className="h-5 w-5" />
            <span>Something went wrong rendering {this.props.viewName}</span>
          </div>
          <p className="text-[12.5px]" style={{ color: 'var(--ink-2)' }}>
            {this.state.error.message || 'An unexpected rendering error occurred.'}
          </p>
          <button
            type="button"
            onClick={() => this.setState({ error: null })}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12px] font-semibold"
            style={{
              background: 'var(--surface)',
              borderColor: 'var(--border-strong)',
              color: 'var(--ink)',
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Retry view
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
