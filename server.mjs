import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { networkInterfaces } from "node:os";
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { compileStory, visuals } from "./js/story.js";
import { tracks } from "./js/tracks.js";
import { keyForVault, unseal, vault } from "./tools/vault.mjs";

const files = new Map([
  ["/index.html", "text/html"], ["/style.css", "text/css"],
  ["/data/episode.json", "application/json"], ["/data/credits.json", "application/json"],
  ...["main", "story", "engine", "stage", "bgm", "tracks"].map(name => [`/js/${name}.js`, "text/javascript"])
]);
const load = path => readFile(new URL("." + path, import.meta.url));
const story = compileStory(JSON.parse(await load("/data/episode.json")));
const allowed = new Map(visuals(story).map(id => [encodeURIComponent(id), id]));
for (const id of Object.keys(tracks)) allowed.set("music-" + id, "music-" + id);
const hasVault = process.env.GALGAME_ASSET_KEY || existsSync(join(vault, "owner.dpapi"));
const key = hasVault && !process.argv.includes("--preview") ? keyForVault() : null;
const webOrigin = process.env.GALGAME_ORIGIN;
const mobile = process.argv.includes("--mobile");
const prefix = mobile ? "/" + randomBytes(8).toString("hex") : "";
const local = /^(?:192\.168|10\.\d+|172\.(?:1[6-9]|2\d|3[01]))\./;
function mobileAddress() {
  const entries = Object.entries(networkInterfaces()).filter(([name]) => !/vpn|tun|virtual|docker|vmware|wsl|vethernet/i.test(name));
  const addresses = entries.flatMap(([, list]) => list).filter(ip => ip.family === "IPv4" && local.test(ip.address));
  if (!addresses.length) {
    console.error("找不到私人網路。請開啟 Windows 行動熱點讓手機連入，或將兩台裝置接到同一台私人路由器，再啟動 Mobile.cmd。");
    process.exit(1);
  }
  return (addresses.find(ip => ip.address === "192.168.137.1") ?? addresses[0]).address;
}
if (mobile && webOrigin) throw Error("手機區網模式不能同時設定 GALGAME_ORIGIN。");
const address = mobile ? mobileAddress() : "127.0.0.1";
const server = createServer(async (req, res) => {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Content-Security-Policy", "default-src 'self'; media-src blob:; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
  const reject = code => res.writeHead(code).end();
  const host = req.headers.host;
  const validHost = host === `${address}:${port}` || (!mobile && host === `localhost:${port}`);
  if (!validHost && (!webOrigin || webOrigin !== `https://${host}`)) return reject(403);
  if (mobile && !local.test(req.socket.remoteAddress)) return reject(403);
  if (prefix && req.url === prefix) return res.writeHead(302, { Location: prefix + "/" }).end();
  if (!req.url.startsWith(prefix + "/")) return reject(404);
  const route = req.url.slice(prefix.length);
  const path = route === "/" ? "/index.html" : route;
  try {
    if (req.method === "GET" && files.has(path)) {
      const file = await load(path);
      if (key && path === "/data/episode.json") res.setHeader("X-Game-Art", "1");
      return res.writeHead(200, { "Content-Type": files.get(path), "Content-Length": file.length }).end(file);
    }
    if (!key || req.method !== "POST" || path !== "/stage") return reject(404);
    if (req.headers.origin !== (webOrigin || `http://${host}`)) return reject(403);
    const id = allowed.get(req.headers["x-scene"]);
    if (!id) return reject(404);
    const bytes = await readFile(join(vault, "scenes", id + ".bin"));
    const clip = unseal(key, id, bytes);
    res.writeHead(200, { "Content-Type": "application/octet-stream", "Content-Length": clip.length }).end(clip);
  } catch (error) {
    console.error("讀取遊戲資料失敗", error.message);
    reject(500);
  }
});

let port = Number(process.env.PORT || 5500);
const listen = () => server.listen(port, address);
server.on("error", error => {
  if (error.code !== "EADDRINUSE" || process.env.PORT || port >= 5510) throw error;
  port++;
  listen();
});
server.on("listening", () => {
  port = server.address().port;
  const url = webOrigin || `http://${address}:${port}${prefix}/`;
  if (mobile) console.log("請讓手機連上同一個私人網路，在瀏覽器輸入下方完整網址，請勿公開轉貼。");
  console.log(`${key ? "完整遊戲" : "文字預覽"}已啟動  ${url}   關閉視窗或按 Ctrl+C 停止。`);
  if (process.argv.includes("--open") && process.platform === "win32" && !webOrigin && !mobile) {
    execFile("explorer.exe", [url]);
  }
});
listen();
