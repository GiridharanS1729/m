import { verify } from "hono/jwt";
import { requireSecret } from "../utils/env.js";
import { jsonError } from "../utils/http.js";

function safeTokenPreview(token) {
  if (!token) return "";
  if (token.length <= 24) return token;
  return `${token.slice(0, 16)}...${token.slice(-8)}`;
}

function getBearerToken(c) {
  const header = c.req.header("Authorization") || c.req.header("authorization") || "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  return {
    header,
    token: match ? match[1].trim() : "",
  };
}

export async function authMiddleware(c, next) {
  const secret = requireSecret(c, "JWT_SECRET");
  if (!secret) return jsonError(c, "Authentication is not configured", 500);

  const { header, token } = getBearerToken(c);

  console.log("[auth] Request", {
    method: c.req.method,
    path: new URL(c.req.url).pathname,
  });
  console.log("[auth] Authorization header", header ? `${header.slice(0, 32)}...` : "<missing>");
  console.log("[auth] Token extracted", {
    present: Boolean(token),
    length: token.length,
    preview: safeTokenPreview(token),
  });

  if (!token) {
    console.warn("[auth] Bearer token missing or malformed");
    return jsonError(c, "Missing bearer token", 401);
  }

  try {
    const payload = await verify(token, secret, "HS256");
    c.set("jwtPayload", payload);
    c.set("user", payload);

    console.log("[auth] JWT verification result", {
      success: true,
      algorithm: "HS256",
      secretConfigured: Boolean(secret),
      secretLength: secret.length,
    });
    console.log("[auth] Decoded JWT payload", payload);

    await next();
  } catch (error) {
    console.error("[auth] JWT verification result", {
      success: false,
      algorithm: "HS256",
      secretConfigured: Boolean(secret),
      secretLength: secret.length,
    });
    console.error("[auth] JWT verification error", {
      name: error?.name,
      message: error?.message,
      stack: error?.stack,
    });

    return jsonError(c, "Invalid or expired token", 401);
  }
}

export const requireAuth = authMiddleware;

export function currentUser(c) {
  return c.get("jwtPayload") || c.get("user") || {};
}
