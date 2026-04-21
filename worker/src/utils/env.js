import { jsonError } from "./http.js";

export function requireSecret(c, name) {
  const value = c.env[name];
  if (!value) {
    console.error(`[auth] Missing required Worker secret: ${name}`);
    return null;
  }
  return value;
}

export function assertAuthSecrets(c) {
  const missing = ["JWT_SECRET", "ADMIN_USER", "ADMIN_PASS"].filter((name) => !c.env[name]);
  if (missing.length) {
    console.error(`[auth] Missing Worker secrets: ${missing.join(", ")}`);
    return jsonError(c, "Authentication is not configured", 500);
  }
  return null;
}
