import { freePlay } from './free-play.js';
import { Wheel } from './wheel.js';
import { bindVolumes, cue, fadeMusic, levels, music, unlock } from './audio.js';
const $ = (id) => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const portrait = matchMedia('(orientation: portrait)');
const names = ['Free Play', 'Settings', 'Credits'];
const descriptions = [
  'Choose a practitioner, arena and encounter.',
  'Adjust music and sound effects.',
  'An account by Sight’s Edge Softworks.',
];

async function animate(el, frames, duration, easing = 'ease-in') {
  if (reduced.matches) return;
  await el.animate(frames, { duration, easing }).finished.catch(() => {});
}
export function identity({ ready, start, exit, preview }) {
  const root = $('frontend'),
    curtain = $('curtain'),
    splash = $('splash');
  let current = 'boot',
    busy = false,
    activeWheel;
  bindVolumes();
  function describe(i) {
    $('main-name').textContent = names[i];
    $('main-desc').textContent = descriptions[i];
  }
  const main = new Wheel(
    $('main-wheel'),
    names,
    0,
    (i) => {
      cue('focus');
      describe(i);
    },
    () => {
      if (busy) return;
      cue('confirm');
      if (main.index === 0) play.open(0);
      else show(['', 'settings', 'credits'][main.index]);
    },
  );
  describe(0);
  const play = freePlay({ show, launch, preview });
  async function show(id, prepare) {
    if (busy) return;
    busy = true;
    const previous = $(current);
    root.inert = true;
    if (current === 'title' || id === 'title') {
      root.classList.remove('reveal');
      root.classList.add('changing-title');
    }
    if (current !== 'combat' && previous && !previous.hidden) {
      await animate(
        previous,
        [{ opacity: 1 }, { opacity: 0, filter: 'blur(3px)' }],
        320,
      );
      previous.hidden = true;
    }
    root.classList.remove('reveal');
    current = id;
    root.dataset.screen = id;
    root.classList.remove('changing-title');
    activeWheel = id === 'main' ? main : null;
    if (id !== 'select') preview(id);
    if (prepare) activeWheel = prepare();
    const next = $(id);
    next.hidden = false;
    await animate(
      next,
      [
        { opacity: 0, transform: 'translateY(7px)' },
        { opacity: 1, transform: 'none' },
      ],
      550,
      'cubic-bezier(.22,.75,.25,1)',
    );
    busy = false;
    root.inert = false;
    next
      .querySelector('[tabindex="0"],input,button:not([tabindex])')
      ?.focus({ preventScroll: true });
  }
  function back() {
    if (busy || current === 'title' || current === 'boot') return;
    cue('return');
    if (current === 'select' || current === 'review') return play.back(current);
    show(current === 'main' ? 'title' : 'main');
  }
  for (const b of root.querySelectorAll('[data-back]')) b.onclick = back;
  $('enter').onclick = () => {
    if (!busy) {
      cue('confirm');
      show('main');
    }
  };
  document.addEventListener('keydown', (e) => {
    if (
      root.hidden ||
      busy ||
      portrait.matches ||
      (e.target.matches('input') && e.key !== 'Escape')
    )
      return;
    if (e.key === 'Escape') {
      e.preventDefault();
      back();
    }
    if (
      activeWheel &&
      !e.defaultPrevented &&
      ['ArrowUp', 'ArrowDown'].includes(e.key)
    ) {
      e.preventDefault();
      activeWheel.step(e.key === 'ArrowUp' ? -1 : 1);
    }
  });
  function reveal() {
    if (current !== 'splash') return;
    splash.contentWindow.SESplash?.cancel();
    splash.hidden = true;
    current = root.dataset.screen = 'title';
    root.classList.add('reveal');
    $('title').hidden = false;
    preview('title');
    music(true);
    cue('reveal');
    $('enter').focus({ preventScroll: true });
    busy = false;
  }
  $('start').onclick = () => {
    if (busy || portrait.matches) return;
    busy = true;
    unlock();
    $('boot').hidden = true;
    splash.hidden = false;
    current = root.dataset.screen = 'splash';
    setTimeout(reveal, 5500);
    try {
      splash.contentDocument.querySelector('audio').volume = levels.effects;
      splash.contentWindow.SESplash.play({
        silent: levels.effects === 0,
        onComplete: reveal,
      });
    } catch {
      reveal();
    }
  };
  const loaded = () => ($('start').disabled = false);
  splash.onload = loaded;
  if (splash.contentWindow.SESplash) loaded();
  setTimeout(loaded, 4500);
  async function launch(config) {
    if (busy || portrait.matches) return;
    busy = true;
    root.inert = true;
    curtain.hidden = false;
    cue('begin');
    fadeMusic(reduced.matches ? 0 : 0.85);
    await animate(curtain, [{ opacity: 0 }, { opacity: 1 }], 900);
    music(false);
    const waiting = setTimeout(() => ($('loadingArena').hidden = false), 350);
    const available = await ready;
    clearTimeout(waiting);
    $('loadingArena').hidden = true;
    if (!available) {
      busy = false;
      root.inert = false;
      curtain.hidden = true;
      music(true);
      $('frontError').hidden = false;
      return;
    }
    start(config);
    window.dispatchEvent(
      new CustomEvent('arnaga:launch', { detail: { ...config } }),
    );
    $(current).hidden = true;
    current = root.dataset.screen = 'combat';
    await animate(curtain, [{ opacity: 1 }, { opacity: 0 }], 500, 'ease-out');
    root.hidden = true;
    curtain.hidden = true;
    busy = false;
  }
  async function leave(id) {
    if (busy || current === 'boot' || current === 'splash') return;
    if (current === 'combat') {
      cue('return');
      exit();
      root.hidden = false;
      music(true);
    }
    if (current !== id) await show(id);
  }
  $('toMenu').onclick = () => leave('main');
  window.ARNAGAFrontend = {
    getConfig: play.getConfig,
    showMenu: () => leave('main'),
    showTitle: () => leave('title'),
  };
}
