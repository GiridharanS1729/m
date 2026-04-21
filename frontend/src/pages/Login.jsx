import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { LockKeyhole, Server, ShieldCheck } from "lucide-react";
import { useAuthStore } from "../stores/authStore";

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, initialized, validating, login, loading, error } = useAuthStore();
  const [form, setForm] = useState({ username: "", password: "" });
  const [touched, setTouched] = useState(false);

  const redirectTo = location.state?.from?.pathname || "/dashboard";

  if (!initialized || validating) {
    return (
      <main className="grid min-h-screen place-items-center px-4 text-slate-100">
        <div className="glass rounded-lg p-6 text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-slate-700 border-t-teal-300" />
          <p className="mt-4 text-sm text-slate-400">Checking session...</p>
        </div>
      </main>
    );
  }

  if (isAuthenticated) return <Navigate to={redirectTo} replace />;

  const invalid = touched && (!form.username.trim() || !form.password);

  async function handleSubmit(event) {
    event.preventDefault();
    setTouched(true);
    if (!form.username.trim() || !form.password) return;
    const ok = await login(form.username.trim(), form.password);
    if (ok) navigate(redirectTo, { replace: true });
  }

  return (
    <main className="grid min-h-screen place-items-center px-4 py-10 text-slate-100">
      <motion.section
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        className="grid w-full max-w-5xl overflow-hidden rounded-lg border border-white/10 bg-slate-950/70 shadow-2xl shadow-black/30 backdrop-blur-xl lg:grid-cols-[1.05fr_0.95fr]"
      >
        <div className="hidden min-h-[35rem] flex-col justify-between bg-[linear-gradient(135deg,rgba(20,184,166,0.22),rgba(14,165,233,0.12)),radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.16),transparent_22rem)] p-10 lg:flex">
          <div className="flex items-center gap-3">
            <div className="grid h-12 w-12 place-items-center rounded-lg bg-teal-300 text-slate-950">
              <Server className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xl font-bold text-white">Static Harbor</p>
              <p className="text-sm text-slate-300">Mini Vercel for static builds</p>
            </div>
          </div>
          <div>
            <h1 className="max-w-md text-4xl font-bold tracking-normal text-white">Ship polished static sites from one focused console.</h1>
            <div className="mt-8 grid gap-3">
              {["KV-backed file delivery", "D1 deployment metadata", "Live Monaco editing"].map((item) => (
                <div key={item} className="flex items-center gap-3 text-sm text-slate-200">
                  <ShieldCheck className="h-5 w-5 text-teal-200" />
                  {item}
                </div>
              ))}
            </div>
          </div>
        </div>
        <form onSubmit={handleSubmit} className="p-6 sm:p-10">
          <div className="mx-auto max-w-md">
            <div className="grid h-12 w-12 place-items-center rounded-lg bg-white/10 text-teal-200">
              <LockKeyhole className="h-6 w-6" />
            </div>
            <h2 className="mt-6 text-3xl font-bold text-white">Admin login</h2>
            <p className="mt-2 text-sm leading-6 text-slate-400">Use the Worker admin credentials to manage deployments and files.</p>
            <div className="mt-8 space-y-4">
              <label className="block text-left">
                <span className="mb-2 block text-sm text-slate-300">Username</span>
                <input
                  className="input"
                  value={form.username}
                  onChange={(event) => setForm({ ...form, username: event.target.value })}
                  autoComplete="username"
                  placeholder="admin"
                />
              </label>
              <label className="block text-left">
                <span className="mb-2 block text-sm text-slate-300">Password</span>
                <input
                  className="input"
                  type="password"
                  value={form.password}
                  onChange={(event) => setForm({ ...form, password: event.target.value })}
                  autoComplete="current-password"
                  placeholder="••••••••"
                />
              </label>
              {invalid ? <p className="text-sm text-rose-300">Username and password are required.</p> : null}
              {error ? <p className="text-sm text-rose-300">{error}</p> : null}
              <button className="btn btn-primary w-full" disabled={loading}>
                {loading ? "Signing in..." : "Sign in"}
              </button>
            </div>
          </div>
        </form>
      </motion.section>
    </main>
  );
}
