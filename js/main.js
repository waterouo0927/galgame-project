import { compileStory } from "./story.js";
import { Engine } from "./engine.js";
import { Stage } from "./stage.js";
import { playMusic, musicVolume, playEffect, playUnlock } from "./bgm.js";

const $ = id => document.getElementById(id);
const play = $("play-screen");
const title = $("title-screen");
const box = $("dialogue-box");
const text = $("dialogue-text");
const choices = $("choice-box");
const notice = $("notice");
const auto = $("auto-play");
const effects = $("sfx-volume");
const curtain = $("curtain");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
let engine, stage, timer, modal;
const unlocked = new Set();

function element(tag, value) {
  const el = document.createElement(tag);
  el.textContent = value;
  return el;
}

function read(key) {
  try { return localStorage.getItem("galgame-" + key); } catch { return null; }
}

function write(key, value) {
  try {
    localStorage.setItem("galgame-" + key, value);
    return true;
  } catch { return false; }
}

function syncMusic() {
  if (!stage) return;
  $("music-status").textContent = "";
  const id = $("bgm-enabled").checked && !play.hidden ? engine.node.music : null;
  playMusic(id).catch(error => { $("music-status").textContent = error.message; });
}

function updateEndings(id) {
  const { endings } = engine.story;
  if (id) unlocked.add(id);
  for (const key of endings.values()) {
    if (read("ending-" + key)) unlocked.add(key);
  }
  const saved = !id || write("ending-" + id, "1");
  const progress = `已解鎖 ${unlocked.size}/${endings.size} 種結局`;
  for (const label of document.querySelectorAll(".ending-progress")) {
    label.textContent = saved ? progress : progress + "（僅本次有效）";
  }
}

const earned = new Set();
function showAchievement({ id, achievement }) {
  const key = "achievement-" + id;
  if (!achievement || earned.has(id) || read(key)) return;
  earned.add(id);
  write(key, "1");
  $("achievement-name").textContent = achievement;
  $("achievement").hidden = false;
  playUnlock(effects.valueAsNumber);
}

function schedule() {
  clearTimeout(timer);
  if (play.hidden || play.inert || modal || document.hidden || engine.node.options) return;
  const line = engine.line.text;
  const length = text.textContent.length;
  if (length < line.length) {
    timer = setTimeout(() => {
      text.textContent = line.slice(0, length + 1);
      schedule();
    }, Math.max(12, 72 - $("text-speed").valueAsNumber));
  } else if (auto.checked) {
    timer = setTimeout(advance, engine.hasNext ? 1300 : 2600);
  }
  box.classList.toggle("typing", length < line.length);
}

async function render(animate = true) {
  const { line, node } = engine;
  const options = node.options;
  const fade = animate && !engine.index && !reducedMotion.matches && node.fade;
  clearTimeout(timer);
  if (fade) {
    play.inert = true;
    curtain.hidden = false;
    await curtain.animate({ opacity: [0, 1] }, { duration: fade, easing: "ease-in-out" }).finished;
  }
  syncMusic();
  const ready = stage?.show(line.scene, animate && line.motion, engine.upcoming());
  $("stage").setAttribute("aria-label", `${line.place}，${engine.story.lead}的表情：${line.face}`);
  $("place").textContent = line.place;
  $("speaker-name").textContent = line.speaker;
  box.setAttribute("aria-label", `${line.speaker}，${line.text}`);
  text.textContent = options ? line.text : "";
  choices.hidden = !options;
  choices.replaceChildren();
  $("skip-button").disabled = !!(options || node.title);
  box.disabled = !!options;
  if (fade) {
    await Promise.all([ready, new Promise(resolve => setTimeout(resolve, fade * .55))]);
    await curtain.animate({ opacity: [1, 0] }, { duration: fade, easing: "ease-out" }).finished;
    curtain.hidden = true;
    play.inert = false;
  }
  if (options) {
    for (const option of options) {
      const button = element("button", option.label);
      button.onclick = () => { engine.choose(option); render(); };
      choices.append(button);
    }
    choices.firstElementChild.focus({ preventScroll: true });
  } else {
    box.focus({ preventScroll: true });
    schedule();
  }
}

function advance() {
  if (play.hidden || play.inert || modal || engine.node.options) return;
  if (text.textContent !== engine.line.text) {
    text.textContent = engine.line.text;
    schedule();
  } else if (engine.next()) {
    render();
  } else {
    $("ending-name").textContent = engine.node.title;
    updateEndings(engine.node.id);
    play.hidden = true;
    stage?.show("封面", false);
    openModal("credits-modal");
    modal.scrollTop = 0;
    showAchievement(engine.node);
  }
}

function begin(save) {
  if (save) {
    if (!engine.load(save)) return;
  } else engine.start();
  title.hidden = true;
  play.hidden = false;
  render(false);
}

function backToTitle() {
  clearTimeout(timer);
  $("achievement").hidden = true;
  play.hidden = true;
  title.hidden = false;
  syncMusic();
  stage?.show("封面", false, [engine.story.nodes.get(engine.story.start).lines[0].scene]);
  $("start-button").disabled = false;
  $("continue-button").disabled = !latestSave();
}

function openModal(id) {
  clearTimeout(timer);
  modal = $(id);
  modal.showModal();
}

function getSave(slot) {
  try {
    const save = JSON.parse(read("save-" + slot));
    return engine.canLoad(save) ? save : null;
  } catch { return null; }
}

const slots = [1, 2, 3, 4, 5, 6];
function latestSave() {
  return getSave(read("last-save")) || slots.map(getSave).filter(Boolean)
    .sort((a, b) => Date.parse(b.savedAt) - Date.parse(a.savedAt))[0];
}

function saveSlots(saving) {
  $("save-modal-title").textContent = saving ? "選擇存檔" : "讀取存檔";
  $("save-slots").replaceChildren(...slots.map(slot => {
    const save = getSave(slot);
    const button = document.createElement("button");
    button.disabled = !saving && !save;
    const preview = save?.history?.at?.(-1);
    button.append(
      element("strong", "存檔 " + slot),
      element("time", save ? new Date(save.savedAt).toLocaleString("zh-TW") : "尚未存檔"),
      element("span", preview ? `${preview.speaker}　${preview.text}`.slice(0, 46) : "空白存檔位")
    );
    button.onclick = () => {
      if (!saving) {
        modal.close();
        begin(save);
      } else if (write("save-" + slot, JSON.stringify(engine.save()))) {
        write("last-save", slot);
        saveSlots(true);
        $("save-status").textContent = `已儲存至存檔 ${slot}`;
      } else $("save-status").textContent = "無法儲存，請檢查瀏覽器的儲存權限與可用空間。";
    };
    return button;
  }));
}

function openSlots(saving) {
  $("save-status").textContent = "";
  saveSlots(saving);
  openModal("save-modal");
}

function history() {
  const rows = engine.history.map(entry => {
    const row = document.createElement("p");
    row.append(element("strong", entry.speaker), entry.text);
    return row;
  });
  $("history-list").replaceChildren(...(rows.length ? rows : ["尚無劇情紀錄"]));
  openModal("history-modal");
  modal.scrollTop = modal.scrollHeight;
}

function settings() {
  const handlers = {
    "text-speed": schedule,
    "auto-play": value => { $("auto-button").setAttribute("aria-pressed", value); schedule(); },
    "bgm-volume": musicVolume,
    "sfx-volume": null,
    "bgm-enabled": null
  };
  for (const [id, apply] of Object.entries(handlers)) {
    const input = $(id);
    const key = input.type === "checkbox" ? "checked" : "value";
    const stored = read(id);
    if (stored !== null) input[key] = key === "checked" ? stored === "true" : stored;
    apply?.(input[key]);
    input.oninput = () => {
      write(id, input[key]);
      apply?.(input[key]);
      if (id === "bgm-enabled") syncMusic();
    };
  }
}

function bind() {
  $("achievement").onanimationend = () => { $("achievement").hidden = true; };
  $("start-button").onclick = () => begin();
  $("continue-button").onclick = () => begin(latestSave());
  $("back-title-button").onclick = backToTitle;
  $("settings-button").onclick = () => openModal("settings-modal");
  $("save-button").onclick = () => openSlots(true);
  $("load-button").onclick = () => openSlots(false);
  $("history-button").onclick = $("history-button-play").onclick = history;
  $("auto-button").onclick = () => { auto.checked = !auto.checked; auto.oninput(); };
  $("skip-button").onclick = () => { engine.skip(); render(false); };
  $("credits-title-button").onclick = () => modal.close();
  play.onclick = event => {
    if (event.target.closest("button") && !box.contains(event.target)) return;
    advance();
  };
  for (const dialog of document.querySelectorAll("dialog")) {
    dialog.onclick = event => {
      if (event.target.matches(".close-modal") || (event.target === dialog && dialog.id !== "credits-modal")) dialog.close();
    };
    dialog.onclose = () => {
      modal = null;
      if (dialog.id === "credits-modal") backToTitle();
      else schedule();
    };
  }
  document.addEventListener("visibilitychange", schedule);
  document.addEventListener("click", event => {
    if (event.target.closest("button:enabled, input") || (play.contains(event.target) && !engine.node.options)) {
      playEffect(effects.valueAsNumber);
    }
  }, true);
  choices.onpointerover = event => {
    if (event.pointerType === "mouse" && event.target.matches("button")) playEffect(effects.valueAsNumber, true);
  };
}

async function init() {
  const [res, credits] = await Promise.all([
    fetch("data/episode.json"), fetch("data/credits.json").then(response => response.json())
  ]);
  if (!res.ok) throw Error("劇本載入失敗");
  const story = compileStory(await res.json());
  engine = new Engine(story);
  if (res.headers.has("X-Game-Art")) {
    stage = new Stage($("stage"), notice);
    notice.hidden = true;
  } else notice.textContent = "文字預覽　未連接影音素材庫";
  for (const [role, name] of Object.entries(credits)) {
    $("credits-list").append(element("span", role), element("strong", name));
  }
  settings();
  updateEndings();
  bind();
  backToTitle();
}

init().catch(error => {
  notice.hidden = false;
  notice.textContent = "遊戲載入失敗，請用 Play.cmd 開啟。";
  console.error(error);
});
