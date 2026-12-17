import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { compileStory, scenes } from "../js/story.js";
import { keyForVault, seal, unseal, vault } from "./vault.mjs";
import { still } from "./still.mjs";

const source = resolve(process.argv.slice(2).find(arg => arg !== "--missing") || join(homedir(), "Downloads"));
const bundled = join(process.env.ProgramFiles || "", "Shutter Encoder/app/Library/ffmpeg.exe");
const ffmpeg = process.env.FFMPEG_PATH || (existsSync(bundled) ? bundled : "ffmpeg");
const story = compileStory(JSON.parse(readFileSync(new URL("../data/episode.json", import.meta.url))));
const locations = {
  校門: "學校門口前", 花圃: "學校門口前花圃", 小路: "回家柏油小路上",
  玄關: "家裡（玄關與走廊）", 房間: "家中房間", 客廳: "家中客廳"
};
const faces = { 微笑: 1, 緊張: 2, 開心: 3, 驚訝: 4, 苦笑: 5 };

function render(scene) {
  const cover = scene === "封面";
  const [place, face, cue] = cover ? ["校門", "微笑"] : scene.split("-");
  if (!Object.hasOwn(locations, place) || !Object.hasOwn(faces, face) || /[\\/]/.test(scene)) throw Error(`未知畫面 ${scene}`);
  const background = join(source, locations[place] + ".png");
  const portrait = join(source, faces[face] + ".png");
  const codec = readFileSync(background).toString("ascii", 8, 12) === "WEBP" ? "webp" : "png";
  const shade = cue === "暗" ? ",colorchannelmixer=rr=0.63:gg=0.65:bb=0.69" : "";
  const movement = {
    遲疑: "-86*exp(-2.4*t)*sin(10*PI*t/3)",
    走近: "150*exp(-6*t)*cos(6*t)",
    退步: "95*exp(-4*t)*sin(8*t)"
  }[cue];
  const frames = cover ? 1 : movement ? 73 : 25;
  const x = cover ? "18" : movement ? `round(530+(${movement}))` : "530";
  const y = cover ? "48" : "238-if(lt(t,0.2),15,8)*pow(sin(5*PI*min(t,0.4)),2)";
  const filter = [
    `[0:v]scale=1920:1080:flags=lanczos,gblur=sigma=1.12,format=rgba,loop=${frames - 1}:1:0,setpts=N/(60*TB)[bg]`,
    `[1:v]crop=1495:1660:0:0,scale=${cover ? 1088 : 928}:-1:flags=lanczos,format=rgba${shade}[girl]`,
    `[bg][girl]overlay=x='${x}':y='${y}':format=rgb,format=yuv420p`
  ].join(";");
  return execFileSync(ffmpeg, [
    "-v", "error", "-nostdin", "-c:v", codec, "-framerate", "60", "-i", background,
    "-framerate", "60", "-i", portrait, "-filter_complex_threads", "2", "-filter_complex", filter,
    "-an", "-map_metadata", "-1", "-frames:v", String(frames), "-c:v", "libx264",
    "-threads", "4", "-preset", "fast", "-crf", "15", "-bf", "0",
    "-movflags", "+frag_keyframe+empty_moov+default_base_moof", "-f", "mp4", "pipe:1"
  ], { maxBuffer: 8 * 1024 * 1024, windowsHide: true });
}

const key = keyForVault(true);
const target = join(vault, "scenes");
const missingOnly = process.argv.includes("--missing");
mkdirSync(target, { recursive: true });
for (const scene of scenes(story)) {
  const file = join(target, scene + ".bin");
  const poster = join(target, "still-" + scene + ".bin");
  if (missingOnly && existsSync(file)) {
    if (!existsSync(poster)) writeFileSync(poster, still(key, scene, unseal(key, scene, readFileSync(file)), ffmpeg));
    continue;
  }
  const clip = render(scene);
  const bytes = seal(key, scene, clip);
  writeFileSync(poster, still(key, scene, clip, ffmpeg));
  writeFileSync(file + ".tmp", bytes);
  renameSync(file + ".tmp", file);
  console.log(scene, Math.round(bytes.length / 1024), "KiB");
}
