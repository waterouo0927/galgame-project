import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { compileStory, scenes } from "../js/story.js";
import { Engine } from "../js/engine.js";
import { tracks } from "../js/tracks.js";
import { seal, unseal } from "../tools/vault.mjs";

const script = JSON.parse(readFileSync(new URL("../data/episode.json", import.meta.url)));
const story = compileStory(script);

const order = ["choice_01", "tiles", "rabbit", "cups", "choice_02", "choice_03", "choice_04", "coaster", "choice_05", "stay", "choice_06"];

test("4,608 條路徑，十一個選擇都能影響結局，兩處回應記得前面的決定", () => {
  const seen = new Set();
  const results = new Map();
  const byLast = [new Set(), new Set(), new Set()];
  const reachable = new Map();
  for (let route = 0; route < 4608; route++) {
    const game = new Engine(story);
    let code = route;
    let path = "";
    game.start();
    while (true) {
      const { id, options } = game.node;
      assert(Object.hasOwn(tracks, game.node.music));
      const key = id + "/" + game.index;
      if (!seen.has(key)) {
        const other = new Engine(story);
        assert(other.load(game.save()));
        assert.equal(other.line, game.line);
        assert.equal(other.nextId, game.nextId);
        assert.equal(other.history.length, game.history.length);
        seen.add(key);
      }
      if (options) {
        assert.equal(id, order[path.length]);
        const index = code % options.length;
        code = Math.floor(code / options.length);
        path += index;
        assert(!game.next());
        game.choose(options[index]);
      } else if (!game.next()) break;
      if (game.history.length > 350) assert.fail("劇本出現迴圈");
    }
    assert.equal(path.length, order.length);
    assert(game.node.achievement);
    for (const id of [path[7] === "0" ? "ring_bell" : "grow_flowers", ["toy_friend", "toy_name", "toy_knot"][path[2]]]) {
      assert(game.history.some(row => row.text === story.nodes.get(id).lines[0].text));
    }
    byLast[path.at(-1)].add(game.node.id);
    results.set(path, game.node.id);
    reachable.set(game.node.id, 1 + (reachable.get(game.node.id) ?? 0));
  }
  assert.equal(results.size, 4608);
  assert.equal(reachable.size, 3);
  for (const group of byLast) assert.deepEqual(group, new Set(story.endings.values()));
  for (let i = 0; i < order.length; i++) {
    assert([...results].some(([path, id]) => id !== results.get(path.slice(0, i) + "0" + path.slice(i + 1))));
  }
  for (const node of story.nodes.values()) node.lines.forEach((_, i) => assert(seen.has(node.id + "/" + i)));
});

test("同分採最早的傾向，舊存檔用選項文字還原，快轉保留分流", () => {
  const game = new Engine(story);
  game.start();
  for (const pick of [0, 0, 1, 0, 0, 1, 0, 0, 1, 1, 2]) {
    game.skip();
    game.choose(game.node.options[pick]);
  }
  const save = game.save();
  save.history = save.history.map(({ speaker, text }) => ({ speaker, text }));
  assert(game.load(save));
  assert.equal(game.nextId, "ending_02_anticipation");
  game.skip();
  assert.equal(game.node.id, "ending_02_anticipation");
});

test("快轉不越過選項，舊存檔可定位，損壞存檔不改變進度", () => {
  const game = new Engine(story);
  game.start();
  for (const id of order) {
    game.skip();
    game.skip();
    assert.equal(game.node.id, id);
    game.choose(game.node.options[1]);
  }
  game.skip();
  assert.equal(game.node.id, "ending_01_secret");
  assert(!game.load({ nodeId: "missing" }));
  assert(!game.load({ ...game.save(), index: 999 }));
  assert.equal(game.node.id, "ending_01_secret");
  assert(game.load({ nodeId: "scene_01_school_gate", history: [{ speaker: "角色01", text: "「打擾了......」" }] }));
  assert.equal(game.node.id, "entry");
  assert.equal(game.line.speaker, "學弟");
  assert(game.load({ version: 2, nodeId: "quiet", index: 2, history: [{ speaker: "姊姊", text: "不知道過了多久。" }] }));
  assert.equal(game.line.speaker, "芒糯");
  assert(game.load({ nodeId: "choice_01" }));
  assert.equal(game.node.id, "choice_02");
});

test("六個地點、五種表情，只有學弟發言時立繪變暗", () => {
  const lines = [...story.nodes.values()].flatMap(node => node.lines);
  assert.equal(new Set(lines.map(line => line.place)).size, 6);
  assert.equal(new Set(lines.map(line => line.face)).size, 5);
  assert(lines.some(line => line.speaker === "學弟"));
  for (const line of lines) {
    assert.equal(line.scene.endsWith("-暗"), line.speaker === "學弟");
    assert(line.text.trim() && !/^[.…]+$/.test(line.text));
  }
  assert(scenes(story).has("封面"));
});

test("素材加密能偵測換檔、錯誤金鑰與竄改", () => {
  const key = randomBytes(32);
  const bytes = randomBytes(128);
  const sealed = seal(key, "A", bytes);
  assert.deepEqual(unseal(key, "A", sealed), bytes);
  assert.notDeepEqual(sealed, seal(key, "A", bytes));
  assert.throws(() => unseal(key, "B", sealed));
  assert.throws(() => unseal(randomBytes(32), "A", sealed));
  sealed[30] ^= 1;
  assert.throws(() => unseal(key, "A", sealed));
});
