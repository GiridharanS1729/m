export const keyFor = (slug, version, path) => `sites:${slug}:v${version}:${path}`;
export const draftKeyFor = (slug, path) => `drafts:${slug}:${path}`;

export async function deletePrefix(kv, prefix) {
  let cursor;
  do {
    const result = await kv.list({ prefix, cursor });
    await Promise.all(result.keys.map((key) => kv.delete(key.name)));
    cursor = result.list_complete ? undefined : result.cursor;
  } while (cursor);
}

export function bytesToBase64(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

export function base64ToBytes(value) {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
