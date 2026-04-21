export function jsonError(c, message, status = 400, details) {
  const body = details === undefined
    ? { success: false, message }
    : { success: false, message, details };
  return c.json(body, status);
}

export function publicUrl(c, slug) {
  const configured = c.env.PUBLIC_BASE_URL || new URL(c.req.url).origin;
  return `${configured.replace(/\/$/, "")}/${slug}`;
}
