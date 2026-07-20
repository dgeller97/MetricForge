import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}
interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  override state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    if (import.meta.env.DEV) console.error('MetricForge render error', error, info);
  }

  override render(): ReactNode {
    if (!this.state.error) return this.props.children;
    return (
      <main className="grid min-h-screen place-items-center bg-slate-100 p-8">
        <section
          className="max-w-lg rounded-2xl border border-red-200 bg-white p-8 shadow-panel"
          role="alert"
        >
          <p className="text-sm font-semibold uppercase tracking-widest text-red-600">
            Unexpected error
          </p>
          <h1 className="mt-2 text-2xl font-semibold text-ink">
            MetricForge could not render this view.
          </h1>
          <p className="mt-3 text-slate-600">{this.state.error.message}</p>
          <button className="btn-primary mt-6" onClick={() => window.location.reload()}>
            Reload workspace
          </button>
        </section>
      </main>
    );
  }
}
