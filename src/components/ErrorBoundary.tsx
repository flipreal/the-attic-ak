import { Component, type ErrorInfo, type ReactNode } from 'react';
import {
  FIREBASE_PROJECT_ID,
  FIRESTORE_DATABASE_ID,
  type FirestoreErrorInfo,
} from '../firebase';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  parsedInfo: FirestoreErrorInfo | null;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
    parsedInfo: null,
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let parsedInfo: FirestoreErrorInfo | null = null;
    try {
      const candidate = JSON.parse(error.message) as FirestoreErrorInfo;
      if (candidate && typeof candidate.error === 'string' && 'operationType' in candidate) {
        parsedInfo = candidate;
      }
    } catch {
      // Non-JSON runtime error
    }

    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
      parsedInfo,
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  handleReload = () => {
    this.setState({ hasError: false, message: '', parsedInfo: null });
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const rawError = this.state.parsedInfo?.error ?? this.state.message;
    const isQuotaError = rawError.toLowerCase().includes('quota exceeded');
    const upgradeUrl = `https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/firestore/databases/${FIRESTORE_DATABASE_ID}/data?openUpgradeDialog=true`;

    return (
      <div className="flex min-h-screen items-center justify-center bg-black p-6 text-zinc-100">
        <div className="w-full max-w-lg rounded-lg border border-zinc-800 bg-[#09090B] p-6">
          <p className="text-xs font-semibold text-red-500">
            The Attic — Rhythm &amp; Flows
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-wide text-zinc-100">
            {isQuotaError
              ? 'Firestore Daily Free Quota Reached'
              : 'Database Connection or Permission Error'}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-zinc-400">
            {isQuotaError
              ? 'Your Firestore free-tier daily quota resets at midnight Pacific. You can review limits or upgrade directly in Firebase Console.'
              : rawError}
          </p>

          {this.state.parsedInfo && (
            <div className="mt-4 rounded-md border border-zinc-800 bg-black p-3 font-mono text-[11px] text-zinc-400">
              <p>Operation: {this.state.parsedInfo.operationType}</p>
              <p>Path: {this.state.parsedInfo.path ?? 'n/a'}</p>
              <p>User: {this.state.parsedInfo.authInfo.email ?? 'Signed out'}</p>
            </div>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={this.handleReload}
              className="rounded-md bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-500 transition-colors"
            >
              Reload Workspace
            </button>
            {isQuotaError && (
              <a
                href={upgradeUrl}
                target="_blank"
                rel="noreferrer"
                className="rounded-md border border-zinc-700 bg-black px-4 py-2 text-xs font-medium text-zinc-200 hover:border-zinc-500 transition-colors"
              >
                Open Firebase Console
              </a>
            )}
          </div>
        </div>
      </div>
    );
  }
}
