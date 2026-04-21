let initialized = false;

export async function ensureSchema(db) {
  if (initialized) return;
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS sites (
      slug TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      active_version INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'active',
      file_count INTEGER NOT NULL DEFAULT 0,
      storage_bytes INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS deployments (
      id TEXT PRIMARY KEY,
      site_slug TEXT NOT NULL,
      version INTEGER NOT NULL,
      file_count INTEGER NOT NULL,
      storage_bytes INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY(site_slug) REFERENCES sites(slug)
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS files (
      id TEXT PRIMARY KEY,
      site_slug TEXT NOT NULL,
      version INTEGER NOT NULL,
      path TEXT NOT NULL,
      size INTEGER NOT NULL,
      content_type TEXT NOT NULL,
      binary INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL,
      UNIQUE(site_slug, version, path)
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS analytics_events (
      id TEXT PRIMARY KEY,
      site_slug TEXT NOT NULL,
      path TEXT NOT NULL,
      method TEXT NOT NULL,
      status INTEGER NOT NULL,
      content_type TEXT,
      browser TEXT,
      country TEXT,
      referrer_host TEXT,
      hostname TEXT,
      device TEXT,
      os TEXT,
      visitor_key TEXT,
      duration_ms INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    )`),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_analytics_site_created ON analytics_events(site_slug, created_at)"),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_analytics_site_path ON analytics_events(site_slug, path)"),
  ]);
  await addColumnIfMissing(db, "analytics_events", "hostname", "TEXT");
  await addColumnIfMissing(db, "analytics_events", "device", "TEXT");
  await addColumnIfMissing(db, "analytics_events", "os", "TEXT");
  await addColumnIfMissing(db, "analytics_events", "visitor_key", "TEXT");
  initialized = true;
}

async function addColumnIfMissing(db, table, column, type) {
  try {
    await db.prepare(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`).run();
  } catch (error) {
    if (!String(error?.message || "").toLowerCase().includes("duplicate column")) {
      console.warn(`[db] Could not add ${table}.${column}`, error?.message);
    }
  }
}
