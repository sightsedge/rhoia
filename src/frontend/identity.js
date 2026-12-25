import { artwork } from './artwork.js';
import { menuItems } from './catalog.js';
import { panels } from './panels.js';
import { freePlay } from './free-play.js';
import { Wheel } from './wheel.js';
import {
  bindVolumes,
  cue,
  fadeMusic,
  levels,
  music,
  resetMusic,
  unlock,
} from './audio.js';
const $ = (id) => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const portrait = matchMedia('(orientation: portrait)');
const scenes = menuItems.map((item) => item.scene);

async function animate(el, frames, duration, easing = 'ease-in') {
  if (reduced.matches) return;
  await el.animate(frames, { duration, easing }).finished.catch(() => {});
}
export function identity({ ready, start, exit, preview, resume, vitals }) {
  const root = $('frontend'),
    curtain = $('curtain'),
    splash = $('splash');
  let current = 'boot',
    busy = false,
    activeWheel;
  bindVolumes();
  const art = artwork();
  const windows = panels({ resume, vitals, quit, leave: () => leave('main') });
  const play = freePlay({ show, launch, preview });
  const focusMain = (i) => {
    art.focus(scenes[i], [scenes.at(i - 1), scenes[(i + 1) % scenes.length]]);
  };
  const main = new Wheel(
    $('main-wheel'),
    menuItems,
    0,
    (i) => {
      cue('focus');
      focusMain(i);
      const cursor = $('cursor');
      cursor.classList.remove('hit');
      void cursor.offsetWidth;
      cursor.classList.add('hit');
    },
    () => {
      if (busy || windows.active() || portrait.matches) return;
      cue('confirm');
      const scene = scenes[main.index];
      if (scene === 'campaign') windows.show('soon');
      else if (scene === 'quit') windows.show('quit');
      else if (scene === 'free') play.open(0);
      else show(scene);
    },
  );

  function quit() {
    clearTimeout(splashTimer);
    splash.contentWindow.SESplash?.cancel();
    resetMusic();
    play.reset();
    $('main').hidden = true;
    $('frontError').hidden = true;
    main.reset();
    art.focus('campaign');
    activeWheel = null;
    current = root.dataset.screen = 'boot';
    $('boot').hidden = false;
    $('start').focus({ preventScroll: true });
  }

  async function show(id, prepare) {
    if (busy || windows.active()) return;
    busy = true;
    const previous = $(current);
    root.inert = true;
    if (current === 'title') await art.depart();
    else if (current !== 'combat' && previous && !previous.hidden) {
      await animate(previous, [{ opacity: 1 }, { opacity: 0 }], 240);
    }
    if (previous) previous.hidden = true;
    current = root.dataset.screen = id;
    activeWheel = id === 'main' ? main : null;
    if (id !== 'select') preview(id);
    if (prepare) activeWheel = prepare();
    if (id === 'main') focusMain(main.index);
    art.compose(id);
    const next = $(id);
    next.hidden = false;
    if (id !== 'main' && id !== 'title') {
      await animate(
        next,
        [
          { opacity: 0, transform: 'translateY(7px)' },
          { opacity: 1, transform: 'none' },
        ],
        360,
        'cubic-bezier(.22,.75,.25,1)',
      );
    }
    busy = false;
    root.inert = false;
    const target =
      activeWheel?.element.querySelector('[data-pos="0"]') ||
      next.querySelector('input,button');
    target?.focus({ preventScroll: true });
  }
  function back() {
    if (busy || windows.active()) return;
    if (current === 'main') return windows.show('quit');
    if (current === 'title' || current === 'boot') return;
    cue('return');
    if (current === 'select' || current === 'review') return play.back(current);
    show('main');
  }
  for (const b of root.querySelectorAll('[data-back]')) b.onclick = back;
  $('title').onclick = () => {
    if (busy || portrait.matches || art.skipReveal()) return;
    cue('confirm');
    show('main');
  };
  document.addEventListener(
    'pointerdown',
    () => document.body.classList.remove('keys'),
    true,
  );
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Tab' || e.key.startsWith('Arrow'))
        document.body.classList.add('keys');
      if (e.repeat && ['Enter', ' ', 'Escape'].includes(e.key))
        e.preventDefault();
    },
    true,
  );
  document.addEventListener('keydown', (e) => {
    if (
      root.hidden ||
      windows.active() ||
      e.defaultPrevented ||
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
  let splashTimer;
  function reveal() {
    if (current !== 'splash') return;
    splash.contentWindow.SESplash?.cancel();
    splash.hidden = true;
    current = root.dataset.screen = 'title';
    clearTimeout(splashTimer);
    art.compose('title');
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
    splashTimer = setTimeout(reveal, 5500);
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
    windows.close();
    if (current === 'combat') {
      exit();
      root.hidden = false;
      music(true);
    }
    if (current !== id) await show(id);
  }
  window.ARNAGAFrontend = {
    getConfig: play.getConfig,
    showMenu: () => leave('main'),
    showTitle: () => leave('title'),
  };
  return {
    pause() {
      if (busy || current !== 'combat' || windows.active() || portrait.matches)
        return false;
      windows.show('pausePanel');
      return true;
    },
    close: windows.close,
  };
}
