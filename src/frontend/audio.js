const base = new URL('../../assets/identity/', import.meta.url);
function read(key, fallback) {
  try {
    const raw = localStorage.getItem('arnaga.' + key);
    if (raw !== null && Number.isFinite(+raw))
      return Math.min(1, Math.max(0, +raw));
  } catch {}
  return fallback;
}
export const levels = {
  music: read('music', 0.55),
  effects: read('effects', 0.8),
};
let context,
  musicBus,
  effectsBus,
  lastFocus,
  playing = false;
const sounds = new Map();
const theme = new Audio(new URL('theme.mp3', base));
theme.loop = true;
theme.preload = 'auto';
function setLevels() {
  if (musicBus) {
    musicBus.gain.cancelScheduledValues(0);
    musicBus.gain.setValueAtTime(levels.music, context.currentTime);
  } else theme.volume = levels.music;
  if (effectsBus) effectsBus.gain.value = levels.effects;
}
export function unlock() {
  try {
    if (!context) {
      context = new (window.AudioContext || window.webkitAudioContext)();
      effectsBus = context.createGain();
      effectsBus.connect(context.destination);
      musicBus = context.createGain();
      musicBus.connect(context.destination);
      context.createMediaElementSource(theme).connect(musicBus);
      for (const id of ['focus', 'return', 'confirm', 'begin']) {
        fetch(new URL(id + '.wav', base))
          .then((r) => r.arrayBuffer())
          .then((b) => context.decodeAudioData(b))
          .then((b) => sounds.set(id, b))
          .catch(() => {});
      }
      setLevels();
    }
    if (context.state !== 'running') context.resume().catch(() => {});
  } catch {
    theme.volume = levels.music;
  }
  if (playing && theme.paused && !document.hidden) theme.play().catch(() => {});
}
document.addEventListener('pointerdown', unlock, true);
document.addEventListener('keydown', unlock, true);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) theme.pause();
  else if (playing) unlock();
});
export function music(on) {
  playing = on;
  if (on) {
    setLevels();
    unlock();
  } else theme.pause();
}
export function musicTime() {
  return theme.currentTime;
}
export function resetMusic() {
  music(false);
  theme.currentTime = 0;
}
export function fadeMusic(seconds) {
  if (!musicBus) return;
  const t = context.currentTime;
  musicBus.gain.cancelScheduledValues(t);
  musicBus.gain.setValueAtTime(levels.music, t);
  musicBus.gain.linearRampToValueAtTime(0, t + seconds);
}
export function cue(id) {
  if (!sounds.has(id) || !levels.effects) return;
  const source = context.createBufferSource();
  source.buffer = sounds.get(id);
  const gain = context.createGain();
  gain.gain.value = {
    focus: 0.52,
    return: 0.78,
    confirm: 0.83,
    begin: 1,
  }[id];
  source.connect(gain).connect(effectsBus);
  if (id === 'focus') {
    if (lastFocus) {
      const t = context.currentTime;
      lastFocus.gain.gain.setTargetAtTime(0, t, 0.006);
      lastFocus.source.stop(t + 0.025);
    }
    lastFocus = { source, gain };
  }
  source.start();
}
export function bindVolumes() {
  for (const key of Object.keys(levels)) {
    const input = document.getElementById(key);
    input.value = Math.round(levels[key] * 100);
    const output = input.nextElementSibling;
    const paint = () => {
      output.value = input.value + '%';
      input.style.setProperty('--fill', output.value);
    };
    paint();
    input.oninput = () => {
      levels[key] = input.valueAsNumber / 100;
      paint();
      setLevels();
      try {
        localStorage.setItem('arnaga.' + key, String(levels[key]));
      } catch {}
      window.dispatchEvent(new Event('arnaga:volume'));
    };
    if (key === 'effects') input.onchange = () => cue('confirm');
  }
}
