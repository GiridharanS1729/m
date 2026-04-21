import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FileArchive, FileUp, FolderUp, Loader2, UploadCloud, X } from "lucide-react";
import PageHeader from "../components/PageHeader";
import api from "../api/client";
import { useToastStore } from "../stores/toastStore";
import { formatBytes } from "../utils/format";

const acceptedStaticTypes = ".zip,.html,.htm,.css,.js,.mjs,.jsx,.json,.map,.txt,.svg,.png,.jpg,.jpeg,.gif,.webp,.avif,.ico,.woff,.woff2,.ttf,.otf,.webmanifest";

function filePath(file) {
  return file.webkitRelativePath || file.relativePath || file.name;
}

function totalSize(files) {
  return files.reduce((sum, file) => sum + file.size, 0);
}

export default function CreateSite() {
  const navigate = useNavigate();
  const push = useToastStore((state) => state.push);
  const zipInputRef = useRef(null);
  const folderInputRef = useRef(null);
  const filesInputRef = useRef(null);
  const [slug, setSlug] = useState("");
  const [selection, setSelection] = useState({ mode: "", files: [] });
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState(0);
  const [logs, setLogs] = useState([]);
  const [deploying, setDeploying] = useState(false);

  function addLog(message) {
    setLogs((items) => [...items, { id: crypto.randomUUID(), message, at: new Date().toISOString() }]);
  }

  function setZip(file) {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".zip")) {
      push({ type: "error", title: "ZIP required", message: "Choose a .zip archive or use folder/files upload." });
      return;
    }
    setSelection({ mode: "zip", files: [file] });
    addLog(`Selected ZIP archive ${file.name}`);
  }

  function setFiles(files, mode = "files") {
    const list = [...files].filter((file) => file.size > 0);
    if (!list.length) return;
    if (list.length === 1 && list[0].name.toLowerCase().endsWith(".zip")) {
      setZip(list[0]);
      return;
    }
    setSelection({ mode, files: list });
    addLog(`Selected ${list.length} ${mode === "folder" ? "folder" : "static"} file${list.length === 1 ? "" : "s"}`);
  }

  async function readDroppedEntries(items) {
    const entries = [...items]
      .map((item) => item.webkitGetAsEntry?.())
      .filter(Boolean);
    const files = [];

    async function walk(entry, prefix = "") {
      if (entry.isFile) {
        await new Promise((resolve, reject) => {
          entry.file((file) => {
            file.relativePath = `${prefix}${file.name}`;
            files.push(file);
            resolve();
          }, reject);
        });
      }
      if (entry.isDirectory) {
        const reader = entry.createReader();
        while (true) {
          const batch = await new Promise((resolve, reject) => reader.readEntries(resolve, reject));
          if (!batch.length) break;
          await Promise.all(batch.map((child) => walk(child, `${prefix}${entry.name}/`)));
        }
      }
    }

    await Promise.all(entries.map((entry) => walk(entry)));
    return files;
  }

  async function handleDrop(event) {
    event.preventDefault();
    setDragging(false);
    if (event.dataTransfer.items?.length) {
      const files = await readDroppedEntries(event.dataTransfer.items);
      if (files.length) {
        setFiles(files, files.some((file) => file.relativePath?.includes("/")) ? "folder" : "files");
        return;
      }
    }
    setFiles(event.dataTransfer.files, "files");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!slug.match(/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/)) {
      push({ type: "error", title: "Invalid slug", message: "Use 1-63 lowercase letters, numbers, and hyphens. Hyphens cannot be first or last." });
      return;
    }
    if (!selection.files.length) {
      push({ type: "error", title: "Choose files", message: "Upload a ZIP archive, folder, or static files." });
      return;
    }

    setDeploying(true);
    setProgress(0);
    addLog(`Uploading ${selection.mode === "zip" ? "archive" : `${selection.files.length} files`} to Worker`);

    const form = new FormData();
    form.append("slug", slug);
    form.append("name", slug);
    if (selection.mode === "zip") {
      form.append("file", selection.files[0]);
    } else {
      const paths = selection.files.map(filePath);
      form.append("paths", JSON.stringify(paths));
      selection.files.forEach((file) => {
        form.append("files", file, file.name);
      });
    }

    try {
      const { data } = await api.post(`/api/sites/${slug}/upload`, form, {
        headers: { "Content-Type": "multipart/form-data" },
        onUploadProgress: (event) => setProgress(Math.round((event.loaded * 100) / (event.total || totalSize(selection.files)))),
      });
      addLog(`Validated ${data.deployment.file_count} files`);
      addLog(`Published version v${data.deployment.version}`);
      push({ type: "success", title: "Site deployed", message: data.site.public_url });
      navigate(`/sites/${slug}`);
    } catch (error) {
      addLog(error.response?.data?.message || "Deployment failed");
      push({ type: "error", title: "Deployment failed", message: error.response?.data?.message });
    } finally {
      setDeploying(false);
    }
  }

  const hasSelection = selection.files.length > 0;
  const title = hasSelection
    ? selection.mode === "zip"
      ? selection.files[0].name
      : `${selection.files.length} file${selection.files.length === 1 ? "" : "s"} selected`
    : "Drop a ZIP, folder, or static files here";

  return (
    <>
      <PageHeader eyebrow="Deploy" title="Create static site" description="Upload a production ZIP, a built output folder, or individual static files. Every upload is validated before publication." />
      <form onSubmit={handleSubmit} className="grid gap-6 xl:grid-cols-[1fr_0.8fr]">
        <section className="glass rounded-lg p-5">
          <label className="block">
            <span className="mb-2 block text-sm text-slate-300">Site slug</span>
            <input className="input" value={slug} onChange={(event) => setSlug(event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))} placeholder="my-static-site" />
          </label>
          <div
            onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            className={`mt-5 grid min-h-72 place-items-center rounded-lg border border-dashed p-8 text-center transition ${dragging ? "border-teal-300 bg-teal-300/10" : "border-white/15 bg-white/[0.03]"}`}
          >
            <div className="w-full max-w-2xl">
              <UploadCloud className="mx-auto h-12 w-12 text-teal-200" />
              <h2 className="mt-4 text-xl font-semibold text-white">{title}</h2>
              <p className="mt-2 text-sm text-slate-400">Folders and multi-file uploads need root index.html. A single HTML or JSX file can have any name and will publish as the root page.</p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <button type="button" onClick={() => zipInputRef.current?.click()} className="btn btn-muted">
                  <FileArchive className="h-4 w-4" />
                  ZIP
                </button>
                <button type="button" onClick={() => folderInputRef.current?.click()} className="btn btn-muted">
                  <FolderUp className="h-4 w-4" />
                  Folder
                </button>
                <button type="button" onClick={() => filesInputRef.current?.click()} className="btn btn-muted">
                  <FileUp className="h-4 w-4" />
                  Files
                </button>
                {hasSelection ? (
                  <button type="button" onClick={() => setSelection({ mode: "", files: [] })} className="btn btn-danger">
                    <X className="h-4 w-4" />
                    Clear
                  </button>
                ) : null}
              </div>
              <input ref={zipInputRef} type="file" accept=".zip,application/zip" className="hidden" onChange={(event) => setZip(event.target.files[0])} />
              <input ref={folderInputRef} type="file" className="hidden" webkitdirectory="true" directory="" multiple onChange={(event) => setFiles(event.target.files, "folder")} />
              <input ref={filesInputRef} type="file" accept={acceptedStaticTypes} className="hidden" multiple onChange={(event) => setFiles(event.target.files, "files")} />
            </div>
          </div>
          {hasSelection ? (
            <div className="mt-4 rounded-lg border border-white/10 bg-white/[0.03] p-4">
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="font-medium text-white">{selection.mode.toUpperCase()}</span>
                <span className="text-slate-400">{formatBytes(totalSize(selection.files))}</span>
              </div>
              <div className="mt-3 max-h-40 space-y-1 overflow-auto font-mono text-xs text-slate-400">
                {selection.files.slice(0, 12).map((file) => <p key={`${filePath(file)}-${file.size}`} className="truncate">{filePath(file)}</p>)}
                {selection.files.length > 12 ? <p>...and {selection.files.length - 12} more</p> : null}
              </div>
            </div>
          ) : null}
          {deploying ? (
            <div className="mt-5">
              <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                <div className="h-full rounded-full bg-teal-300 transition-all" style={{ width: `${progress}%` }} />
              </div>
              <p className="mt-2 text-sm text-slate-400">{progress}% uploaded</p>
            </div>
          ) : null}
          <button className="btn btn-primary mt-5 w-full" disabled={deploying}>
            {deploying ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />}
            {deploying ? "Deploying..." : "Deploy static site"}
          </button>
        </section>
        <section className="glass rounded-lg p-5">
          <h2 className="text-xl font-semibold text-white">Deployment logs</h2>
          <div className="mt-4 min-h-80 rounded-lg bg-slate-950/80 p-4 font-mono text-sm text-slate-300">
            {logs.length ? logs.map((log) => <p key={log.id} className="mb-2"><span className="text-teal-300">$</span> {log.message}</p>) : <p className="text-slate-500">Logs will stream here during upload.</p>}
          </div>
        </section>
      </form>
    </>
  );
}
