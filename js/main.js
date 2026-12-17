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
    saveSlots: document.getElementById("save-slots"),
    historyList: document.getElementById("history-list"),
    textSpeed: document.getElementById("text-speed"),
    autoPlay: document.getElementById("auto-play")
  };

  let settings = {
    textSpeed: Number(localStorage.getItem("galgame-text-speed") ?? 28),
    autoPlay: localStorage.getItem("galgame-auto-play") === "true"
  };

  const engine = new GalgameEngine({
    scriptUrl: "data/script.json",
    elements,
    settings
  });

  elements.textSpeed.value = String(settings.textSpeed);
  elements.autoPlay.checked = settings.autoPlay;
  elements.autoButton.setAttribute("aria-pressed", String(settings.autoPlay));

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
  });

  elements.continueButton.addEventListener("click", () => {
    const slot = Number(localStorage.getItem("galgame-last-save") || 1);
    const save = getSave(slot) || getSave(1);
    if (save) {
      showPlayScreen();
      engine.loadState(save);
    }
  });

  elements.backTitleButton.addEventListener("click", showTitleScreen);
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
