export function formatBytes(bytes = 0) {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** index).toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}

export function formatDate(value) {
  if (!value) return "Never";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function normalizePath(path = "") {
  return path.replace(/^\/+/, "").replace(/\/+/g, "/");
}

export function languageForPath(path = "") {
  const ext = path.split(".").pop()?.toLowerCase();
  const map = {
    css: "css",
    html: "html",
    htm: "html",
    js: "javascript",
    json: "json",
    md: "markdown",
    svg: "xml",
    txt: "plaintext",
    xml: "xml",
  };
  return map[ext] || "plaintext";
}
