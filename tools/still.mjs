import { execFileSync } from "node:child_process";
import { seal } from "./vault.mjs";

export function still(key, scene, clip, ffmpeg = process.env.FFMPEG_PATH || "ffmpeg") {
  const image = execFileSync(ffmpeg, [
    "-nostdin", "-v", "error", "-i", "pipe:0",
    "-vf", "select=eq(n\\," + (scene.endsWith("-走近") ? 70 : 0) + "),format=bgra",
    "-c:v", "libwebp", "-lossless", "1", "-compression_level", "2", "-f", "webp", "pipe:1"
  ], { input: clip, windowsHide: true, maxBuffer: 12000000 });
  if (image.toString("ascii", 12, 16) !== "VP8L") throw Error(scene);
  return seal(key, "still-" + scene, image);
}
