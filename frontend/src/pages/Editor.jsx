import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import EditorMonaco from "@monaco-editor/react";
import { Check, File, Rocket, Save, X, Zap } from "lucide-react";
import PageHeader from "../components/PageHeader";
import api from "../api/client";
import { useSitesStore } from "../stores/sitesStore";
import { useToastStore } from "../stores/toastStore";
import { languageForPath } from "../utils/format";

export default function Editor() {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const push = useToastStore((state) => state.push);
  const { files, fetchFiles, publish: publishSite } = useSitesStore();
  const [tabs, setTabs] = useState([]);
  const [activePath, setActivePath] = useState("");
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [autosaveEnabled, setAutosaveEnabled] = useState(() => localStorage.getItem("static_host_autosave") !== "off");
  const autosaveRef = useRef(null);
  const tabsRef = useRef([]);
  const activeTab = tabs.find((tab) => tab.path === activePath);
  const editableFiles = useMemo(() => files.filter((file) => !file.binary), [files]);

  useEffect(() => {
    tabsRef.current = tabs;
  }, [tabs]);

  useEffect(() => {
    localStorage.setItem("static_host_autosave", autosaveEnabled ? "on" : "off");
    if (!autosaveEnabled) window.clearTimeout(autosaveRef.current);
  }, [autosaveEnabled]);

  const openFile = useCallback(async (path) => {
    const existing = tabsRef.current.find((tab) => tab.path === path);
    if (existing) {
      setActivePath(path);
      return;
    }
    const { data } = await api.get(`/api/sites/${slug}/file`, { params: { path } });
    setTabs((items) => items.some((item) => item.path === path) ? items : [...items, { path, content: data.content, encoding: data.encoding, dirty: false, saved: true }]);
    setActivePath(path);
  }, [slug]);

  useEffect(() => {
    fetchFiles(slug).then((items) => {
      const requested = searchParams.get("path");
      const first = requested || items.find((file) => !file.binary)?.path;
      if (first) openFile(first);
    });
  }, [fetchFiles, openFile, searchParams, slug]);

  useEffect(() => {
    function beforeUnload(event) {
      if (tabs.some((tab) => tab.dirty)) {
        event.preventDefault();
        event.returnValue = "";
      }
    }
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [tabs]);

  async function save(tab = activeTab, options = {}) {
    if (!tab || tab.encoding !== "text") return;
    setSaving(true);
    try {
      await api.put(`/api/sites/${slug}/file`, { path: tab.path, content: tab.content, encoding: "text" });
      setTabs((items) => items.map((item) => item.path === tab.path ? { ...item, dirty: false, saved: true } : item));
      if (!options.quiet) push({ type: "success", title: "Draft saved", message: `${tab.path} will go live after publish.` });
    } finally {
      setSaving(false);
    }
  }

  async function publish() {
    setPublishing(true);
    try {
      const dirtyTabs = tabsRef.current.filter((tab) => tab.dirty && tab.encoding === "text");
      for (const tab of dirtyTabs) {
        await save(tab, { quiet: true });
      }
      const data = await publishSite(slug);
      await fetchFiles(slug);
      push({ type: "success", title: `Published v${data.deployment.version}`, message: "The public URL now serves this version." });
    } catch (error) {
      push({ type: "error", title: "Publish failed", message: error.response?.data?.message || "Please try again." });
    } finally {
      setPublishing(false);
    }
  }

  function updateContent(value) {
    setTabs((items) => items.map((tab) => tab.path === activePath ? { ...tab, content: value ?? "", dirty: true, saved: false } : tab));
    window.clearTimeout(autosaveRef.current);
    if (autosaveEnabled) {
      autosaveRef.current = window.setTimeout(() => {
        const next = tabsRef.current.find((tab) => tab.path === activePath);
        if (next) save({ ...next, content: value ?? "" }, { quiet: true }).catch(() => push({ type: "error", title: "Autosave failed" }));
      }, 1200);
    }
  }

  function closeTab(path) {
    const tab = tabs.find((item) => item.path === path);
    if (tab?.dirty && !window.confirm("Close tab with unsaved changes?")) return;
    const nextTabs = tabs.filter((item) => item.path !== path);
    setTabs(nextTabs);
    if (activePath === path) setActivePath(nextTabs[0]?.path || "");
  }

  return (
    <>
      <PageHeader
        eyebrow="Monaco editor"
        title={slug}
        description="Save creates drafts. Publish turns those drafts into a new live deployment version."
        actions={
          <>
            <button onClick={() => setAutosaveEnabled((value) => !value)} className={`btn ${autosaveEnabled ? "btn-primary" : "btn-muted"}`}>
              <Zap className="h-4 w-4" />
              Autosave {autosaveEnabled ? "On" : "Off"}
            </button>
            <Link className="btn btn-muted" to={`/sites/${slug}/files`}>File explorer</Link>
          </>
        }
      />
      <div className="glass grid min-h-[42rem] overflow-hidden rounded-lg xl:grid-cols-[18rem_1fr]">
        <aside className="border-b border-white/10 bg-slate-950/60 p-3 xl:border-b-0 xl:border-r">
          <p className="mb-3 text-xs font-semibold uppercase tracking-normal text-slate-500">Editable files</p>
          <div className="max-h-80 space-y-1 overflow-auto xl:max-h-[38rem]">
            {editableFiles.map((file) => (
              <button key={file.path} onClick={() => openFile(file.path)} className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm ${activePath === file.path ? "bg-teal-300/15 text-teal-100" : "text-slate-300 hover:bg-white/5"}`}>
                <File className="h-4 w-4" />
                <span className="truncate">{file.path}</span>
              </button>
            ))}
          </div>
        </aside>
        <section className="min-w-0">
          <div className="flex min-h-12 items-center justify-between gap-2 border-b border-white/10 bg-slate-950/60">
            <div className="flex min-w-0 overflow-x-auto">
              {tabs.map((tab) => (
                <button key={tab.path} onClick={() => setActivePath(tab.path)} className={`group flex max-w-64 shrink-0 items-center gap-2 border-r border-white/10 px-3 py-3 text-sm ${activePath === tab.path ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"}`}>
                  <span className="truncate">{tab.path}</span>
                  {tab.dirty ? <span className="h-2 w-2 rounded-full bg-amber-300" /> : <Check className="h-3.5 w-3.5 text-emerald-300" />}
                  <span role="button" tabIndex={0} onClick={(event) => { event.stopPropagation(); closeTab(tab.path); }} className="rounded p-0.5 opacity-70 hover:bg-white/10 hover:opacity-100"><X className="h-3.5 w-3.5" /></span>
                </button>
              ))}
            </div>
            <div className="mr-2 flex shrink-0 items-center gap-2">
              <button onClick={() => save()} disabled={!activeTab || saving} className="btn btn-muted h-9 min-h-9 text-sm disabled:opacity-50">
                <Save className="h-4 w-4" />
                {saving ? "Saving" : "Save"}
              </button>
              <button onClick={publish} disabled={publishing || saving} className="btn btn-primary h-9 min-h-9 text-sm disabled:opacity-50">
                <Rocket className="h-4 w-4" />
                {publishing ? "Publishing" : "Publish"}
              </button>
            </div>
          </div>
          {activeTab ? (
            <EditorMonaco
              height="calc(42rem - 3rem)"
              theme="vs-dark"
              language={languageForPath(activeTab.path)}
              value={activeTab.content}
              onChange={updateContent}
              onMount={(editor, monaco) => {
                editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => save());
              }}
              options={{ minimap: { enabled: true }, fontSize: 14, fontLigatures: true, wordWrap: "on", smoothScrolling: true, tabSize: 2 }}
            />
          ) : (
            <div className="grid h-[39rem] place-items-center text-slate-400">Open a text file to begin editing.</div>
          )}
        </section>
      </div>
    </>
  );
}
