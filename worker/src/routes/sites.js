import { Hono } from "hono";
import { createZip, deleteSite, listSites, nextVersion, publishCurrentVersion, siteBySlug, writeDeployment } from "../services/sites.js";
import { base64ToBytes, bytesToBase64, draftKeyFor, keyFor } from "../services/storage.js";
import { extractStaticZip } from "../services/zip.js";
import { extractStaticFiles } from "../services/upload.js";
import { contentTypeFor, isTextContent } from "../utils/mime.js";
import { jsonError } from "../utils/http.js";
import { sanitizePath, validateSlug } from "../validators/files.js";

const routes = new Hono();

function isFileLike(value) {
  return value && typeof value === "object" && typeof value.arrayBuffer === "function" && typeof value.name === "string";
}

routes.get("/", async (c) => {
  return c.json({ success: true, ...(await listSites(c)) });
});

routes.post("/", async (c) => {
  const body = await c.req.json();
  const slug = String(body.slug || "").toLowerCase();
  if (!validateSlug(slug)) return jsonError(c, "Invalid slug", 400);
  const now = new Date().toISOString();
  await c.env.DB.prepare(`INSERT INTO sites (slug, name, active_version, status, file_count, storage_bytes, created_at, updated_at)
    VALUES (?, ?, 1, 'draft', 0, 0, ?, ?)`).bind(slug, body.name || slug, now, now).run();
  return c.json({ success: true, site: await siteBySlug(c, slug) }, 201);
});

routes.get("/:slug", async (c) => {
  const slug = c.req.param("slug");
  const site = await siteBySlug(c, slug);
  if (!site) return jsonError(c, "Site not found", 404);
  return c.json({ success: true, site });
});

routes.delete("/:slug", async (c) => {
  const slug = c.req.param("slug");
  const site = await siteBySlug(c, slug);
  if (!site) return jsonError(c, "Site not found", 404);
  await deleteSite(c, slug);
  return c.json({ success: true });
});

routes.get("/:slug/files", async (c) => {
  const site = await siteBySlug(c, c.req.param("slug"));
  if (!site) return jsonError(c, "Site not found", 404);
  const { results } = await c.env.DB.prepare("SELECT path, size, content_type, binary, updated_at FROM files WHERE site_slug = ? AND version = ? ORDER BY path")
    .bind(site.slug, site.active_version)
    .all();
  return c.json({ success: true, files: (results || []).map((file) => ({ ...file, binary: Boolean(file.binary) })) });
});

routes.get("/:slug/file", async (c) => {
  const site = await siteBySlug(c, c.req.param("slug"));
  if (!site) return jsonError(c, "Site not found", 404);
  let path;
  try {
    path = sanitizePath(c.req.query("path"));
  } catch (error) {
    return jsonError(c, error.message, 400);
  }
  const file = await c.env.DB.prepare("SELECT * FROM files WHERE site_slug = ? AND version = ? AND path = ?")
    .bind(site.slug, site.active_version, path)
    .first();
  if (!file) return jsonError(c, "File not found", 404);
  const draftBuffer = await c.env.STATIC_SITES.get(draftKeyFor(site.slug, path), "arrayBuffer");
  const buffer = draftBuffer || await c.env.STATIC_SITES.get(keyFor(site.slug, site.active_version, path), "arrayBuffer");
  if (!buffer) return jsonError(c, "Stored object not found", 404);
  const bytes = new Uint8Array(buffer);
  const text = isTextContent(path);
  return c.json({
    success: true,
    path,
    encoding: text ? "text" : "base64",
    content: text ? new TextDecoder().decode(bytes) : bytesToBase64(bytes),
    content_type: file.content_type,
    draft: Boolean(draftBuffer),
  });
});

routes.put("/:slug/file", async (c) => {
  const site = await siteBySlug(c, c.req.param("slug"));
  if (!site) return jsonError(c, "Site not found", 404);
  const body = await c.req.json();
  let path;
  try {
    path = sanitizePath(body.path);
  } catch (error) {
    return jsonError(c, error.message, 400);
  }

  const bytes = body.encoding === "base64"
    ? base64ToBytes(String(body.content || ""))
    : new TextEncoder().encode(String(body.content ?? ""));
  if (bytes.byteLength > 10 * 1024 * 1024) return jsonError(c, "File exceeds 10 MB", 400);

  const now = new Date().toISOString();
  const contentType = contentTypeFor(path);
  await c.env.STATIC_SITES.put(draftKeyFor(site.slug, path), bytes, { metadata: { contentType, updatedAt: now } });
  return c.json({ success: true, draft: true, message: "Saved as draft. Publish to create a new live version." });
});

routes.delete("/:slug/file", async (c) => {
  const site = await siteBySlug(c, c.req.param("slug"));
  if (!site) return jsonError(c, "Site not found", 404);
  let path;
  try {
    path = sanitizePath(c.req.query("path"));
  } catch (error) {
    return jsonError(c, error.message, 400);
  }
  await c.env.STATIC_SITES.delete(keyFor(site.slug, site.active_version, path));
  await c.env.DB.prepare("DELETE FROM files WHERE site_slug = ? AND version = ? AND path = ?")
    .bind(site.slug, site.active_version, path)
    .run();
  await refreshSiteCounters(c, site.slug, site.active_version);
  return c.json({ success: true });
});

routes.post("/:slug/upload", async (c) => {
  const slug = c.req.param("slug").toLowerCase();
  if (!validateSlug(slug)) return jsonError(c, "Invalid slug", 400);
  const form = await c.req.formData();
  const archive = form.get("file");
  const uploadedFiles = form.getAll("files").filter(isFileLike);
  const name = String(form.get("name") || form.get("slug") || slug).trim();
  try {
    let files;
    if (isFileLike(archive) && archive.name?.toLowerCase().endsWith(".zip")) {
      files = await extractStaticZip(archive);
    } else {
      let paths = [];
      try {
        paths = JSON.parse(String(form.get("paths") || "[]"));
      } catch {
        return jsonError(c, "Invalid upload paths metadata", 400);
      }
      const directFiles = uploadedFiles.length ? uploadedFiles : [archive].filter(isFileLike);
      files = await extractStaticFiles(directFiles, paths);
    }
    const version = await nextVersion(c.env.DB, slug);
    const result = await writeDeployment(c, { slug, name, version, files });
    return c.json({ success: true, ...result }, 201);
  } catch (error) {
    return jsonError(c, error.message, 400);
  }
});

routes.post("/:slug/rollback", async (c) => {
  const slug = c.req.param("slug");
  const body = await c.req.json();
  const version = Number(body.version);
  const deployment = await c.env.DB.prepare("SELECT * FROM deployments WHERE site_slug = ? AND version = ?").bind(slug, version).first();
  if (!deployment) return jsonError(c, "Deployment version not found", 404);
  const now = new Date().toISOString();
  await c.env.DB.prepare("UPDATE sites SET active_version = ?, file_count = ?, storage_bytes = ?, updated_at = ? WHERE slug = ?")
    .bind(version, deployment.file_count, deployment.storage_bytes, now, slug)
    .run();
  return c.json({ success: true, site: await siteBySlug(c, slug) });
});

routes.post("/:slug/publish", async (c) => {
  const slug = c.req.param("slug");
  try {
    const result = await publishCurrentVersion(c, slug);
    if (!result) return jsonError(c, "Site not found", 404);
    return c.json({ success: true, ...result }, 201);
  } catch (error) {
    return jsonError(c, error.message || "Publish failed", 400);
  }
});

routes.get("/:slug/versions", async (c) => {
  const slug = c.req.param("slug");
  const { results } = await c.env.DB.prepare("SELECT * FROM deployments WHERE site_slug = ? ORDER BY version ASC").bind(slug).all();
  return c.json({ success: true, versions: results || [] });
});

routes.get("/:slug/download", async (c) => {
  const slug = c.req.param("slug");
  const zip = await createZip(c, slug);
  if (!zip) return jsonError(c, "Site not found", 404);
  return new Response(zip, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${slug}.zip"`,
    },
  });
});

async function refreshSiteCounters(c, slug, version) {
  const row = await c.env.DB.prepare("SELECT COUNT(*) as file_count, COALESCE(SUM(size), 0) as storage_bytes FROM files WHERE site_slug = ? AND version = ?")
    .bind(slug, version)
    .first();
  await c.env.DB.prepare("UPDATE sites SET file_count = ?, storage_bytes = ?, updated_at = ? WHERE slug = ?")
    .bind(row?.file_count || 0, row?.storage_bytes || 0, new Date().toISOString(), slug)
    .run();
}

export default routes;
