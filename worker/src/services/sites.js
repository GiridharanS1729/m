import { zipSync, strToU8 } from "fflate";
import { contentTypeFor, isTextContent } from "../utils/mime.js";
import { publicUrl } from "../utils/http.js";
import { deletePrefix, draftKeyFor, keyFor } from "./storage.js";

export async function listSites(c) {
  const { results } = await c.env.DB.prepare("SELECT * FROM sites ORDER BY updated_at DESC").all();
  const stats = await statsFor(c.env.DB);
  return {
    sites: (results || []).map((site) => ({ ...site, public_url: publicUrl(c, site.slug) })),
    stats,
  };
}

export async function statsFor(db) {
  const siteRow = await db.prepare("SELECT COUNT(*) as totalSites, COALESCE(SUM(storage_bytes), 0) as storageBytes, COALESCE(SUM(file_count), 0) as totalFiles FROM sites").first();
  const deploymentRow = await db.prepare("SELECT COUNT(*) as totalDeployments FROM deployments").first();
  return {
    totalSites: siteRow?.totalSites || 0,
    storageBytes: siteRow?.storageBytes || 0,
    totalFiles: siteRow?.totalFiles || 0,
    totalDeployments: deploymentRow?.totalDeployments || 0,
  };
}

export async function siteBySlug(c, slug) {
  const site = await c.env.DB.prepare("SELECT * FROM sites WHERE slug = ?").bind(slug).first();
  return site ? { ...site, public_url: publicUrl(c, site.slug) } : null;
}

export async function nextVersion(db, slug) {
  const row = await db.prepare("SELECT COALESCE(MAX(version), 0) + 1 as version FROM deployments WHERE site_slug = ?").bind(slug).first();
  return row?.version || 1;
}

export async function writeDeployment(c, { slug, name, version, files }) {
  const now = new Date().toISOString();
  const storageBytes = files.reduce((sum, file) => sum + file.bytes.byteLength, 0);

  await Promise.all(files.map((file) => c.env.STATIC_SITES.put(keyFor(slug, version, file.path), file.bytes, {
    metadata: { contentType: file.contentType },
  })));

  await c.env.DB.batch([
    c.env.DB.prepare(`INSERT INTO sites (slug, name, active_version, status, file_count, storage_bytes, created_at, updated_at)
      VALUES (?, ?, ?, 'active', ?, ?, ?, ?)
      ON CONFLICT(slug) DO UPDATE SET name = excluded.name, active_version = excluded.active_version,
      status = 'active', file_count = excluded.file_count, storage_bytes = excluded.storage_bytes, updated_at = excluded.updated_at`)
      .bind(slug, name || slug, version, files.length, storageBytes, now, now),
    c.env.DB.prepare("INSERT INTO deployments (id, site_slug, version, file_count, storage_bytes, created_at) VALUES (?, ?, ?, ?, ?, ?)")
      .bind(crypto.randomUUID(), slug, version, files.length, storageBytes, now),
    ...files.map((file) => c.env.DB.prepare("INSERT INTO files (id, site_slug, version, path, size, content_type, binary, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(crypto.randomUUID(), slug, version, file.path, file.bytes.byteLength, file.contentType, file.binary ? 1 : 0, now)),
  ]);

  return {
    site: await siteBySlug(c, slug),
    deployment: { version, file_count: files.length, storage_bytes: storageBytes, created_at: now },
  };
}

export async function publishCurrentVersion(c, slug) {
  const site = await siteBySlug(c, slug);
  if (!site) return null;

  const { results } = await c.env.DB.prepare("SELECT path, size, content_type, binary FROM files WHERE site_slug = ? AND version = ? ORDER BY path")
    .bind(slug, site.active_version)
    .all();
  const files = results || [];
  if (!files.length) throw new Error("No files available to publish");

  const version = await nextVersion(c.env.DB, slug);
  const now = new Date().toISOString();
  let storageBytes = 0;
  const statements = [
    c.env.DB.prepare("INSERT INTO deployments (id, site_slug, version, file_count, storage_bytes, created_at) VALUES (?, ?, ?, ?, ?, ?)"),
  ];

  const copiedFiles = [];
  for (const file of files) {
    const sourceKey = keyFor(slug, site.active_version, file.path);
    const draftBytes = await c.env.STATIC_SITES.get(draftKeyFor(slug, file.path), "arrayBuffer");
    const bytes = draftBytes || await c.env.STATIC_SITES.get(sourceKey, "arrayBuffer");
    if (!bytes) throw new Error(`Missing stored object: ${file.path}`);
    const byteArray = new Uint8Array(bytes);
    storageBytes += byteArray.byteLength;
    await c.env.STATIC_SITES.put(keyFor(slug, version, file.path), byteArray, {
      metadata: { contentType: file.content_type },
    });
    copiedFiles.push({ ...file, size: byteArray.byteLength });
  }

  await c.env.DB.batch([
    statements[0].bind(crypto.randomUUID(), slug, version, copiedFiles.length, storageBytes, now),
    ...copiedFiles.map((file) => c.env.DB.prepare("INSERT INTO files (id, site_slug, version, path, size, content_type, binary, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(crypto.randomUUID(), slug, version, file.path, file.size, file.content_type, file.binary, now)),
    c.env.DB.prepare("UPDATE sites SET active_version = ?, file_count = ?, storage_bytes = ?, updated_at = ?, status = 'active' WHERE slug = ?")
      .bind(version, copiedFiles.length, storageBytes, now, slug),
  ]);
  await deletePrefix(c.env.STATIC_SITES, `drafts:${slug}:`);

  return {
    site: await siteBySlug(c, slug),
    deployment: { version, file_count: copiedFiles.length, storage_bytes: storageBytes, created_at: now },
  };
}

export async function deleteSite(c, slug) {
  await deletePrefix(c.env.STATIC_SITES, `sites:${slug}:`);
  await c.env.DB.batch([
    c.env.DB.prepare("DELETE FROM files WHERE site_slug = ?").bind(slug),
    c.env.DB.prepare("DELETE FROM deployments WHERE site_slug = ?").bind(slug),
    c.env.DB.prepare("DELETE FROM sites WHERE slug = ?").bind(slug),
  ]);
}

export async function createZip(c, slug) {
  const site = await siteBySlug(c, slug);
  if (!site) return null;
  const { results } = await c.env.DB.prepare("SELECT path FROM files WHERE site_slug = ? AND version = ? ORDER BY path").bind(slug, site.active_version).all();
  const zipFiles = {};
  await Promise.all((results || []).map(async (file) => {
    const bytes = new Uint8Array(await c.env.STATIC_SITES.get(keyFor(slug, site.active_version, file.path), "arrayBuffer"));
    zipFiles[file.path] = bytes;
  }));
  if (!zipFiles["README.txt"]) zipFiles["README.txt"] = strToU8(`Downloaded from Static Harbor: ${slug}\n`);
  return zipSync(zipFiles);
}

export function toFileRecord(path, bytes) {
  return {
    path,
    bytes,
    contentType: contentTypeFor(path),
    binary: !isTextContent(path),
  };
}
