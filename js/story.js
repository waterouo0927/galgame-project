export function compileStory(script) {
  const names = script.characters;
  const nodes = new Map();
  const routes = new Map();
  const endings = new Map();
  for (const [id, node] of Object.entries(script.nodes)) {
    if (node.title) endings.set(node.route, id);
    for (const option of node.options ?? []) {
      routes.set(option.id, option.route);
      routes.set(option.label, option.route);
    }
    let face = node.face;
    const lines = (node.text ?? [node.prompt]).map(line => {
      face = line.face ?? face;
      const who = line.who ?? "01";
      const cue = who === "02" ? "暗" : line.move;
      return {
        speaker: names[who] ?? who,
        text: line.text ?? line,
        place: node.place,
        face,
        motion: line.shake ? "shake" : line.move || line.bounce,
        scene: `${node.place}-${face}${cue ? "-" + cue : ""}`
      };
    });
    const { music, next, options, title, achievement, fade } = node;
    nodes.set(id, { id, lines, music, next, options, title, achievement, fade });
  }
  return { nodes, routes, endings, start: script.start_node, lead: names["01"] };
}

export function scenes(story) {
  const list = new Set(["封面"]);
  for (const node of story.nodes.values()) {
    for (const line of node.lines) list.add(line.scene);
  }
  return list;
}

export function visuals(story) {
  const clips = [...scenes(story)];
  return [...clips, ...clips.map(id => "still-" + id)];
}
