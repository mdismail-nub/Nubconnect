import React from 'react';
import { Button } from './ui/primitives';
import { Brand } from './Brand';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected application error occurred.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen pastel-hero flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-3xl border border-slate-100 bg-white shadow-soft p-6 space-y-4">
            <Brand wordmarkClassName="text-xl" />
            <h1 className="text-xl font-bold text-slate-900">Something went wrong</h1>
            <p className="text-sm text-slate-600 break-words">{this.state.message}</p>
            <Button onClick={() => window.location.reload()}>Reload Application</Button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
