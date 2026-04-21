const blockedNames = new Set([".env", ".env.local", ".env.production", ".DS_Store"]);
const blockedExt = /\.(exe|bat|cmd|com|scr|php|py|rb|pl|sh|ps1|jar|msi|dll|so|dylib|wasm)$/i;
const allowedExt = /\.(html?|css|js|mjs|jsx|json|map|txt|svg|png|jpe?g|gif|webp|avif|ico|woff2?|ttf|otf|webmanifest)$/i;

export function validateSlug(slug) {
  return /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(slug);
}

export function sanitizePath(path) {
  const normalized = String(path || "")
    .replaceAll("\\", "/")
    .replace(/^\/+/, "")
    .replace(/\/+/g, "/")
    .trim();

  if (!normalized || normalized.endsWith("/")) throw new Error("Invalid file path");
  if (normalized.includes("..") || normalized.split("/").some((part) => part === "." || part === "..")) {
    throw new Error("Path traversal is not allowed");
  }
  const name = normalized.split("/").pop();
  if (blockedNames.has(name)) throw new Error(`${name} is not allowed`);
  if (blockedExt.test(normalized)) throw new Error(`${name} has a blocked extension`);
  if (!allowedExt.test(normalized)) throw new Error(`${name} is not a supported static file`);
  return normalized;
}

export function validateFile(path, bytes) {
  const cleanPath = sanitizePath(path);
  if (bytes.byteLength > 10 * 1024 * 1024) throw new Error(`${cleanPath} exceeds 10 MB`);
  return cleanPath;
}
