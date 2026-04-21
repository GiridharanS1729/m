import { FolderOpen } from "lucide-react";

export default function EmptyState({ title, message, action }) {
  return (
    <div className="glass rounded-lg p-10 text-center">
      <FolderOpen className="mx-auto h-10 w-10 text-slate-500" />
      <h2 className="mt-4 text-xl font-semibold text-white">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-400">{message}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
