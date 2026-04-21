import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ChevronRight, File, FilePlus2, Folder, FolderPlus, Pencil, Trash2 } from "lucide-react";
import PageHeader from "../components/PageHeader";
import api from "../api/client";
import { useSitesStore } from "../stores/sitesStore";
import { useToastStore } from "../stores/toastStore";
import { formatBytes } from "../utils/format";

function buildTree(files) {
  const root = { name: "", path: "", type: "folder", children: new Map() };
  files.forEach((file) => {
    const parts = file.path.split("/");
    let node = root;
    parts.forEach((part, index) => {
      const path = parts.slice(0, index + 1).join("/");
      if (!node.children.has(part)) {
        node.children.set(part, { name: part, path, type: index === parts.length - 1 ? "file" : "folder", file, children: new Map() });
      }
      node = node.children.get(part);
    });
  });
  const sortNode = (node) => ({
    ...node,
    children: [...node.children.values()].sort((a, b) => a.type.localeCompare(b.type) || a.name.localeCompare(b.name)).map(sortNode),
  });
  return sortNode(root);
}

export default function FileExplorer() {
  const { slug } = useParams();
  const push = useToastStore((state) => state.push);
  const { files, fetchFiles } = useSitesStore();
  const [selected, setSelected] = useState(null);
  const [menu, setMenu] = useState(null);
  const tree = useMemo(() => buildTree(files), [files]);

  useEffect(() => {
    fetchFiles(slug).catch(() => push({ type: "error", title: "Unable to load files" }));
  }, [slug, fetchFiles, push]);

  async function mutate(action) {
    const path = selected?.path || "";
    const next = window.prompt(action === "rename" ? "New path" : "Path", path);
    if (!next) return;
    if (action === "delete") await api.delete(`/api/sites/${slug}/file`, { params: { path } });
    if (action === "rename") {
      const { data } = await api.get(`/api/sites/${slug}/file`, { params: { path } });
      await api.put(`/api/sites/${slug}/file`, { path: next, content: data.content, encoding: data.encoding });
      await api.delete(`/api/sites/${slug}/file`, { params: { path } });
    }
    if (action === "create") await api.put(`/api/sites/${slug}/file`, { path: next, content: "", encoding: "text" });
    await fetchFiles(slug);
    push({ type: "success", title: "File tree updated" });
  }

  function renderNode(node, depth = 0) {
    return node.children.map((child) => (
      <div key={child.path}>
        <button
          onClick={() => setSelected(child)}
          onContextMenu={(event) => { event.preventDefault(); setSelected(child); setMenu({ x: event.clientX, y: event.clientY }); }}
          className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm ${selected?.path === child.path ? "bg-teal-300/15 text-teal-100" : "text-slate-300 hover:bg-white/5"}`}
          style={{ paddingLeft: `${depth * 14 + 8}px` }}
        >
          {child.type === "folder" ? <Folder className="h-4 w-4 text-sky-300" /> : <File className="h-4 w-4 text-slate-400" />}
          <span className="truncate">{child.name}</span>
        </button>
        {child.type === "folder" ? renderNode(child, depth + 1) : null}
      </div>
    ));
  }

  return (
    <>
      <PageHeader eyebrow="File explorer" title={slug} description="Browse the active deployment with a VSCode-like tree, breadcrumbs, and file actions." actions={<Link className="btn btn-primary" to={`/sites/${slug}/editor`}>Open editor</Link>} />
      <div className="glass grid min-h-[38rem] overflow-hidden rounded-lg lg:grid-cols-[20rem_1fr]">
        <aside className="border-b border-white/10 bg-slate-950/55 p-3 lg:border-b-0 lg:border-r">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-sm font-semibold uppercase tracking-normal text-slate-400">Files</p>
            <div className="flex gap-1">
              <button className="rounded-md p-1.5 text-slate-400 hover:bg-white/10" onClick={() => mutate("create")} title="New file"><FilePlus2 className="h-4 w-4" /></button>
              <button className="rounded-md p-1.5 text-slate-400 hover:bg-white/10" onClick={() => mutate("create")} title="New folder"><FolderPlus className="h-4 w-4" /></button>
            </div>
          </div>
          <div>{renderNode(tree)}</div>
        </aside>
        <section className="p-5">
          <div className="flex flex-wrap items-center gap-2 text-sm text-slate-400">
            <Link to={`/sites/${slug}`} className="hover:text-white">{slug}</Link>
            {selected?.path?.split("/").map((part, index, parts) => (
              <span key={`${part}-${index}`} className="flex items-center gap-2"><ChevronRight className="h-4 w-4" />{parts.slice(0, index + 1).join("/")}</span>
            ))}
          </div>
          {selected ? (
            <div className="mt-8 max-w-xl rounded-lg border border-white/10 bg-white/[0.03] p-5">
              <p className="text-lg font-semibold text-white">{selected.name}</p>
              <p className="mt-2 text-sm text-slate-400">{selected.path}</p>
              {selected.file ? <p className="mt-2 text-sm text-slate-500">{formatBytes(selected.file.size)} · {selected.file.content_type}</p> : null}
              <div className="mt-5 flex gap-2">
                <Link className="btn btn-primary" to={`/sites/${slug}/editor?path=${encodeURIComponent(selected.path)}`}><Pencil className="h-4 w-4" />Edit</Link>
                <button className="btn btn-danger" onClick={() => mutate("delete")}><Trash2 className="h-4 w-4" />Delete</button>
              </div>
            </div>
          ) : <p className="mt-8 text-sm text-slate-400">Select a file or folder to inspect it.</p>}
        </section>
      </div>
      {menu ? (
        <div className="fixed z-50 rounded-lg border border-white/10 bg-slate-950 p-1 shadow-xl" style={{ left: menu.x, top: menu.y }} onMouseLeave={() => setMenu(null)}>
          <button className="block w-full rounded-md px-3 py-2 text-left text-sm text-slate-200 hover:bg-white/10" onClick={() => mutate("rename")}>Rename</button>
          <button className="block w-full rounded-md px-3 py-2 text-left text-sm text-rose-200 hover:bg-white/10" onClick={() => mutate("delete")}>Delete</button>
        </div>
      ) : null}
    </>
  );
}
