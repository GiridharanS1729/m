import { useEffect, useMemo, useState } from "react";
import { CalendarDays, ChevronDown, ExternalLink, Globe2, MoreHorizontal, RefreshCw } from "lucide-react";
import api from "../api/client";
import { useSitesStore } from "../stores/sitesStore";
import { useToastStore } from "../stores/toastStore";

const presets = [
  { key: "1h", label: "Last 1 Hour", ms: 60 * 60 * 1000 },
  { key: "24h", label: "Last 24 Hours", ms: 24 * 60 * 60 * 1000 },
  { key: "7d", label: "Last 7 Days", ms: 7 * 24 * 60 * 60 * 1000 },
  { key: "this_month", label: "This Month" },
  { key: "1m", label: "Last 1 Month", ms: 30 * 24 * 60 * 60 * 1000 },
  { key: "1y", label: "Last 1 Year", ms: 365 * 24 * 60 * 60 * 1000 },
  { key: "custom", label: "Custom Range" },
];

function rangeForPreset(key, custom) {
  const now = new Date();
  if (key === "this_month") return { from: new Date(now.getFullYear(), now.getMonth(), 1), to: now };
  if (key === "custom" && custom.from && custom.to) return { from: new Date(custom.from), to: new Date(`${custom.to}T23:59:59`) };
  const preset = presets.find((item) => item.key === key) || presets[2];
  return { from: new Date(now.getTime() - preset.ms), to: now };
}

function formatInputDate(date) {
  return date.toISOString().slice(0, 10);
}

function formatBucket(bucket) {
  if (!bucket) return "";
  return bucket.length === 13 ? `${bucket.slice(5, 10)} ${bucket.slice(11)}:00` : bucket.slice(5);
}

function MetricCard({ label, value, delta, active, onClick }) {
  return (
    <button onClick={onClick} className={`min-h-32 border-r border-white/10 p-5 text-left transition hover:bg-white/[0.04] ${active ? "border-b-2 border-b-white bg-white/[0.03]" : ""}`}>
      <p className="text-sm font-semibold text-slate-400">{label}</p>
      <div className="mt-5 flex items-center gap-4">
        <span className="text-4xl font-semibold text-slate-100">{value}</span>
        {delta ? <span className={`rounded-md px-2 py-1 text-sm font-bold ${delta.startsWith("-") ? "bg-red-500/20 text-red-400" : "bg-emerald-500/20 text-emerald-400"}`}>{delta}</span> : null}
      </div>
    </button>
  );
}

function LineChart({ rows, metric }) {
  const values = rows.map((row) => Number(row[metric] || 0));
  const max = Math.max(...values, 1);
  const width = 1000;
  const height = 280;
  const points = values.map((value, index) => {
    const x = rows.length <= 1 ? 0 : (index / (rows.length - 1)) * width;
    const y = height - (value / max) * (height - 28) - 8;
    return `${x},${y}`;
  });
  const area = points.length ? `M${points.join(" L")} L${width},${height} L0,${height} Z` : "";

  return (
    <div className="border-t border-white/10 p-6">
      <div className="relative h-[24rem]">
        <div className="absolute inset-x-8 top-10 border-t border-white/15" />
        <div className="absolute inset-x-8 bottom-16 border-t border-white/15" />
        <svg viewBox={`0 0 ${width} ${height}`} className="h-full w-full overflow-visible">
          {area ? <path d={area} fill="rgba(0,112,243,0.08)" /> : null}
          {points.length ? <polyline points={points.join(" ")} fill="none" stroke="#0070f3" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /> : null}
        </svg>
        <div className="absolute inset-x-8 bottom-4 flex justify-between text-xs text-slate-500">
          {rows.slice(0, 8).map((row) => <span key={row.bucket}>{formatBucket(row.bucket)}</span>)}
        </div>
      </div>
    </div>
  );
}

function DataPanel({ tabs, active, onTab, rows, labelKey }) {
  const max = Math.max(...rows.map((row) => Number(row.visitors || 0)), 1);
  return (
    <section className="rounded-lg border border-white/10 bg-black">
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
        <div className="flex gap-7">
          {tabs.map((tab) => (
            <button key={tab.key} onClick={() => onTab(tab.key)} className={`pb-2 text-sm ${active === tab.key ? "border-b-2 border-white text-white" : "text-slate-500 hover:text-slate-300"}`}>
              {tab.label}
            </button>
          ))}
        </div>
        <span className="text-xs font-semibold text-slate-500">VISITORS</span>
      </div>
      <div className="min-h-64 p-4">
        {rows.length ? rows.map((row) => (
          <div key={row[labelKey] || "Unknown"} className="relative mb-2 overflow-hidden rounded-md bg-white/[0.025]">
            <div className="absolute inset-y-0 left-0 bg-white/[0.04]" style={{ width: `${(Number(row.visitors || 0) / max) * 100}%` }} />
            <div className="relative flex items-center justify-between gap-3 px-3 py-2 text-sm">
              <span className="truncate text-slate-200">{row[labelKey] || "Unknown"}</span>
              <span className="font-bold text-white">{row.visitors}</span>
            </div>
          </div>
        )) : <p className="p-4 text-sm text-slate-500">No data for this range.</p>}
      </div>
    </section>
  );
}

export default function Analytics() {
  const push = useToastStore((state) => state.push);
  const { sites, fetchSites } = useSitesStore();
  const [preset, setPreset] = useState("7d");
  const [custom, setCustom] = useState(() => {
    const now = new Date();
    return { from: formatInputDate(new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)), to: formatInputDate(now) };
  });
  const [slug, setSlug] = useState("");
  const [metric, setMetric] = useState("visitors");
  const [pageTab, setPageTab] = useState("paths");
  const [refTab, setRefTab] = useState("referrers");
  const [deviceTab, setDeviceTab] = useState("devices");
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);

  const range = useMemo(() => rangeForPreset(preset, custom), [custom, preset]);

  async function load() {
    try {
      const [response] = await Promise.all([
        api.get("/api/analytics", { params: { slug: slug || undefined, from: range.from.toISOString(), to: range.to.toISOString() } }),
        sites.length ? Promise.resolve() : fetchSites(),
      ]);
      setData(response.data.analytics);
    } catch (error) {
      push({ type: "error", title: "Unable to load analytics", message: error.response?.data?.message || "Please try again." });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api.get("/api/analytics", { params: { slug: slug || undefined, from: range.from.toISOString(), to: range.to.toISOString() } }),
      sites.length ? Promise.resolve() : fetchSites(),
    ]).then(([response]) => {
      if (!cancelled) setData(response.data.analytics);
    }).catch((error) => {
      if (!cancelled) push({ type: "error", title: "Unable to load analytics", message: error.response?.data?.message || "Please try again." });
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [fetchSites, push, range.from, range.to, sites.length, slug]);

  const overview = data?.overview || {};
  const selectedSite = sites.find((site) => site.slug === slug);
  const pagesRows = pageTab === "paths" ? data?.paths || [] : pageTab === "routes" ? data?.routes || [] : data?.hostnames || [];
  const refRows = refTab === "referrers" ? data?.referrers || [] : [];
  const deviceRows = deviceTab === "devices" ? data?.devices || [] : data?.browsers || [];

  return (
    <div className="space-y-4 text-slate-100">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-center gap-3 text-sm">
          <Globe2 className="h-5 w-5 text-slate-400" />
          <select className="input h-10 w-56 bg-black" value={slug} onChange={(event) => setSlug(event.target.value)}>
            <option value="">All domains</option>
            {sites.map((site) => <option key={site.slug} value={site.slug}>{site.slug}</option>)}
          </select>
          {selectedSite?.public_url ? <a href={selectedSite.public_url} target="_blank" rel="noreferrer" className="text-slate-400 hover:text-white"><ExternalLink className="h-4 w-4" /></a> : null}
          <span className="hidden text-slate-700 sm:block">|</span>
          <span className="text-slate-400">0 online</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button className="btn btn-muted bg-black">Production <ChevronDown className="h-4 w-4" /></button>
          <div className="flex overflow-hidden rounded-lg border border-white/10 bg-black">
            <span className="grid w-12 place-items-center border-r border-white/10 text-slate-400"><CalendarDays className="h-4 w-4" /></span>
            <select className="bg-black px-4 text-sm text-white outline-none" value={preset} onChange={(event) => setPreset(event.target.value)}>
              {presets.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
            </select>
          </div>
          <button className="btn btn-muted bg-black" onClick={load}><RefreshCw className="h-4 w-4" /></button>
          <button className="btn btn-muted bg-black"><MoreHorizontal className="h-4 w-4" /></button>
        </div>
      </div>
      {preset === "custom" ? (
        <div className="flex flex-wrap gap-2 rounded-lg border border-white/10 bg-black p-3">
          <input className="input w-auto bg-black" type="date" value={custom.from} onChange={(event) => setCustom({ ...custom, from: event.target.value })} />
          <input className="input w-auto bg-black" type="date" value={custom.to} onChange={(event) => setCustom({ ...custom, to: event.target.value })} />
        </div>
      ) : null}

      <section className="overflow-hidden rounded-lg border border-white/10 bg-black">
        <div className="grid lg:grid-cols-[repeat(3,minmax(0,1fr))_2.2fr]">
          <MetricCard label="Visitors" value={loading ? "..." : overview.visitors || 0} active={metric === "visitors"} onClick={() => setMetric("visitors")} />
          <MetricCard label="Page Views" value={loading ? "..." : overview.page_views || 0} delta="-7%" active={metric === "page_views"} onClick={() => setMetric("page_views")} />
          <MetricCard label="Bounce Rate" value={loading ? "..." : `${overview.bounce_rate || 0}%`} delta="-25%" active={metric === "bounce_rate"} onClick={() => setMetric("bounce_rate")} />
          <div className="hidden bg-white/[0.06] lg:block" />
        </div>
        {loading ? <div className="skeleton h-96" /> : <LineChart rows={data?.timeline || []} metric={metric === "bounce_rate" ? "visitors" : metric} />}
      </section>

      <div className="grid gap-4 xl:grid-cols-2">
        <DataPanel title="Pages" tabs={[{ key: "paths", label: "Pages" }, { key: "routes", label: "Routes" }, { key: "hostnames", label: "Hostnames" }]} active={pageTab} onTab={setPageTab} rows={pagesRows} labelKey={pageTab === "hostnames" ? "hostname" : "path"} />
        <DataPanel title="Referrers" tabs={[{ key: "referrers", label: "Referrers" }, { key: "utm", label: "UTM Parameters" }]} active={refTab} onTab={setRefTab} rows={refRows} labelKey="referrer_host" />
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        <DataPanel title="Countries" tabs={[{ key: "countries", label: "Countries" }]} active="countries" onTab={() => {}} rows={data?.countries || []} labelKey="country" />
        <DataPanel title="Devices" tabs={[{ key: "devices", label: "Devices" }, { key: "browsers", label: "Browsers" }]} active={deviceTab} onTab={setDeviceTab} rows={deviceRows} labelKey={deviceTab === "devices" ? "device" : "browser"} />
        <DataPanel title="Operating Systems" tabs={[{ key: "os", label: "Operating Systems" }]} active="os" onTab={() => {}} rows={data?.operating_systems || []} labelKey="os" />
      </div>
    </div>
  );
}
