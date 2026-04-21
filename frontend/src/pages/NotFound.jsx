import { Link } from "react-router-dom";
import { Home, SearchX } from "lucide-react";

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center px-4 text-slate-100">
      <div className="glass max-w-lg rounded-lg p-8 text-center">
        <SearchX className="mx-auto h-12 w-12 text-teal-200" />
        <h1 className="mt-5 text-4xl font-bold text-white">404</h1>
        <p className="mt-2 text-slate-400">That route does not exist in the hosting console.</p>
        <Link to="/dashboard" className="btn btn-primary mt-6"><Home className="h-4 w-4" />Back to dashboard</Link>
      </div>
    </main>
  );
}
