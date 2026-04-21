import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { BarChart3, Code2, Globe2, LineChart, LogOut, Plus, Settings, Server, UploadCloud } from "lucide-react";
import { useAuthStore } from "../stores/authStore";

const nav = [
  { to: "/dashboard", label: "Dashboard", icon: BarChart3 },
  { to: "/sites", label: "Sites", icon: Globe2 },
  { to: "/sites/new", label: "Deploy", icon: UploadCloud },
  { to: "/analytics", label: "Analytics", icon: LineChart },
  { to: "/settings", label: "Settings", icon: Settings },
];

export default function AppLayout() {
  const navigate = useNavigate();
  const logout = useAuthStore((state) => state.logout);
  const user = useAuthStore((state) => state.user);

  function handleLogout() {
    logout();
    navigate("/login", { replace: true });
  }

  return (
    <div className="min-h-screen text-slate-100">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 border-r border-white/10 bg-slate-950/70 p-5 backdrop-blur-xl lg:block">
        <div className="flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-lg bg-teal-400 text-slate-950 shadow-lg shadow-teal-500/20">
            <Server className="h-6 w-6" />
          </div>
          <div>
            <p className="text-lg font-bold text-white">Static Harbor</p>
            <p className="text-xs text-slate-400">Admin hosting console</p>
          </div>
        </div>
        <nav className="mt-9 space-y-2">
          {nav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/sites" || item.to === "/sites/new"}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition ${
                  isActive
                    ? "border border-teal-300/45 bg-teal-300/15 text-teal-100 shadow-lg shadow-teal-500/10"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                }`
              }
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="absolute inset-x-5 bottom-5">
          <div className="glass rounded-lg p-4">
            <div className="flex items-center gap-3">
              <div className="grid h-9 w-9 place-items-center rounded-lg bg-sky-400/15 text-sky-200">
                <Code2 className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-white">{user?.username || "Admin"}</p>
                <p className="text-xs text-slate-400">JWT session active</p>
              </div>
            </div>
            <button onClick={handleLogout} className="btn btn-muted mt-4 w-full text-sm">
              <LogOut className="h-4 w-4" />
              Logout
            </button>
          </div>
        </div>
      </aside>
      <div className="lg:pl-72">
        <header className="sticky top-0 z-20 border-b border-white/10 bg-slate-950/65 backdrop-blur-xl">
          <div className="flex min-h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="lg:hidden">
              <p className="font-bold text-white">Static Harbor</p>
              <p className="text-xs text-slate-400">Hosting console</p>
            </div>
            <div className="hidden text-sm text-slate-400 lg:block">Deploy static HTML, CSS, JS, images, fonts, and JSON.</div>
            <div className="flex items-center gap-2">
              <button onClick={() => navigate("/sites/new")} className="btn btn-primary text-sm">
                <Plus className="h-4 w-4" />
                New site
              </button>
              <button onClick={handleLogout} className="btn btn-muted lg:hidden">
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
          <nav className="flex gap-2 overflow-x-auto px-4 pb-3 lg:hidden">
            {nav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/sites" || item.to === "/sites/new"}
                className={({ isActive }) =>
                  `flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm ${
                    isActive
                      ? "border border-teal-300/45 bg-teal-300/15 text-teal-100"
                      : "bg-white/5 text-slate-300"
                  }`
                }
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </NavLink>
            ))}
          </nav>
        </header>
        <motion.main
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8"
        >
          <Outlet />
        </motion.main>
      </div>
    </div>
  );
}
