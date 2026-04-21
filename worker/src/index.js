import { Hono } from "hono";
import { cors } from "hono/cors";
import auth from "./routes/auth.js";
import sites from "./routes/sites.js";
import analytics from "./routes/analytics.js";
import { authMiddleware } from "./middleware/auth.js";
import { serveStaticSite, serveStaticVersion } from "./routes/public.js";
import { ensureSchema } from "./services/db.js";
import { jsonError } from "./utils/http.js";

const app = new Hono();
const protectedApi = new Hono();

app.onError((error, c) => {
  console.error("[worker] Unhandled error", {
    method: c.req.method,
    path: new URL(c.req.url).pathname,
    name: error?.name,
    message: error?.message,
    stack: error?.stack,
  });
  return jsonError(c, "Internal server error", 500);
});

app.notFound((c) => {
  const path = new URL(c.req.url).pathname;
  if (path.startsWith("/api/")) {
    return jsonError(c, "Route not found", 404);
  }
  return c.text("Not found", 404);
});

app.use("*", cors({
  origin: (origin) => {
    const allowed = new Set([
      "http://localhost:5173",
      "http://127.0.0.1:5173",
    ]);
    if (!origin || allowed.has(origin)) return origin || "http://localhost:5173";
    return origin;
  },
  allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowHeaders: ["Authorization", "Content-Type"],
  exposeHeaders: ["Content-Disposition"],
  credentials: false,
  maxAge: 86400,
}));

app.route("/api/auth", auth);

protectedApi.use("*", authMiddleware);
protectedApi.use("*", async (c, next) => {
  try {
    await ensureSchema(c.env.DB);
    await next();
  } catch (error) {
    console.error("[worker] D1 schema initialization failed", {
      name: error?.name,
      message: error?.message,
      stack: error?.stack,
    });
    return jsonError(c, "Storage metadata database is unavailable", 503);
  }
});
protectedApi.route("/sites", sites);
protectedApi.route("/analytics", analytics);
protectedApi.all("/files", (c) => jsonError(c, "Files API is scoped under /api/sites/:slug/file", 404));
protectedApi.all("/files/*", (c) => jsonError(c, "Files API is scoped under /api/sites/:slug/file", 404));
protectedApi.all("/deployments", (c) => jsonError(c, "Deployments API is scoped under /api/sites/:slug", 404));
protectedApi.all("/deployments/*", (c) => jsonError(c, "Deployments API is scoped under /api/sites/:slug", 404));
protectedApi.all("/settings", (c) => jsonError(c, "Settings API is not configured", 404));
protectedApi.all("/settings/*", (c) => jsonError(c, "Settings API is not configured", 404));
protectedApi.get("/protected/ping", (c) => c.json({ success: true, user: c.get("jwtPayload") }));

app.route("/api", protectedApi);

app.get("/", (c) => {
  return c.json({
    success: true,
    message: "Static Harbor API running",
  });
});

app.get("/:slug/_versions/:version/*", serveStaticVersion);
app.get("/:slug/_versions/:version", serveStaticVersion);
app.get("/:slug/*", serveStaticSite);
app.get("/:slug", serveStaticSite);

export default app;
