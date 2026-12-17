const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const cache = new Map();

export async function mediaURL(scene, type) {
  const res = await fetch("./stage", {
    method: "POST", headers: { "X-Scene": encodeURIComponent(scene) }, cache: "no-store"
  });
  if (!res.ok) throw Error(`素材載入失敗 (${res.status})`);
  return URL.createObjectURL(new Blob([await res.arrayBuffer()], { type }));
}

async function decode(scene) {
  const url = await mediaURL(scene, "video/mp4");
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.disablePictureInPicture = true;
  video.preload = "auto";
  try {
    await new Promise((resolve, reject) => {
      video.onloadeddata = resolve;
      video.onerror = () => reject(Error("無法解碼遊戲畫面"));
      video.src = url;
    });
    return video;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function clip(scene) {
  const entry = cache.get(scene) ?? decode(scene).catch(error => {
    cache.delete(scene);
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

  async show(scene, motion, upcoming = []) {
    const sequence = ++this.sequence;
    this.shake?.cancel();
    try {
      const video = await clip(scene);
      if (this.sequence !== sequence) return;
      const active = this.layer.firstElementChild;
      if (video !== active) {
        active?.pause();
        this.layer.replaceChildren(video);
        this.layer.dataset.scene = scene;
      }
      this.notice.hidden = true;
      this.layer.hidden = false;
      if (motion && !reduced.matches) {
        if (!video.ended && video.currentTime) video.currentTime = 0;
        video.play().catch(() => {});
        if (motion === "shake") {
          this.shake = this.layer.animate(
            [0, -1, .78, -.54, .32, -.16, 0].map(n => ({
              transform: `scale(${1 + Math.abs(n) * .019}) translate(${n * .62}%, ${n * .26}%)`
            })), 265
          );
        }
      } else if (video !== active || reduced.matches) {
        video.pause();
        if (video.currentTime || scene.endsWith("-走近")) video.currentTime = video.duration;
      }
      for (const id of upcoming) if (id !== scene && !cache.has(id)) clip(id).catch(() => {});
    } catch (error) {
      if (this.sequence !== sequence) return;
      console.warn(error);
      this.layer.hidden = true;
      this.notice.textContent = "插畫載入失敗，請用 Play.cmd 啟動後重新整理。";
      this.notice.hidden = false;
    }
  }
}
