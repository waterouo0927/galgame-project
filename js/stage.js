const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const cache = new Map();

export async function mediaURL(scene, type) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch("./stage", {
      method: "POST", headers: { "X-Scene": encodeURIComponent(scene) },
      cache: "no-store", signal: controller.signal
    });
    if (!res.ok) throw Error(`素材載入失敗 (${res.status})`);
    return URL.createObjectURL(new Blob([await res.arrayBuffer()], { type }));
  } finally {
    clearTimeout(timeout);
  }
}

async function poster(scene) {
  const url = await mediaURL("still-" + scene, "image/webp");
  const image = new Image();
  image.draggable = false;
  image.alt = "";
  try {
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function frame(scene) {
  const entry = cache.get(scene) ?? poster(scene).catch(error => {
    if (cache.get(scene) === entry) cache.delete(scene);
    throw error;
  });
  cache.delete(scene);
  cache.set(scene, entry);
  if (cache.size > 4) cache.delete(cache.keys().next().value);
  return entry;
}

export class Stage {
  constructor(layer, notice) {
    this.layer = layer;
    this.notice = notice;
    this.sequence = 0;
  }

  async animate(scene, sequence) {
    const url = await mediaURL(scene, "video/mp4");
    if (sequence !== this.sequence) return URL.revokeObjectURL(url);
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.disablePictureInPicture = true;
    video.hidden = true;
    video.src = url;
    const timer = setTimeout(stop, 3200);
    function stop() {
      clearTimeout(timer);
      video.onplaying = video.onended = video.onerror = null;
      video.pause();
      video.remove();
      URL.revokeObjectURL(url);
    }
    this.stop = stop;
    video.onended = video.onerror = stop;
    video.onplaying = () => { video.hidden = false; };
    this.layer.append(video);
    await video.play().catch(stop);
  }

  async show(scene, motion, upcoming = []) {
    const sequence = ++this.sequence;
    this.shake?.cancel();
    this.stop?.();
    this.stop = null;
    const loading = setTimeout(() => {
      if (sequence !== this.sequence) return;
      this.notice.textContent = "畫面載入中…";
      this.notice.hidden = false;
    }, 900);
    try {
      const image = await frame(scene).catch(() => sequence === this.sequence ? frame(scene) : null);
      if (sequence !== this.sequence) return;
      if (image !== this.layer.firstElementChild) this.layer.replaceChildren(image);
      this.layer.dataset.scene = scene;
      this.layer.hidden = false;
      this.notice.hidden = true;
      if (motion && !reduced.matches) {
        this.animate(scene, sequence).catch(() => {});
        if (motion === "shake") {
          this.shake = this.layer.animate(
            [0, -1, .78, -.54, .32, -.16, 0].map(n => ({
              transform: `scale(${1 + Math.abs(n) * .019}) translate(${n * .62}%, ${n * .26}%)`
            })), 265
          );
        }
      }
      for (const id of upcoming) if (id !== scene && !cache.has(id)) frame(id).catch(() => {});
    } catch {
      if (sequence !== this.sequence) return;
      this.notice.textContent = "畫面載入失敗，請檢查網路或重新整理。";
      this.notice.hidden = false;
    } finally {
      clearTimeout(loading);
    }
  }
}
