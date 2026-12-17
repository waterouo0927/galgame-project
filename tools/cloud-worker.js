const types = { html: "text/html", css: "text/css", js: "text/javascript", json: "application/json" };
const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Referrer-Policy": "no-referrer",
  "Content-Security-Policy": "default-src 'self'; media-src blob:; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; form-action 'none'"
};
const error = status => new Response(null, { status, headers });
const encode = text => new TextEncoder().encode(text);

async function decrypt(env, id, data) {
  const raw = Uint8Array.from(env.VN_MEDIA_KEY.match(/../g), pair => parseInt(pair, 16));
  const key = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["decrypt"]);
  return crypto.subtle.decrypt({
    name: "AES-GCM",
    iv: data.slice(0, 12),
    additionalData: encode("after-school/online/" + id)
  }, key, data.slice(12));
}

async function media(request, env, url) {
  const id = decodeURIComponent(request.headers.get("X-Scene") ?? "");
  if (!ids.has(id)) return error(404);
  const path = "/media/" + encodeURIComponent(id) + ".bin";
  if (request.method !== "POST") return error(405);
  if (request.headers.get("Origin") !== url.origin) return error(403);
  const site = request.headers.get("Sec-Fetch-Site");
  if (site && site !== "same-origin") return error(403);
  const object = await env.ASSETS.fetch(new URL(path, url).href);
  if (!object.ok) return error(404);
  const clip = await decrypt(env, id, await object.arrayBuffer());
  return new Response(clip, { headers: { ...headers, "Content-Type": "application/octet-stream" } });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname === "/" ? "/index.html" : url.pathname;
    if (path === "/stage") {
      try { return await media(request, env, url); }
      catch { return error(500); }
    }
    if (!Object.hasOwn(files, path) || !["GET", "HEAD"].includes(request.method)) return error(404);
    const response = new Response(request.method === "HEAD" ? null : files[path], {
      headers: { ...headers, "Content-Type": types[path.split(".").pop()] + "; charset=utf-8" }
    });
    if (path === "/data/episode.json" && env.VN_MEDIA_KEY && env.ASSETS) response.headers.set("X-Game-Art", "1");
    return response;
  }
};
