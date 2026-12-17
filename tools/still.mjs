import { execFileSync } from "node:child_process";
import { seal } from "./vault.mjs";

export function still(key, scene, clip, ffmpeg = process.env.FFMPEG_PATH || "ffmpeg") {
  const image = execFileSync(ffmpeg, [
    "-nostdin", "-v", "error", "-i", "pipe:0",
    "-vf", "select=eq(n\\," + (scene.endsWith("-走近") ? 70 : 0) + "),scale=1440:-2",
    "-c:v", "libwebp", "-quality", "88", "-f", "webp", "pipe:1"
  ], { input: clip, windowsHide: true, maxBuffer: 4000000 });
  if (image.toString("ascii", 8, 12) !== "WEBP") throw Error(scene);
  return seal(key, "still-" + scene, image);
}
