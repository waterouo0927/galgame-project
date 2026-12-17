import { readFileSync, writeFileSync, renameSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { tracks } from "../js/tracks.js";
import { keyForVault, seal, unseal, vault } from "./vault.mjs";

const folder = process.argv[2] || join(homedir(), "Downloads");
const key = keyForVault();
for (const [name, track] of Object.entries(tracks)) {
  const id = "music-" + name;
  const bytes = readFileSync(join(folder, track.file));
  const file = join(vault, "scenes", id + ".bin");
  writeFileSync(file + ".tmp", seal(key, id, bytes));
  if (!unseal(key, id, readFileSync(file + ".tmp")).equals(bytes)) throw Error(id + " 驗證失敗");
  renameSync(file + ".tmp", file);
  console.log(id + " 已加密並驗證");
}
