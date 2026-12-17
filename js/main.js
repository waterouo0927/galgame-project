document.addEventListener("DOMContentLoaded", async () => {
  const elements = {
    titleScreen: document.getElementById("title-screen"),
    playScreen: document.getElementById("play-screen"),
    continueButton: document.getElementById("continue-button"),
    startButton: document.getElementById("start-button"),
    backTitleButton: document.getElementById("back-title-button"),
    saveButton: document.getElementById("save-button"),
    loadButton: document.getElementById("load-button"),
    historyButton: document.getElementById("history-button"),
    historyButtonPlay: document.getElementById("history-button-play"),
    autoButton: document.getElementById("auto-button"),
    skipButton: document.getElementById("skip-button"),
    settingsButton: document.getElementById("settings-button"),
    dialogueBox: document.getElementById("dialogue-box"),
    speaker: document.getElementById("speaker-name"),
    text: document.getElementById("dialogue-text"),
    choiceBox: document.getElementById("choice-box"),
    background: document.getElementById("background"),
    characterLayer: document.getElementById("character-layer"),
    saveModal: document.getElementById("save-modal"),
    historyModal: document.getElementById("history-modal"),
    settingsModal: document.getElementById("settings-modal"),
    creditsModal: document.getElementById("credits-modal"),
    creditsList: document.getElementById("credits-list"),
    saveSlots: document.getElementById("save-slots"),
    historyList: document.getElementById("history-list"),
    textSpeed: document.getElementById("text-speed"),
    autoPlay: document.getElementById("auto-play"),
    bgmVolume: document.getElementById("bgm-volume"),
    bgmEnabled: document.getElementById("bgm-enabled"),
    musicStatus: document.getElementById("music-status")
  };

  let settings = {
    textSpeed: Number(localStorage.getItem("galgame-text-speed") ?? 28),
    autoPlay: localStorage.getItem("galgame-auto-play") === "true",
    bgmVolume: Number(localStorage.getItem("galgame-bgm-volume") ?? 20),
    bgmEnabled: localStorage.getItem("galgame-bgm-enabled") !== "false"
  };
  if (!Number.isFinite(settings.bgmVolume)) settings.bgmVolume = 20;
  settings.bgmVolume = Math.min(100, Math.max(0, settings.bgmVolume));

  const music = new BackgroundMusic();
  music.setVolume(settings.bgmVolume / 100);
  music.setEnabled(settings.bgmEnabled);

  const engine = new GalgameEngine({
    scriptUrl: "data/script.json?v=3",
    elements,
    settings
  });

  elements.textSpeed.value = String(settings.textSpeed);
  elements.autoPlay.checked = settings.autoPlay;
  elements.autoButton.setAttribute("aria-pressed", String(settings.autoPlay));
  elements.bgmVolume.value = String(settings.bgmVolume);
  elements.bgmEnabled.checked = settings.bgmEnabled;

  async function startMusic() {
    elements.musicStatus.textContent = "";
    try {
      await music.start();
    } catch (error) {
      console.error("背景音樂播放失敗", error);
      elements.musicStatus.textContent = `背景音樂無法播放：${error.message}`;
    }
  }

  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element
      ? event.target.closest(
        "button:not(:disabled), .dialogue-box, input[type='checkbox'], input[type='range']"
      )
      : null;
    if (!target) return;

    music.playClick().catch((error) => {
      console.error("點擊音效播放失敗", error);
    });

    if (target.matches(".dialogue-box")) {
      target.classList.remove("click-pulse");
      void target.offsetWidth;
      target.classList.add("click-pulse");
      target.addEventListener("animationend", () => {
        target.classList.remove("click-pulse");
      }, { once: true });
      return;
    }

    if (target.matches("button")) {
      const bounds = target.getBoundingClientRect();
      const ripple = document.createElement("span");
      ripple.className = "click-ripple";
      ripple.setAttribute("aria-hidden", "true");
      ripple.style.left = `${event.detail ? event.clientX - bounds.left : bounds.width / 2}px`;
      ripple.style.top = `${event.detail ? event.clientY - bounds.top : bounds.height / 2}px`;
      target.appendChild(ripple);
      ripple.addEventListener("animationend", () => ripple.remove(), { once: true });
    }
  });

  try {
    await engine.init();
  } catch (error) {
    elements.text.textContent = error.message;
    alert(error.message);
  }

  updateContinueButton();

  function showPlayScreen() {
    elements.titleScreen.classList.add("hidden");
    elements.playScreen.classList.remove("hidden");
  }

  function showTitleScreen() {
    closeModals();
    elements.playScreen.classList.add("hidden");
    elements.titleScreen.classList.remove("hidden");
  }

  function closeModals() {
    document.querySelectorAll(".modal").forEach((modal) => modal.classList.add("hidden"));
  }

  function getSave(slot) {
    try {
      return JSON.parse(localStorage.getItem(`galgame-save-${slot}`));
    } catch {
      return null;
    }
  }

  function updateContinueButton() {
    elements.continueButton.disabled = !getSave(1);
  }

  function openSaveModal(mode) {
    elements.saveModal.queryState = mode;
    document.getElementById("save-modal-title").textContent =
      mode === "save" ? "選擇存檔" : "讀取存檔";
    elements.saveSlots.replaceChildren();

    for (let slot = 1; slot <= 6; slot += 1) {
      const save = getSave(slot);
      const button = document.createElement("button");
      button.type = "button";
      button.className = "save-slot";
      const date = save ? new Date(save.savedAt).toLocaleString("zh-TW") : "尚未存檔";
      const preview = save
        ? `${save.history.at(-1)?.speaker || ""} ${save.history.at(-1)?.text || ""}`.trim()
        : "空白存檔位";
      button.innerHTML = `<strong>存檔 ${slot}</strong><span>${date}<br>${preview.slice(0, 42)}</span>`;

      button.addEventListener("click", () => {
        if (mode === "save") {
          const state = engine.getState();
          localStorage.setItem(`galgame-save-${slot}`, JSON.stringify(state));
          localStorage.setItem("galgame-last-save", String(slot));
          closeModals();
          openSaveModal("save");
        } else if (save) {
          engine.loadState(save);
          closeModals();
        }
      });
      elements.saveSlots.appendChild(button);
    }
    elements.saveModal.classList.remove("hidden");
  }

  function renderHistory() {
    elements.historyList.replaceChildren();
    if (engine.history.length === 0) {
      elements.historyList.innerHTML = '<p class="history-entry">尚無劇情紀錄</p>';
      return;
    }
    engine.history.forEach((entry) => {
      const row = document.createElement("div");
      row.className = "history-entry";
      row.innerHTML = `<strong>${entry.speaker || ""}</strong>${entry.text}`;
      elements.historyList.appendChild(row);
    });
  }

  elements.startButton.addEventListener("click", () => {
    showPlayScreen();
    engine.start();
    startMusic();
  });

  elements.continueButton.addEventListener("click", () => {
    const slot = Number(localStorage.getItem("galgame-last-save") || 1);
    const save = getSave(slot) || getSave(1);
    if (save) {
      showPlayScreen();
      engine.loadState(save);
      startMusic();
    }
  });

  elements.backTitleButton.addEventListener("click", showTitleScreen);
  const creditsTitleButton = document.getElementById("credits-title-button");
  if (creditsTitleButton) {
    creditsTitleButton.addEventListener("click", () => {
      closeModals();
      showTitleScreen();
    });
  }
  elements.saveButton.addEventListener("click", () => openSaveModal("save"));
  elements.loadButton.addEventListener("click", () => openSaveModal("load"));
  elements.historyButton.addEventListener("click", () => {
    renderHistory();
    elements.historyModal.classList.remove("hidden");
  });
  elements.historyButtonPlay.addEventListener("click", () => {
    renderHistory();
    elements.historyModal.classList.remove("hidden");
  });
  elements.autoButton.addEventListener("click", () => {
    settings.autoPlay = !settings.autoPlay;
    engine.settings.autoPlay = settings.autoPlay;
    elements.autoPlay.checked = settings.autoPlay;
    elements.autoButton.setAttribute("aria-pressed", String(settings.autoPlay));
    localStorage.setItem("galgame-auto-play", String(settings.autoPlay));
  });
  elements.skipButton.addEventListener("click", () => {
    engine.skip();
  });
  elements.settingsButton.addEventListener("click", () => {
    elements.settingsModal.classList.remove("hidden");
  });

  elements.bgmVolume.addEventListener("input", () => {
    settings.bgmVolume = Number(elements.bgmVolume.value);
    music.setVolume(settings.bgmVolume / 100);
    localStorage.setItem("galgame-bgm-volume", String(settings.bgmVolume));
  });

  elements.bgmEnabled.addEventListener("change", () => {
    settings.bgmEnabled = elements.bgmEnabled.checked;
    music.setEnabled(settings.bgmEnabled);
    localStorage.setItem("galgame-bgm-enabled", String(settings.bgmEnabled));
    if (settings.bgmEnabled) startMusic();
    else elements.musicStatus.textContent = "";
  });

  elements.textSpeed.addEventListener("input", () => {
    settings.textSpeed = Number(elements.textSpeed.value);
    engine.settings.textSpeed = settings.textSpeed;
    localStorage.setItem("galgame-text-speed", String(settings.textSpeed));
  });

  elements.autoPlay.addEventListener("change", () => {
    settings.autoPlay = elements.autoPlay.checked;
    engine.settings.autoPlay = settings.autoPlay;
    localStorage.setItem("galgame-auto-play", String(settings.autoPlay));
  });

  document.querySelectorAll(".close-modal").forEach((button) => {
    button.addEventListener("click", closeModals);
  });

  document.querySelectorAll(".modal").forEach((modal) => {
    modal.addEventListener("click", (event) => {
      if (event.target === modal) closeModals();
    });
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeModals();
  });
});
