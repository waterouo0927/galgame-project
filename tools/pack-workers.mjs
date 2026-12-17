import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { createCipheriv, randomBytes } from "node:crypto";
import { keyForVault, vault, unseal } from "./vault.mjs";
import { compileStory, visuals } from "../js/story.js";
import { still } from "./still.mjs";
import { tracks } from "../js/tracks.js";
import "./build-cloud.mjs";

const local = keyForVault();
const key = keyForVault(true, "workers.dpapi");
const story = compileStory(JSON.parse(readFileSync("data/episode.json", "utf8")));
const ids = [...visuals(story), ...Object.keys(tracks).map(name => "music-" + name)];
const folder = "dist/client/media";
mkdirSync(folder, { recursive: true });
for (const id of ids) {
  if (id.startsWith("still-")) {
    const scene = id.slice(6);
    const clip = unseal(local, scene, readFileSync(join(vault, "scenes", scene + ".bin")));
    writeFileSync(join(vault, "scenes", id + ".bin"), still(local, scene, clip));
  }
  let bytes = unseal(local, id, readFileSync(join(vault, "scenes", id + ".bin")));
  if (id.startsWith("music-")) {
    bytes = execFileSync(process.env.FFMPEG_PATH || "ffmpeg", [
      "-nostdin", "-loglevel", "error", "-i", "pipe:0", "-map_metadata", "-1", "-vn",
      "-c:a", "libmp3lame", "-b:a", "112k", "-f", "mp3", "pipe:1"
    ], { input: bytes, windowsHide: true, maxBuffer: 5000000 });
  }
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from("after-school/online/" + id));
  writeFileSync(join(folder, id + ".bin"), Buffer.concat([iv, cipher.update(bytes), cipher.final(), cipher.getAuthTag()]));
}
