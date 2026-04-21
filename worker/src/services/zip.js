import { unzipSync } from "fflate";
import { validateFile } from "../validators/files.js";
import { toFileRecord } from "./sites.js";

export async function extractStaticZip(file) {
  if (!file || !file.name?.toLowerCase().endsWith(".zip")) {
    throw new Error("A .zip archive is required");
  }
  if (file.size > 50 * 1024 * 1024) throw new Error("ZIP archive exceeds 50 MB");

  const bytes = new Uint8Array(await file.arrayBuffer());
  const unzipped = unzipSync(bytes);
  const entries = Object.entries(unzipped).filter(([path]) => !path.endsWith("/"));
  if (!entries.length) throw new Error("ZIP archive is empty");

  const paths = entries.map(([path]) => path.replaceAll("\\", "/").replace(/^\/+/, ""));
  const commonRoot = findCommonRoot(paths);
  const files = entries.map(([rawPath, content]) => {
    const withoutRoot = commonRoot && rawPath.startsWith(`${commonRoot}/`) ? rawPath.slice(commonRoot.length + 1) : rawPath;
    const path = validateFile(withoutRoot, content);
    return toFileRecord(path, content);
  });

  if (!files.some((item) => item.path === "index.html")) {
    throw new Error("ZIP must include index.html at the root or inside a single root folder");
  }
  if (files.length > 1000) throw new Error("ZIP contains too many files");
  return files;
}

function findCommonRoot(paths) {
  const firstParts = paths[0]?.split("/") || [];
  if (firstParts.length < 2) return "";
  const root = firstParts[0];
  return paths.every((path) => path.startsWith(`${root}/`)) ? root : "";
}
