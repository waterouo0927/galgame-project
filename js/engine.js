const normalize = text => String(text ?? "").replace(/[^\p{L}\p{N}]/gu, "");

export class Engine {
  constructor(story) {
    this.story = story;
    this.history = [];
  }

  get line() { return this.node.lines[this.index]; }
  get hasNext() { return this.index + 1 < this.node.lines.length || !!this.node.next; }

  get nextId() {
    const { next } = this.node;
    if (next && typeof next === "object") {
      const match = this.history.findLast(item => item.choice && Object.hasOwn(next, item.choice));
      return next[match?.choice] ?? next.default;
    }
    if (next !== "ending") return next;
    const { routes, endings } = this.story;
    const scores = new Map();
    for (const entry of this.history) {
      if (entry.speaker !== "選擇") continue;
      const route = routes.get(entry.choice ?? entry.text);
      if (endings.has(route)) scores.set(route, (scores.get(route) ?? 0) + 1);
    }
    const highest = Math.max(...scores.values());
    for (const [route, score] of scores) {
      if (score === highest) return endings.get(route);
    }
    return endings.values().next().value;
  }

  start() {
    this.history = [];
    this.visit(this.story.start);
  }

  visit(id, index = 0) {
    this.node = this.story.nodes.get(id);
    this.index = index;
    const { speaker, text } = this.line;
    this.history.push({ speaker, text });
  }

  next() {
    if (this.node.options || !this.hasNext) return false;
    if (this.index + 1 < this.node.lines.length) this.visit(this.node.id, this.index + 1);
    else this.visit(this.nextId);
    return true;
  }

  choose(option) {
    if (!this.node.options?.includes(option)) return;
    this.history.push({ speaker: "選擇", choice: option.id, text: option.label });
    this.visit(option.next);
  }

  skip() {
    const visited = new Set();
    while (!this.node.options && !this.node.title && !visited.has(this.node.id)) {
      visited.add(this.node.id);
      while (this.index + 1 < this.node.lines.length) this.next();
      if (!this.next()) break;
    }
  }

  upcoming() {
    const first = id => this.story.nodes.get(id)?.lines[0].scene;
    if (this.node.options) return this.node.options.map(option => first(option.next));
    for (let i = this.index + 1; i < this.node.lines.length; i++) {
      const scene = this.node.lines[i].scene;
      if (scene !== this.line.scene) return [scene];
    }
    return this.node.next ? [first(this.nextId)] : [];
  }

  save() {
    return {
      version: 3, nodeId: this.node.id, index: this.index,
      history: this.history.slice(), savedAt: new Date().toISOString()
    };
  }

  canLoad(save) {
    const node = this.story.nodes.get(save?.nodeId);
    return !!node && (!save.version || save.version === 1 ||
      ([2, 3].includes(save.version) && Number.isInteger(save.index) && !!node.lines[save.index]));
  }

  load(save) {
    if (!this.canLoad(save)) return false;
    let { nodeId, index } = save.version >= 2 ? save : this.legacyPosition(save);
    this.history = Array.isArray(save.history)
      ? save.history.filter(item => typeof item?.text === "string" && typeof item.speaker === "string")
      : [];
    if (save.version === 2) {
      const lines = this.story.nodes.get(nodeId).lines;
      const previous = this.history.at(-1)?.text;
      const same = lines.findIndex(line => line.text === previous);
      if (same >= 0) index = same;
      else if (previous && !this.story.nodes.get(nodeId).options) index = 0;
      this.history = this.history.map(item => item.speaker === "姊姊" ? { ...item, speaker: this.story.lead } : item);
    }
    const current = this.story.nodes.get(nodeId).lines[index].text;
    if (normalize(this.history.at(-1)?.text) === normalize(current)) this.history.pop();
    this.visit(nodeId, index);
    return true;
  }

  legacyPosition(save) {
    const last = Array.isArray(save.history) ? normalize(save.history.at(-1)?.text) : "";
    if (!save.nodeId.startsWith("choice_") && last.length >= 2) {
      for (const node of this.story.nodes.values()) {
        const index = node.lines.findIndex(line => normalize(line.text) === last);
        if (index >= 0) return { nodeId: node.id, index };
      }
    }
    const fallback = {
      choice_01: "choice_02", choice_02: "choice_03",
      scene_02_branch_1a: "scene_03_branch_2a", scene_02_branch_1b: "scene_03_branch_2b",
      scene_03_branch_2a: "sofa", scene_03_branch_2b: "sofa"
    };
    return { nodeId: fallback[save.nodeId] ?? save.nodeId, index: 0 };
  }
}
