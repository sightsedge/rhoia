import { stages } from './catalog.js';

// Temporary developer tools. The picker retains the original paired presets.
// Restart uses the active Free Play layout, independent of picker changes.
export function bindDebug({ load, restart, discharge, toggleColliders }) {
  const panel = document.getElementById('debug');
  const picker = document.getElementById('encounterSelect');
  const colliders = document.getElementById('colliderToggle');
  const fullscreen = document.getElementById('full');
  const notice = document.getElementById('debugNotice');
  for (const { id, label } of stages.find((s) => s.key === 'encounter').items) {
    picker.add(new Option(label, id));
  }
  document.getElementById('loadEncounter').onclick = () => load(picker.value);
  document.getElementById('reset').onclick = restart;
  for (const button of panel.querySelectorAll('[data-blast]')) {
    button.onclick = () => discharge(Number(button.dataset.blast));
  }
  function showColliders(on) {
    colliders.textContent = on ? 'Colliders On' : 'Colliders Off';
    colliders.setAttribute('aria-pressed', String(on));
  }
  colliders.onclick = () => showColliders(toggleColliders());
  document.addEventListener('fullscreenchange', () => {
    fullscreen.textContent = document.fullscreenElement
      ? 'Exit Fullscreen'
      : 'Fullscreen';
  });
  fullscreen.onclick = async () => {
    notice.hidden = true;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      notice.textContent =
        'Use your browser’s fullscreen option on this device.';
      notice.hidden = false;
    }
  };
  return {
    reset(encounter, arena) {
      picker.value = encounter;
      document.getElementById('physicsTools').hidden = arena !== 'proving';
      showColliders(false);
    },
  };
}
