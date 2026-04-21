function browserFromUserAgent(userAgent = "") {
  const ua = userAgent.toLowerCase();
  if (ua.includes("edg/")) return "Edge";
  if (ua.includes("opr/") || ua.includes("opera")) return "Opera";
  if (ua.includes("chrome/") || ua.includes("crios/")) return "Chrome";
  if (ua.includes("firefox/") || ua.includes("fxios/")) return "Firefox";
  if (ua.includes("safari/")) return "Safari";
  if (ua.includes("bot") || ua.includes("crawler") || ua.includes("spider")) return "Bot";
  return "Unknown";
}

function deviceFromUserAgent(userAgent = "") {
  const ua = userAgent.toLowerCase();
  if (ua.includes("ipad") || ua.includes("tablet")) return "Tablet";
  if (ua.includes("mobile") || ua.includes("iphone") || ua.includes("android")) return "Mobile";
  if (ua.includes("bot") || ua.includes("crawler") || ua.includes("spider")) return "Bot";
  return "Desktop";
}

function osFromUserAgent(userAgent = "") {
  const ua = userAgent.toLowerCase();
  if (ua.includes("windows")) return "Windows";
  if (ua.includes("iphone") || ua.includes("ipad") || ua.includes("ios")) return "iOS";
  if (ua.includes("android")) return "Android";
  if (ua.includes("mac os") || ua.includes("macintosh")) return "macOS";
  if (ua.includes("linux")) return "Linux";
  return "Unknown";
}

function referrerHost(referrer = "") {
  if (!referrer) return "Direct";
  try {
    return new URL(referrer).host || "Direct";
  } catch {
    return "Unknown";
  }
}

async function visitorKey(c, slug, userAgent) {
  const ip = c.req.header("CF-Connecting-IP") || c.req.header("X-Forwarded-For") || "unknown";
  const day = new Date().toISOString().slice(0, 10);
  const input = `${slug}:${day}:${ip}:${userAgent}`;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function recordAnalytics(c, event) {
  const userAgent = c.req.header("User-Agent") || "";
  const referrer = c.req.header("Referer") || c.req.header("Referrer") || "";
  const country = c.req.raw.cf?.country || "Unknown";
  const hostname = new URL(c.req.url).host;

  c.executionCtx.waitUntil((async () => {
    const key = await visitorKey(c, event.slug, userAgent);
    await c.env.DB.prepare(`INSERT INTO analytics_events
      (id, site_slug, path, method, status, content_type, browser, country, referrer_host, hostname, device, os, visitor_key, duration_ms, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(
        crypto.randomUUID(),
        event.slug,
        event.path,
        c.req.method,
        event.status,
        event.contentType || "",
        browserFromUserAgent(userAgent),
        country,
        referrerHost(referrer),
        hostname,
        deviceFromUserAgent(userAgent),
        osFromUserAgent(userAgent),
        key,
        Math.max(0, Math.round(event.durationMs || 0)),
        new Date().toISOString()
      )
      .run();
  })().catch((error) => {
    console.error("[analytics] Failed to record event", {
      slug: event.slug,
      path: event.path,
      message: error?.message,
    });
  }));
}

function rangeWhere({ slug, from, to }) {
  const clauses = ["created_at >= ?", "created_at <= ?"];
  const params = [from, to];
  if (slug) {
    clauses.push("site_slug = ?");
    params.push(slug);
  }
  return { where: clauses.join(" AND "), params };
}

async function all(db, sql, params) {
  const result = await db.prepare(sql).bind(...params).all();
  return result.results || [];
}

export async function analyticsSummary(db, { slug = "", from, to, bucket = "day" }) {
  const { where, params } = rangeWhere({ slug, from, to });
  const bucketExpr = bucket === "hour" ? "substr(created_at, 1, 13)" : "substr(created_at, 1, 10)";

  const overview = await db.prepare(`SELECT
      COUNT(*) as page_views,
      COUNT(DISTINCT COALESCE(visitor_key, id)) as visitors,
      COUNT(DISTINCT site_slug) as active_sites,
      COALESCE(AVG(duration_ms), 0) as avg_duration_ms
    FROM analytics_events
    WHERE ${where}`).bind(...params).first();

  const bounce = await db.prepare(`SELECT COUNT(*) as bounces FROM (
      SELECT COALESCE(visitor_key, id) as visitor, COUNT(*) as hits
      FROM analytics_events
      WHERE ${where}
      GROUP BY visitor
      HAVING hits = 1
    )`).bind(...params).first();

  const visitors = overview?.visitors || 0;
  const bounceRate = visitors ? Math.round(((bounce?.bounces || 0) / visitors) * 100) : 0;

  const timeline = await all(db, `SELECT ${bucketExpr} as bucket, COUNT(*) as page_views, COUNT(DISTINCT COALESCE(visitor_key, id)) as visitors
    FROM analytics_events WHERE ${where} GROUP BY bucket ORDER BY bucket ASC`, params);

  const paths = await all(db, `SELECT path, COUNT(*) as visitors, COALESCE(AVG(duration_ms), 0) as avg_duration_ms
    FROM analytics_events WHERE ${where} GROUP BY path ORDER BY visitors DESC LIMIT 12`, params);
  const hostnames = await all(db, `SELECT hostname, COUNT(*) as visitors
    FROM analytics_events WHERE ${where} GROUP BY hostname ORDER BY visitors DESC LIMIT 12`, params);
  const browsers = await all(db, `SELECT browser, COUNT(*) as visitors
    FROM analytics_events WHERE ${where} GROUP BY browser ORDER BY visitors DESC LIMIT 10`, params);
  const referrers = await all(db, `SELECT referrer_host, COUNT(*) as visitors
    FROM analytics_events WHERE ${where} GROUP BY referrer_host ORDER BY visitors DESC LIMIT 10`, params);
  const countries = await all(db, `SELECT country, COUNT(*) as visitors
    FROM analytics_events WHERE ${where} GROUP BY country ORDER BY visitors DESC LIMIT 10`, params);
  const devices = await all(db, `SELECT device, COUNT(*) as visitors
    FROM analytics_events WHERE ${where} GROUP BY device ORDER BY visitors DESC LIMIT 10`, params);
  const operatingSystems = await all(db, `SELECT os, COUNT(*) as visitors
    FROM analytics_events WHERE ${where} GROUP BY os ORDER BY visitors DESC LIMIT 10`, params);

  return {
    overview: {
      visitors,
      page_views: overview?.page_views || 0,
      active_sites: overview?.active_sites || 0,
      bounce_rate: bounceRate,
      avg_duration_ms: Math.round(overview?.avg_duration_ms || 0),
    },
    timeline,
    paths,
    routes: paths,
    hostnames,
    browsers,
    referrers,
    countries,
    devices,
    operating_systems: operatingSystems,
  };
}
