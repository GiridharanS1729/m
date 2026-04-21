import { useNavigate } from "react-router-dom";
import { KeyRound, LogOut, ServerCog, ShieldCheck } from "lucide-react";
import PageHeader from "../components/PageHeader";
import { useAuthStore } from "../stores/authStore";

export default function Settings() {
  const navigate = useNavigate();
  const { user, logout, token } = useAuthStore();

  function handleLogout() {
    logout();
    navigate("/login", { replace: true });
  }

  return (
    <>
      <PageHeader eyebrow="Settings" title="Admin settings" description="Review API configuration, current JWT session, and administrative access controls." />
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="glass rounded-lg p-5">
          <ServerCog className="h-8 w-8 text-teal-200" />
          <h2 className="mt-4 text-xl font-semibold text-white">API settings</h2>
          <div className="mt-4 space-y-3 text-sm">
            <div className="rounded-lg bg-white/[0.04] p-3"><p className="text-slate-500">Backend URL</p><p className="break-all text-white">{import.meta.env.VITE_API_URL}</p></div>
            <div className="rounded-lg bg-white/[0.04] p-3"><p className="text-slate-500">Storage</p><p className="text-white">Cloudflare KV + D1 metadata</p></div>
          </div>
        </section>
        <section className="glass rounded-lg p-5">
          <ShieldCheck className="h-8 w-8 text-sky-200" />
          <h2 className="mt-4 text-xl font-semibold text-white">Session</h2>
          <div className="mt-4 space-y-3 text-sm">
            <div className="rounded-lg bg-white/[0.04] p-3"><p className="text-slate-500">Admin user</p><p className="text-white">{user?.username || "Admin"}</p></div>
            <div className="rounded-lg bg-white/[0.04] p-3"><p className="text-slate-500">JWT</p><p className="break-all font-mono text-xs text-slate-300">{token?.slice(0, 42)}...</p></div>
          </div>
          <button onClick={handleLogout} className="btn btn-danger mt-5"><LogOut className="h-4 w-4" />Logout and clear session</button>
        </section>
        <section className="glass rounded-lg p-5 lg:col-span-2">
          <KeyRound className="h-8 w-8 text-amber-200" />
          <h2 className="mt-4 text-xl font-semibold text-white">Security policy</h2>
          <p className="mt-2 text-sm leading-6 text-slate-400">Uploads reject dangerous extensions, path traversal, hidden secrets, oversized files, and archives without index.html. Protected dashboard routes require a JWT stored in localStorage.</p>
        </section>
      </div>
    </>
  );
}
