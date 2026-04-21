import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { CheckCircle2, Code2, ExternalLink, Filter, FolderTree, MoreVertical, Rocket, Trash2 } from "lucide-react";
import PageHeader from "../components/PageHeader";
import ConfirmModal from "../components/ConfirmModal";
import StatCard from "../components/StatCard";
import { useSitesStore } from "../stores/sitesStore";
import { useToastStore } from "../stores/toastStore";
import { formatBytes, formatDate } from "../utils/format";

function versionPreviewUrl(site, version) {
  if (!site?.public_url || !version) return "";
  return `${site.public_url.replace(/\/$/, "")}/_versions/v${version}`;
}

export default function SiteDetails() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const push = useToastStore((state) => state.push);
  const { selectedSite, versions, fetchSite, fetchVersions, rollback, deleteSite } = useSitesStore();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [selectedVersion, setSelectedVersion] = useState("");
  const [filter, setFilter] = useState("");
  const [menuVersion, setMenuVersion] = useState(null);

  useEffect(() => {
    fetchSite(slug).catch(() => push({ type: "error", title: "Unable to load site" }));
    fetchVersions(slug).catch(() => {});
  }, [slug, fetchSite, fetchVersions, push]);

  const sortedVersions = useMemo(() => [...versions].sort((a, b) => b.version - a.version), [versions]);
  const filteredVersions = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    if (!needle) return sortedVersions;
    return sortedVersions.filter((deployment) => `v${deployment.version}`.includes(needle) || formatDate(deployment.created_at).toLowerCase().includes(needle));
  }, [filter, sortedVersions]);
  const effectiveSelected = Number(selectedVersion || selectedSite?.active_version || sortedVersions[0]?.version || 0);

  async function deployVersion(version) {
    if (!version || version === selectedSite?.active_version) return;
    await rollback(slug, version);
    setSelectedVersion(String(version));
    setMenuVersion(null);
    push({ type: "success", title: `Live traffic moved to v${version}`, message: "The default URL now serves this version." });
  }

  async function handleDelete() {
    await deleteSite(slug);
    push({ type: "success", title: "Site deleted" });
    navigate("/sites");
  }

  return (
    <>
      <PageHeader
        eyebrow="Service details"
        title={selectedSite?.name || slug}
        description={selectedSite?.public_url || "Loading deployment metadata"}
        actions={
          <>
            <a className="btn btn-muted" href={selectedSite?.public_url} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" />Open live URL</a>
            <Link className="btn btn-muted" to={`/sites/${slug}/files`}><FolderTree className="h-4 w-4" />Files</Link>
            <Link className="btn btn-primary" to={`/sites/${slug}/editor`}><Code2 className="h-4 w-4" />Edit & publish</Link>
          </>
        }
      />

      <div className="mb-5 grid gap-4 md:grid-cols-3">
        <StatCard label="Live revision" value={`v${selectedSite?.active_version || "..."}`} caption="Served by the default URL" />
        <StatCard label="Storage" value={formatBytes(selectedSite?.storage_bytes)} caption={`${selectedSite?.file_count || 0} files`} />
        <StatCard label="Updated" value={selectedSite ? formatDate(selectedSite.updated_at) : "..."} caption="Last traffic change" />
      </div>

      <section className="overflow-hidden rounded-lg border border-white/10 bg-slate-950/70">
        <div className="flex flex-col gap-3 border-b border-white/10 p-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-white">Revisions</h2>
            <p className="mt-1 text-sm text-slate-400">Choose which published version receives traffic for the default URL. Older versions can be previewed with version URLs.</p>
          </div>
          <button disabled={!effectiveSelected || effectiveSelected === selectedSite?.active_version} onClick={() => deployVersion(effectiveSelected)} className="btn btn-primary disabled:cursor-not-allowed disabled:opacity-50">
            <Rocket className="h-4 w-4" />
            Deploy selected
          </button>
        </div>

        <div className="flex items-center gap-3 border-b border-white/10 bg-black/30 px-4 py-3">
          <Filter className="h-4 w-4 text-slate-400" />
          <span className="text-sm font-medium text-white">Filter</span>
          <input className="input h-9 flex-1 bg-black/40" placeholder="Filter revisions" value={filter} onChange={(event) => setFilter(event.target.value)} />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[54rem] border-collapse text-left text-sm">
            <thead className="bg-white/[0.03] text-xs uppercase text-slate-400">
              <tr>
                <th className="w-14 px-4 py-3">
                  <span className="sr-only">Select</span>
                </th>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Traffic</th>
                <th className="px-4 py-3">Deployed</th>
                <th className="px-4 py-3">Files</th>
                <th className="px-4 py-3">Size</th>
                <th className="w-20 px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredVersions.map((deployment) => {
                const live = deployment.version === selectedSite?.active_version;
                const selected = deployment.version === effectiveSelected;
                const previewUrl = versionPreviewUrl(selectedSite, deployment.version);
                return (
                  <tr key={deployment.id} className={`border-t border-white/10 ${selected ? "bg-sky-400/10" : "hover:bg-white/[0.03]"}`}>
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={() => setSelectedVersion(String(deployment.version))}
                        className="h-4 w-4 accent-sky-400"
                        aria-label={`Select version ${deployment.version}`}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <CheckCircle2 className={`h-4 w-4 ${live ? "text-emerald-300" : "text-slate-600"}`} />
                        <div>
                          <p className="font-medium text-white">{slug}-v{String(deployment.version).padStart(4, "0")}</p>
                          <p className="text-xs text-slate-500">Version v{deployment.version}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={live ? "text-emerald-300" : "text-slate-400"}>{live ? "100%" : "0%"}</span>
                    </td>
                    <td className="px-4 py-3 text-slate-300">{formatDate(deployment.created_at)}</td>
                    <td className="px-4 py-3 text-slate-300">{deployment.file_count}</td>
                    <td className="px-4 py-3 text-slate-300">{formatBytes(deployment.storage_bytes)}</td>
                    <td className="relative px-4 py-3">
                      <button onClick={() => setMenuVersion(menuVersion === deployment.version ? null : deployment.version)} className="rounded-md p-2 text-slate-300 hover:bg-white/10">
                        <MoreVertical className="h-4 w-4" />
                      </button>
                      {menuVersion === deployment.version ? (
                        <div className="absolute right-4 z-20 mt-2 w-52 rounded-lg border border-white/10 bg-slate-950 p-1 shadow-2xl">
                          <button disabled={live} onClick={() => deployVersion(deployment.version)} className="block w-full rounded-md px-3 py-2 text-left text-sm text-slate-200 hover:bg-white/10 disabled:cursor-not-allowed disabled:text-slate-600">
                            Deploy to default URL
                          </button>
                          <a href={previewUrl} target="_blank" rel="noreferrer" className="block rounded-md px-3 py-2 text-sm text-slate-200 hover:bg-white/10">
                            Open version URL
                          </a>
                        </div>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col gap-3 border-t border-white/10 px-4 py-3 text-sm text-slate-400 sm:flex-row sm:items-center sm:justify-between">
          <span>Rows: {filteredVersions.length} of {versions.length}</span>
          <span>Default URL: {selectedSite?.public_url || "-"}</span>
        </div>
      </section>

      <section className="glass mt-6 rounded-lg p-5">
        <h2 className="text-xl font-semibold text-white">Danger zone</h2>
        <p className="mt-2 text-sm leading-6 text-slate-400">Deleting a site removes all deployment metadata and KV files for every version.</p>
        <button className="btn btn-danger mt-5" onClick={() => setConfirmDelete(true)}><Trash2 className="h-4 w-4" />Delete site</button>
      </section>

      <ConfirmModal open={confirmDelete} title="Delete site permanently?" message="This action cannot be undone from the dashboard." confirmLabel="Delete site" onClose={() => setConfirmDelete(false)} onConfirm={handleDelete} />
    </>
  );
}
