import { keyFor } from "../services/storage.js";
import { ensureSchema } from "../services/db.js";
import { contentTypeFor } from "../utils/mime.js";
import { recordAnalytics } from "../services/analytics.js";

export async function serveStaticSite(c) {
  const started = Date.now();
  await ensureSchema(c.env.DB);
  const slug = c.req.param("slug");
  const site = await c.env.DB.prepare("SELECT active_version FROM sites WHERE slug = ?").bind(slug).first();
  if (!site) {
    recordAnalytics(c, { slug, path: "404", status: 404, contentType: "text/plain", durationMs: Date.now() - started });
    return c.text("Site not found", 404);
  }

  const url = new URL(c.req.url);
  let path = url.pathname.split("/").slice(2).join("/") || "index.html";
  if (path.endsWith("/")) path += "index.html";

  let object = await c.env.STATIC_SITES.get(keyFor(slug, site.active_version, path), "arrayBuffer");
  if (!object && !path.includes(".")) {
    path = "index.html";
    object = await c.env.STATIC_SITES.get(keyFor(slug, site.active_version, path), "arrayBuffer");
  }
  if (!object) {
    recordAnalytics(c, { slug, path, status: 404, contentType: "text/plain", durationMs: Date.now() - started });
    return c.text("File not found", 404);
  }

  const contentType = contentTypeFor(path);
  recordAnalytics(c, { slug, path, status: 200, contentType, durationMs: Date.now() - started });

  return new Response(object, {
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=120",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function serveStaticVersion(c) {
  const started = Date.now();
  await ensureSchema(c.env.DB);
  const slug = c.req.param("slug");
  const versionParam = String(c.req.param("version") || "").replace(/^v/i, "");
  const version = Number(versionParam);
  if (!Number.isInteger(version) || version < 1) return c.text("Version not found", 404);

  const deployment = await c.env.DB.prepare("SELECT version FROM deployments WHERE site_slug = ? AND version = ?")
    .bind(slug, version)
    .first();
  if (!deployment) return c.text("Version not found", 404);

  const url = new URL(c.req.url);
  const marker = `/${slug}/_versions/v${version}`;
  let path = url.pathname.startsWith(marker) ? url.pathname.slice(marker.length).replace(/^\/+/, "") : "";
  path = path || "index.html";
  if (path.endsWith("/")) path += "index.html";

  let object = await c.env.STATIC_SITES.get(keyFor(slug, version, path), "arrayBuffer");
  if (!object && !path.includes(".")) {
    path = "index.html";
    object = await c.env.STATIC_SITES.get(keyFor(slug, version, path), "arrayBuffer");
  }
  if (!object) return c.text("File not found", 404);

  const contentType = contentTypeFor(path);
  recordAnalytics(c, { slug, path: `_versions/v${version}/${path}`, status: 200, contentType, durationMs: Date.now() - started });

  return new Response(object, {
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=60",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex",
    },
  });
}
