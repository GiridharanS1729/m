import { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Activity, Database, Globe2, HardDrive, Rocket } from "lucide-react";
import PageHeader from "../components/PageHeader";
import StatCard from "../components/StatCard";
import EmptyState from "../components/EmptyState";
import { useSitesStore } from "../stores/sitesStore";
import { useToastStore } from "../stores/toastStore";
import { formatBytes, formatDate } from "../utils/format";

export default function Dashboard() {
  const navigate = useNavigate();
  const { sites, stats, loading, fetchSites } = useSitesStore();
  const push = useToastStore((state) => state.push);

  useEffect(() => {
    fetchSites().catch((error) => {
      if (error.response?.status === 401) {
        navigate("/login", { replace: true });
        return;
      }
      push({ type: "error", title: "Unable to load dashboard", message: error.response?.data?.message || "Please try again." });
    });
  }, [fetchSites, navigate, push]);

  const recent = [...sites].sort((a, b) => new Date(b.updated_at || 0) - new Date(a.updated_at || 0)).slice(0, 6);

  return (
    <>
      <PageHeader
        eyebrow="Overview"
        title="Deployments at a glance"
        description="Monitor static websites, storage footprint, deployment versions, and recent activity from one command center."
        actions={
          <Link to="/sites/new" className="btn btn-primary">
            <Rocket className="h-4 w-4" />
            Deploy site
          </Link>
        }
      />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Globe2} label="Hosted sites" value={loading ? "..." : stats?.totalSites ?? sites.length} caption="Active static projects" />
        <StatCard icon={HardDrive} label="Storage usage" value={formatBytes(stats?.storageBytes || 0)} caption="Files stored in KV" />
        <StatCard icon={Database} label="Files indexed" value={stats?.totalFiles || 0} caption="Tracked in D1" />
        <StatCard icon={Activity} label="Deployments" value={stats?.totalDeployments || 0} caption="Versioned releases" />
      </div>
      {loading ? (
        <div className="mt-6 grid gap-4 xl:grid-cols-[1.25fr_0.75fr]">
          <div className="skeleton h-72 rounded-lg" />
          <div className="skeleton h-72 rounded-lg" />
        </div>
      ) : null}
      {!loading ? <div className="mt-6 grid gap-6 xl:grid-cols-[1.25fr_0.75fr]">
        <section className="glass rounded-lg p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-semibold text-white">Recent deployments</h2>
            <Link to="/sites" className="text-sm text-teal-300 hover:text-teal-200">View all</Link>
          </div>
          {recent.length ? (
            <div className="space-y-3">
              {recent.map((site) => (
                <Link key={site.slug} to={`/sites/${site.slug}`} className="flex items-center justify-between gap-4 rounded-lg border border-white/10 bg-white/[0.03] p-4 transition hover:bg-white/[0.06]">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-white">{site.name}</p>
                    <p className="truncate text-sm text-slate-400">{site.public_url}</p>
                  </div>
                  <div className="text-right text-sm">
                    <p className="text-emerald-300">{site.status || "active"}</p>
                    <p className="text-slate-500">{formatDate(site.updated_at)}</p>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState title="No deployments yet" message="Upload a ZIP containing an index.html file to publish your first static site." action={<Link to="/sites/new" className="btn btn-primary">Create site</Link>} />
          )}
        </section>
        <section className="glass rounded-lg p-5">
          <h2 className="text-xl font-semibold text-white">Activity</h2>
          <div className="mt-4 space-y-4">
            {recent.map((site) => (
              <div key={site.slug} className="border-l border-teal-300/30 pl-4">
                <p className="text-sm font-medium text-white">{site.name} deployed</p>
                <p className="text-xs text-slate-500">{formatDate(site.updated_at)}</p>
              </div>
            ))}
            {!recent.length ? <p className="text-sm text-slate-400">Deployment events will appear here.</p> : null}
          </div>
        </section>
      </div> : null}
    </>
  );
}
