class GalgameEngine {
  constructor(options) {
    this.scriptUrl = options.scriptUrl;
    this.elements = options.elements;
    this.settings = options.settings || { textSpeed: 28, autoPlay: false };
    this.script = null;
    this.nodeId = null;
    this.history = [];
    this.characters = [];
    this.displayTimer = null;
    this.fullText = "";
    this.typing = false;
    this.autoTimer = null;
    this.textSegments = [];
    this.textSegmentIndex = 0;
  }

  async init() {
    let rawScript;
    try {
      const response = await fetch(this.scriptUrl);
      if (!response.ok) throw new Error(`無法載入劇本：${response.status}`);
      rawScript = await response.json();
    } catch (error) {
      throw new Error(`無法載入劇本，請透過 VS Code Live Server 或本機伺服器開啟網站：${error.message}`);
    }

    const nodes = {};
    if (Array.isArray(rawScript.nodes)) {
      rawScript.nodes.forEach((node) => {
        if (node && node.id) nodes[node.id] = node;
      });
    } else if (rawScript.nodes && typeof rawScript.nodes === "object") {
      Object.assign(nodes, rawScript.nodes);
    } else {
      throw new Error("劇本格式錯誤：找不到 nodes");
    }

    this.script = {
      start: rawScript.start || rawScript.start_node,
      nodes,
      characters: rawScript.characters || {},
      credits: Array.isArray(rawScript.credits) ? rawScript.credits : []
    };
    if (!this.script.start || !this.script.nodes[this.script.start]) {
      throw new Error("劇本格式錯誤：找不到 start_node 或起始節點");
    }
    this.bindDialogue();
  }

  bindDialogue() {
    this.elements.dialogueBox.addEventListener("click", (event) => {
      if (event.target instanceof Element && event.target.closest("button")) return;
      this.advance();
    });
    this.elements.dialogueBox.addEventListener("keydown", (event) => {
      if (event.target !== this.elements.dialogueBox) return;
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        this.advance();
      }
    });
  }

  start() {
    this.history = [];
    this.goToNode(this.script.start);
  }

  getNodeText(node) {
    if (Array.isArray(node.text)) return node.text.join("\n\n");
    return node.text || node.prompt || "";
  }

  splitQuotedScenes(text) {
    if (!text || typeof text !== "string") return [text || ""];

    const scenes = [];
    const quotePairs = { "「": "」", "『": "』", "“": "”", "\"": "\"" };
    const addScene = (scene) => {
      const trimmedScene = scene.trim();
      if (!trimmedScene) return;
      if (/^[」』”"]+$/.test(trimmedScene) && scenes.length > 0) {
        scenes[scenes.length - 1] += trimmedScene;
        return;
      }
      scenes.push(trimmedScene);
    };
    const addPlainScenes = (plainText) => {
      const trimmedText = plainText.trim();
      if (!trimmedText) return;

      const parts = trimmedText.match(/[^。！？]*[。！？]+|[^。！？]+/g) || [trimmedText];
      parts.forEach((part) => {
        const ellipsisParts = part.split(/\.\.\.\.\.\.|……+/);
        ellipsisParts.forEach((scene, index) => {
          if (index < ellipsisParts.length - 1) scene += ellipsisParts.length > 1
            ? (part.includes("……") ? "……" : "......")
            : "";
          addScene(scene);
        });
      });
    };

    let plainStart = 0;
    let index = 0;
    while (index < text.length) {
      const closingQuote = quotePairs[text[index]];
      if (!closingQuote) {
        index += 1;
        continue;
      }

      const closingIndex = text.indexOf(closingQuote, index + 1);
      if (closingIndex === -1) {
        index += 1;
        continue;
      }

      addPlainScenes(text.slice(plainStart, index));
      addScene(text.slice(index, closingIndex + 1));
      index = closingIndex + 1;
      plainStart = index;
    }

    addPlainScenes(text.slice(plainStart));

    return scenes;
  }

  getDialogueSpeaker(text) {
    if (text.startsWith("『")) {
      return { name: "媽媽", characterId: null };
    }
    if (text.includes("我知道啦") || text.includes("打擾了")) {
      return this.script.characters["02"];
    }
    return this.script.characters["01"];
  }

  goToNode(nodeId) {
    clearTimeout(this.autoTimer);
    const node = this.script.nodes[nodeId];
    if (!node) {
      this.showEnd();
      return;
    }

    this.nodeId = nodeId;
    this.elements.choiceBox.classList.add("hidden");
    this.elements.choiceBox.replaceChildren();

    if (node.background) this.setBackground(node.background);
    if (node.type === "choice") {
      this.showChoice(node);
    } else {
      this.showDialogue(node);
    }
  }

  showDialogue(node, segmentIndex = 0) {
    const paragraphs = Array.isArray(node.text) ? node.text : [this.getNodeText(node)];
    this.textSegments = paragraphs.flatMap((text) => this.splitQuotedScenes(text));
    this.textSegmentIndex = segmentIndex;
    this.fullText = this.textSegments[this.textSegmentIndex] || "";
    const speaker = this.getDialogueSpeaker(this.fullText);
    this.elements.dialogueBox.classList.remove("hidden");
    this.elements.speaker.textContent = speaker.name;
    this.elements.speaker.classList.remove("hidden");
    this.setCharacters(speaker.id ? [speaker.id] : []);
    this.elements.text.textContent = "";
    this.typing = true;
    clearInterval(this.displayTimer);

    if (this.history[this.history.length - 1]?.text !== this.fullText) {
      this.history.push({ speaker: speaker.name, text: this.fullText });
    }

    let index = 0;
    const delay = 72 - Number(this.settings.textSpeed || 28);
    this.displayTimer = setInterval(() => {
      index += 1;
      this.elements.text.textContent = this.fullText.slice(0, index);
      if (index >= this.fullText.length) {
        clearInterval(this.displayTimer);
        this.typing = false;
        this.scheduleAutoAdvance(node);
      }
    }, Math.max(12, delay));
  }

  scheduleAutoAdvance(node) {
    clearTimeout(this.autoTimer);
    const hasNextSegment = this.textSegmentIndex < this.textSegments.length - 1;
    if (this.settings.autoPlay && (hasNextSegment || node.next)) {
      this.autoTimer = setTimeout(() => {
        if (hasNextSegment) {
          this.showDialogue(node, this.textSegmentIndex + 1);
        } else {
          this.goToNode(node.next);
        }
      }, 1300);
    }
  }

  advance() {
    if (this.typing) {
      clearInterval(this.displayTimer);
      this.elements.text.textContent = this.fullText;
      this.typing = false;
      const node = this.script.nodes[this.nodeId];
      this.scheduleAutoAdvance(node);
      return;
    }

    clearTimeout(this.autoTimer);
    const node = this.script.nodes[this.nodeId];
    if (node && this.textSegmentIndex < this.textSegments.length - 1) {
      this.showDialogue(node, this.textSegmentIndex + 1);
      return;
    }
    if (node && node.next) {
      this.goToNode(node.next);
      return;
    }
    if (node && (node.type === "ending" || !node.next)) {
      this.showEnd();
    }
  }

  skip() {
    clearTimeout(this.autoTimer);
    let guard = 0;
    let node = this.script.nodes[this.nodeId];

    while (node && node.next && node.type !== "choice" && guard < 100) {
      this.goToNode(node.next);
      guard += 1;
      node = this.script.nodes[this.nodeId];
    }
  }

  showChoice(node) {
    const speaker = this.script.characters["01"];
    this.elements.dialogueBox.classList.remove("hidden");
    this.elements.speaker.textContent = node.speaker || speaker.name;
    this.elements.speaker.classList.remove("hidden");
    this.setCharacters(["01"]);
    this.elements.text.textContent = this.getNodeText(node) || "請選擇：";
    this.typing = false;
    this.elements.choiceBox.replaceChildren();

    node.options.forEach((option) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "choice-button";
      button.textContent = option.text || option.label || option.description || "選項";
      button.addEventListener("click", () => this.goToNode(option.next));
      this.elements.choiceBox.appendChild(button);
    });
    this.elements.choiceBox.classList.remove("hidden");
  }

  showEnd() {
    clearInterval(this.displayTimer);
    this.typing = false;
    this.elements.choiceBox.classList.add("hidden");
    this.setCharacters([]);
    this.elements.speaker.textContent = "";
    this.elements.speaker.classList.add("hidden");
    this.elements.text.textContent = "";
    this.elements.dialogueBox.classList.add("hidden");

    if (!this.elements.creditsModal) return;
    this.elements.creditsList.replaceChildren();
    this.script.credits.forEach((credit) => {
      const row = document.createElement("div");
      row.className = "credit-entry";

      const role = document.createElement("span");
      role.className = "credit-role";
      role.textContent = credit.role || "";

      const name = document.createElement("strong");
      name.className = "credit-name";
      name.textContent = credit.name || "";

      row.append(role, name);
      this.elements.creditsList.appendChild(row);
    });
    this.elements.creditsModal.classList.remove("hidden");
  }

  setBackground(path) {
    const background = this.elements.background;
    if (!path) {
      background.style.backgroundImage = "";
      background.dataset.fallback = "true";
      return;
    }

    const image = new Image();
    image.onload = () => {
      background.dataset.fallback = "false";
      background.style.backgroundImage = `url("${path}")`;
    };
    image.onerror = () => {
      background.dataset.fallback = "true";
      background.style.backgroundImage = "";
    };
    image.src = path;
  }

  setCharacters(characters) {
    const resolvedCharacters = characters.map((character) => {
      if (typeof character !== "string") return character;
      const definition = this.script.characters[character];
      if (!definition) {
        throw new Error(`劇本格式錯誤：找不到角色 ${character}`);
      }
      return definition;
    });
    const unchanged = resolvedCharacters.length === this.characters.length &&
      resolvedCharacters.every((character, index) =>
        character.id === this.characters[index].id
      );
    if (unchanged) return;

    this.characters = resolvedCharacters;
    this.elements.characterLayer.replaceChildren();
    this.characters.forEach((character) => {
      const element = document.createElement("div");
      element.className = "character";
      element.dataset.characterId = character.id || "";
      element.dataset.label = character.name || "";
      element.setAttribute("role", "img");
      element.setAttribute("aria-label", `${character.name || "角色"}（暫代插畫）`);

      if (!character.image) {
        element.classList.add("fallback");
      } else {
        const image = new Image();
        image.onload = () => {
          element.style.backgroundImage = `url("${character.image}")`;
        };
        image.onerror = () => element.classList.add("fallback");
        image.src = character.image;
      }
      this.elements.characterLayer.appendChild(element);
    });
  }

  getState() {
    return {
      nodeId: this.nodeId,
      history: this.history,
      characters: this.characters,
      savedAt: new Date().toISOString()
    };
  }

  loadState(state) {
    if (!state || !this.script.nodes[state.nodeId]) return false;
    this.history = Array.isArray(state.history) ? state.history : [];
    this.goToNode(state.nodeId);
    return true;
  }
}
