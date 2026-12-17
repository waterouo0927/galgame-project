import { readFileSync, mkdirSync, writeFileSync, copyFileSync, existsSync } from "node:fs";
import { compileStory, scenes } from "../js/story.js";
import { tracks } from "../js/tracks.js";

const paths = [
  "index.html", "style.css", "data/episode.json", "data/credits.json",
  ...["main", "story", "engine", "stage", "bgm", "tracks"].map(name => "js/" + name + ".js")
];
const files = Object.fromEntries(paths.map(path => ["/" + path, readFileSync(path, "utf8")]));
const story = compileStory(JSON.parse(files["/data/episode.json"]));
const ids = [...scenes(story), ...Object.keys(tracks).map(name => "music-" + name)];
const worker = readFileSync("tools/cloud-worker.js", "utf8");
mkdirSync("dist/server", {recursive:true});
if (existsSync(".openai/hosting.json")) {
  mkdirSync("dist/.openai", {recursive:true});
  copyFileSync(".openai/hosting.json", "dist/.openai/hosting.json");
}
writeFileSync("dist/server/index.js", [
  "const files = " + JSON.stringify(files) + ";",
  "const ids = new Set(" + JSON.stringify(ids) + ");",
  worker
].join("\n"));
console.log(paths.length + " web files, " + ids.length + " media entries");
