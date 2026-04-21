import { Component } from "react";
import { AlertTriangle } from "lucide-react";

export default class ErrorBoundary extends Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="flex min-h-screen items-center justify-center p-6">
          <div className="glass max-w-lg rounded-lg p-8 text-center">
            <AlertTriangle className="mx-auto h-10 w-10 text-amber-300" />
            <h1 className="mt-4 text-2xl font-semibold text-white">Something went sideways</h1>
            <p className="mt-2 text-slate-400">Refresh the dashboard and try again.</p>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}
