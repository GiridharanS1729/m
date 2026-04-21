import { validateFile } from "../validators/files.js";
import { toFileRecord } from "./sites.js";

const maxFiles = 1000;
const maxTotalBytes = 50 * 1024 * 1024;

export async function extractStaticFiles(files, paths = []) {
  if (!files.length) {
    throw new Error("Select at least one static file or folder");
  }
  if (files.length > maxFiles) {
    throw new Error(`Upload contains too many files. Maximum is ${maxFiles}`);
  }

  const rawPaths = files.map((file, index) => {
    const path = String(paths[index] || file.name || "").replaceAll("\\", "/");
    return path.replace(/^\/+/, "");
  });
  const commonRoot = findCommonRoot(rawPaths);
  const seen = new Set();
  let totalBytes = 0;

  const records = [];
  for (let index = 0; index < files.length; index += 1) {
    const file = files[index];
    const rawPath = rawPaths[index];
    const pathWithoutRoot = commonRoot && rawPath.startsWith(`${commonRoot}/`)
      ? rawPath.slice(commonRoot.length + 1)
      : rawPath;
    const bytes = new Uint8Array(await file.arrayBuffer());
    const path = validateFile(pathWithoutRoot, bytes);

    if (seen.has(path)) throw new Error(`Duplicate file path: ${path}`);
    seen.add(path);
    totalBytes += bytes.byteLength;
    if (totalBytes > maxTotalBytes) throw new Error("Upload exceeds 50 MB");

    records.push(toFileRecord(path, bytes));
  }

  if (records.length === 1 && /\.html?$/i.test(records[0].path)) {
    return [{ ...records[0], path: "index.html", contentType: "text/html; charset=utf-8", binary: false }];
  }

  if (records.length === 1 && /\.jsx$/i.test(records[0].path)) {
    const source = new TextDecoder().decode(records[0].bytes);
    return [toFileRecord("index.html", new TextEncoder().encode(createSingleFileReactHtml(source, records[0].path)))];
  }

  if (!records.some((item) => item.path === "index.html")) {
    throw new Error("Upload must include index.html at the site root");
  }

  return records;
}

function createSingleFileReactHtml(source, filename) {
  const normalizedSource = normalizeReactSource(source);
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(filename.replace(/\.jsx$/i, ""))}</title>
    <style>
      html, body, #root { min-height: 100%; margin: 0; }
      body { font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
    </style>
    <script crossorigin src="https://unpkg.com/react@18/umd/react.production.min.js"></script>
    <script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"></script>
    <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
  </head>
  <body>
    <div id="root"></div>
    <script type="text/babel" data-presets="env,react">
      const { useCallback, useEffect, useMemo, useRef, useState } = React;
${normalizedSource}

      if (!window.__STATIC_HARBOR_RENDERED__) {
        const rootElement = document.getElementById("root");
        if (typeof App !== "undefined") {
          ReactDOM.createRoot(rootElement).render(<App />);
        } else {
          rootElement.innerHTML = "<pre style='padding:24px;color:#b91c1c'>Single JSX uploads must define an App component or render to #root.</pre>";
        }
      }
    </script>
  </body>
</html>`;
}

function normalizeReactSource(source) {
  let output = source
    .replace(/import\s+React(?:\s*,\s*\{[^}]*\})?\s+from\s+["']react["'];?/g, "")
    .replace(/import\s+\{[^}]*\}\s+from\s+["']react["'];?/g, "")
    .replace(/import\s+ReactDOM\s+from\s+["']react-dom(?:\/client)?["'];?/g, "")
    .replace(/import\s+\{\s*createRoot\s*\}\s+from\s+["']react-dom\/client["'];?/g, "const { createRoot } = ReactDOM;")
    .replace(/export\s+default\s+function\s+([A-Za-z_$][\w$]*)/g, "function $1")
    .replace(/export\s+default\s+class\s+([A-Za-z_$][\w$]*)/g, "class $1")
    .replace(/export\s+default\s+([A-Za-z_$][\w$]*);?/g, "const App = $1;")
    .replace(/export\s+default\s+/g, "const App = ")
    .replace(/export\s+(function|class|const|let|var)\s+/g, "$1 ");

  if (/ReactDOM\.createRoot\(|createRoot\(/.test(output)) {
    output = `window.__STATIC_HARBOR_RENDERED__ = true;\n${output}`;
  }
  return output.split("\n").map((line) => `      ${line}`).join("\n");
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function findCommonRoot(paths) {
  const cleanPaths = paths.filter(Boolean);
  const firstParts = cleanPaths[0]?.split("/") || [];
  if (firstParts.length < 2) return "";
  const root = firstParts[0];
  return cleanPaths.every((path) => path.startsWith(`${root}/`)) ? root : "";
}
