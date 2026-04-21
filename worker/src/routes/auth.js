import { Hono } from "hono";
import { sign } from "hono/jwt";
import { authMiddleware, currentUser } from "../middleware/auth.js";
import { assertAuthSecrets } from "../utils/env.js";
import { jsonError } from "../utils/http.js";

const auth = new Hono();

auth.post("/login", async (c) => {
  try {
    const secretError = assertAuthSecrets(c);
    if (secretError) return secretError;

    let body;
    try {
      body = await c.req.json();
    } catch (error) {
      console.warn("[auth] Login JSON parse failed", {
        message: error?.message,
      });
      return jsonError(c, "Invalid JSON body", 400);
    }

    console.log("[auth] Login request body", {
      username: body?.username,
      passwordPresent: Boolean(body?.password),
    });

    const username = String(body.username || "").trim();
    const password = String(body.password || "");

    if (!username || !password) {
      return jsonError(c, "Username and password are required", 400);
    }

    if (username !== c.env.ADMIN_USER || password !== c.env.ADMIN_PASS) {
      console.warn("[auth] Login failed: invalid credentials", { username });
      return jsonError(c, "Invalid credentials", 401);
    }

    const now = Math.floor(Date.now() / 1000);
    const payload = {
      sub: username,
      username,
      role: "admin",
      exp: now + 60 * 60 * 24,
    };

    const token = await sign(payload, c.env.JWT_SECRET, "HS256");

    console.log("[auth] JWT signing", {
      success: true,
      algorithm: "HS256",
      username,
      payload,
      secretConfigured: Boolean(c.env.JWT_SECRET),
      secretLength: c.env.JWT_SECRET.length,
    });

    return c.json({
      success: true,
      token,
      user: { username, role: "admin" },
    });
  } catch (error) {
    console.error("[auth] Login caught error", {
      name: error?.name,
      message: error?.message,
      stack: error?.stack,
    });
    return jsonError(c, "Login failed", 500);
  }
});

auth.get("/me", authMiddleware, (c) => {
  return c.json({
    success: true,
    user: currentUser(c),
  });
});

export default auth;
