import { useEffect } from "react";
import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import AppLayout from "./components/AppLayout";
import ErrorBoundary from "./components/ErrorBoundary";
import ToastHost from "./components/ToastHost";
import ProtectedRoute from "./components/ProtectedRoute";
import { useAuthStore } from "./stores/authStore";
import { useToastStore } from "./stores/toastStore";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Sites from "./pages/Sites";
import CreateSite from "./pages/CreateSite";
import SiteDetails from "./pages/SiteDetails";
import FileExplorer from "./pages/FileExplorer";
import Editor from "./pages/Editor";
import Settings from "./pages/Settings";
import Analytics from "./pages/Analytics";
import NotFound from "./pages/NotFound";

export default function App() {
  const navigate = useNavigate();
  const validateSession = useAuthStore((state) => state.validateSession);
  const logout = useAuthStore((state) => state.logout);
  const push = useToastStore((state) => state.push);

  useEffect(() => {
    validateSession();
  }, [validateSession]);

  useEffect(() => {
    function handleUnauthorized(event) {
      logout();
      push({ type: "error", title: "Session expired", message: event.detail?.message || "Please sign in again." });
      navigate("/login", { replace: true });
    }
    window.addEventListener("auth:unauthorized", handleUnauthorized);
    return () => window.removeEventListener("auth:unauthorized", handleUnauthorized);
  }, [logout, navigate, push]);

  return (
    <ErrorBoundary>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<Login />} />
        <Route
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/sites" element={<Sites />} />
          <Route path="/sites/new" element={<CreateSite />} />
          <Route path="/sites/:slug" element={<SiteDetails />} />
          <Route path="/sites/:slug/files" element={<FileExplorer />} />
          <Route path="/sites/:slug/editor" element={<Editor />} />
          <Route path="/analytics" element={<Analytics />} />
          <Route path="/settings" element={<Settings />} />
        </Route>
        <Route path="/404" element={<NotFound />} />
        <Route path="*" element={<Navigate to="/404" replace />} />
      </Routes>
      <ToastHost />
    </ErrorBoundary>
  );
}
