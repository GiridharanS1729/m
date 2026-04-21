import { Navigate, useLocation } from "react-router-dom";
import { useAuthStore } from "../stores/authStore";

export default function ProtectedRoute({ children }) {
  const location = useLocation();
  const { isAuthenticated, initialized, validating } = useAuthStore();

  if (!initialized || validating) {
    return (
      <main className="grid min-h-screen place-items-center bg-slate-950 px-4 text-slate-100">
        <div className="glass rounded-lg p-6 text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-slate-700 border-t-teal-300" />
          <p className="mt-4 text-sm text-slate-400">Validating secure session...</p>
        </div>
      </main>
    );
  }

  return isAuthenticated ? children : <Navigate to="/login" replace state={{ from: location }} />;
}
