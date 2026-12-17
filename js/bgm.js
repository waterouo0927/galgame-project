import { mediaURL } from "./stage.js";
import { tracks } from "./tracks.js";

let context, master, current, requested;
let volume = .2;
let lastHover = -Infinity;

function release(track) {
  track.audio.pause();
  track.gain.disconnect();
  URL.revokeObjectURL(track.audio.src);
  track.audio.removeAttribute("src");
  track.audio.load();
}

function fade(track, level, seconds) {
  const now = context.currentTime;
  const gain = track.gain.gain;
  const from = gain.value;
  gain.cancelScheduledValues(now);
  gain.setValueAtTime(from, now);
  gain.linearRampToValueAtTime(level, now + seconds);
  if (!level) setTimeout(() => release(track), seconds * 1000 + 80);
}

export async function playMusic(id) {
  if (id === requested?.id) return;
  const request = requested = { id };
  if (!id) {
    if (current) fade(current, 0, .75);
    current = null;
    return;
  }
  if (current?.id === id) return;
  let next;
  try {
    context ??= new AudioContext();
    if (!master) {
      master = context.createGain();
      master.gain.value = volume;
      master.connect(context.destination);
    }
    if (context.state === "suspended") await context.resume();
    if (request !== requested) return;
    const url = await mediaURL("music-" + id, "audio/mpeg");
    if (request !== requested) return URL.revokeObjectURL(url);
    const audio = new Audio(url);
    const gain = context.createGain();
    next = { id, audio, gain };
    gain.gain.value = 0;
    audio.loop = true;
    context.createMediaElementSource(audio).connect(gain).connect(master);
    await audio.play();
    if (request !== requested) return release(next);
    if (current) fade(current, 0, 1.6);
    fade(next, tracks[id].level, 1.6);
    current = next;
  } catch (error) {
    if (next) release(next);
    if (request !== requested) return;
    requested = null;
    throw error;
  }
}

export function musicVolume(value) {
  volume = value / 100;
  if (master) master.gain.setTargetAtTime(volume, context.currentTime, .025);
}

function effectTime() {
  context ??= new AudioContext();
  if (context.state === "suspended") context.resume().catch(() => {});
  return context.currentTime;
}

function pulse(start, duration, from, to, peak) {
  const sound = context.createOscillator();
  const gain = context.createGain();
  const end = start + duration;
  sound.frequency.setValueAtTime(from, start);
  sound.frequency.exponentialRampToValueAtTime(to, end);
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(peak, start + .005);
  gain.gain.exponentialRampToValueAtTime(.0001, end);
  sound.connect(gain).connect(context.destination);
  sound.start(start);
  sound.stop(end);
}

export function playEffect(volume, hover = false) {
  if (!volume || !window.AudioContext) return;
  const time = performance.now();
  if (hover && (time - lastHover < 75 || !navigator.userActivation?.hasBeenActive)) return;
  if (hover) lastHover = time;
  if (hover) pulse(effectTime(), .052, 1060, 1220, volume * .00055);
  else pulse(effectTime(), .085, 740, 520, volume * .0013);
}

export function playUnlock(volume) {
  if (!volume || !window.AudioContext) return;
  const latch = effectTime() + .12;
  pulse(latch, .08, 440, 82, volume * .002);
  pulse(latch + .054, .51, 1340, 1315, volume * .0014);
  pulse(latch + .054, .24, 3131, 3090, volume * .00055);
}
