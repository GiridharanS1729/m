import { Hono } from "hono";
import { analyticsSummary } from "../services/analytics.js";
import { jsonError } from "../utils/http.js";

const analytics = new Hono();

analytics.get("/", async (c) => {
  const slug = String(c.req.query("slug") || "").trim();
  const now = new Date();
  const from = c.req.query("from")
    ? new Date(c.req.query("from"))
    : new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const to = c.req.query("to") ? new Date(c.req.query("to")) : now;
  const spanMs = Math.max(0, to.getTime() - from.getTime());
  const bucket = spanMs <= 48 * 60 * 60 * 1000 ? "hour" : "day";

  try {
    return c.json({
      success: true,
      range: { from: from.toISOString(), to: to.toISOString(), bucket },
      slug: slug || null,
      analytics: await analyticsSummary(c.env.DB, { slug, from: from.toISOString(), to: to.toISOString(), bucket }),
    });
  } catch (error) {
    console.error("[analytics] Summary failed", {
      message: error?.message,
      stack: error?.stack,
    });
    return jsonError(c, "Unable to load analytics", 500);
  }
});

export default analytics;
