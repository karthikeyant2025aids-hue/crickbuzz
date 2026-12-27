import React from 'react';
import { AlertTriangle, RotateCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  public state: State = { hasError: false, message: '' };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Unexpected UI error' };
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#0B1026] p-6">
          <div className="broadcast-card max-w-md w-full rounded-2xl p-8 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[#FF4D6D]/15 border border-[#FF4D6D]/35 text-[#FF4D6D]">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold text-[#F1F5FF]">Something went wrong</h1>
            <p className="mt-2 text-sm text-[#A8B5D1]">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="btn-primary-cyan mt-6 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm"
            >
              <RotateCw className="h-4 w-4" /> Reload Broadcast
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
