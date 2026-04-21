import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Download, ExternalLink, Grid2X2, List, Pencil, Plus, Search, Trash2 } from "lucide-react";
import PageHeader from "../components/PageHeader";
import ConfirmModal from "../components/ConfirmModal";
import EmptyState from "../components/EmptyState";
import { useSitesStore } from "../stores/sitesStore";
import { useToastStore } from "../stores/toastStore";
import { formatBytes, formatDate } from "../utils/format";
import api from "../api/client";

export default function Sites() {
  const navigate = useNavigate();
  const { sites, loading, fetchSites, deleteSite } = useSitesStore();
  const push = useToastStore((state) => state.push);
  const [query, setQuery] = useState("");
  const [view, setView] = useState("grid");
  const [pendingDelete, setPendingDelete] = useState(null);

  useEffect(() => {
    fetchSites().catch(() => push({ type: "error", title: "Unable to load sites" }));
  }, [fetchSites, push]);

  const filtered = useMemo(() => {
    const needle = query.toLowerCase();
    return sites.filter((site) => `${site.name} ${site.slug}`.toLowerCase().includes(needle));
  }, [sites, query]);

  async function handleDelete() {
    await deleteSite(pendingDelete.slug);
    push({ type: "success", title: "Site deleted", message: pendingDelete.name });
    setPendingDelete(null);
  }

  async function downloadSite(site) {
    const { data } = await api.get(`/api/sites/${site.slug}/download`, { responseType: "blob" });
    const url = URL.createObjectURL(data);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${site.slug}.zip`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <PageHeader
        eyebrow="Sites"
        title="Hosted websites"
        description="Search, inspect, edit, download, or remove the static websites currently published from KV."
        actions={<Link to="/sites/new" className="btn btn-primary"><Plus className="h-4 w-4" />New site</Link>}
      />
      <div className="glass mb-5 flex flex-col gap-3 rounded-lg p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input className="input pl-10" placeholder="Search by slug or name" value={query} onChange={(event) => setQuery(event.target.value)} />
        </div>
        <div className="flex rounded-lg border border-white/10 bg-slate-950/60 p-1">
          <button className={`rounded-md p-2 ${view === "grid" ? "bg-white text-slate-950" : "text-slate-400"}`} onClick={() => setView("grid")} title="Grid view"><Grid2X2 className="h-4 w-4" /></button>
          <button className={`rounded-md p-2 ${view === "list" ? "bg-white text-slate-950" : "text-slate-400"}`} onClick={() => setView("list")} title="List view"><List className="h-4 w-4" /></button>
        </div>
      </div>
      {loading ? <div className="skeleton h-64 rounded-lg" /> : null}
      {!loading && !filtered.length ? (
        <EmptyState title="No sites found" message="Create a site from a ZIP upload or adjust your search filter." action={<Link to="/sites/new" className="btn btn-primary">Deploy static ZIP</Link>} />
      ) : null}
      {!loading && filtered.length ? (
        <div className={view === "grid" ? "grid gap-4 md:grid-cols-2 xl:grid-cols-3" : "space-y-3"}>
          {filtered.map((site) => (
            <article key={site.slug} onClick={() => navigate(`/sites/${site.slug}`)} className="glass cursor-pointer rounded-lg p-5 transition hover:border-teal-300/35">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link to={`/sites/${site.slug}`} className="truncate text-lg font-semibold text-white hover:text-teal-200">{site.name}</Link>
                  <p className="mt-1 truncate text-sm text-slate-400">{site.public_url}</p>
                </div>
                <span className="rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2 py-1 text-xs text-emerald-300">{site.status || "active"}</span>
              </div>
              <div className="mt-5 grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-lg bg-white/[0.04] p-3"><p className="text-slate-500">Storage</p><p className="font-medium text-white">{formatBytes(site.storage_bytes)}</p></div>
                <div className="rounded-lg bg-white/[0.04] p-3"><p className="text-slate-500">Version</p><p className="font-medium text-white">v{site.active_version}</p></div>
              </div>
              <p className="mt-4 text-xs text-slate-500">Updated {formatDate(site.updated_at)}</p>
              <div className="mt-5 flex flex-wrap gap-2">
                <a className="btn btn-muted" href={site.public_url} target="_blank" rel="noreferrer" title="Open public site" onClick={(event) => event.stopPropagation()}><ExternalLink className="h-4 w-4" /></a>
                <Link className="btn btn-muted" to={`/sites/${site.slug}/editor`} title="Edit files" onClick={(event) => event.stopPropagation()}><Pencil className="h-4 w-4" /></Link>
                <button className="btn btn-muted" onClick={(event) => { event.stopPropagation(); downloadSite(site); }} title="Download ZIP"><Download className="h-4 w-4" /></button>
                <button className="btn btn-danger" onClick={(event) => { event.stopPropagation(); setPendingDelete(site); }} title="Delete site"><Trash2 className="h-4 w-4" /></button>
              </div>
            </article>
          ))}
        </div>
      ) : null}
      <ConfirmModal open={Boolean(pendingDelete)} title="Delete this site?" message="This removes metadata and KV files for every deployment version. The public URL will stop serving content." confirmLabel="Delete site" onClose={() => setPendingDelete(null)} onConfirm={handleDelete} />
    </>
  );
}
