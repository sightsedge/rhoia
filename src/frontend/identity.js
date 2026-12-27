import { opening, beginFullscreen } from './opening.js';
import { artwork } from './artwork.js';
import { decodeImage, withDeadline } from './loading.js';
import { creditsRoll } from './credits.js';
import { menuItems } from './catalog.js';
import { panels } from './panels.js';
import { freePlay } from './free-play.js';
import { Wheel } from './wheel.js';
import {
  bindVolumes,
  cue,
  fadeMusic,
  musicTime,
  music,
  resetMusic,
} from './audio.js';
const $ = (id) => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const portrait = matchMedia('(orientation: portrait)');
const scenes = menuItems.map((item) => item.scene);

async function animate(el, frames, duration, easing = 'ease-in') {
  if (reduced.matches) return;
  await el.animate(frames, { duration, easing }).finished.catch(() => {});
}
export function identity({
  ready,
  start,
  enterCombat,
  exit,
  preview,
  preparePreview,
  resume,
  vitals,
}) {
  const root = $('frontend'),
    curtain = $('curtain'),
    splash = $('splash'),
    loading = $('loadingArena');
  let current = 'boot',
    busy = false,
    activeWheel;
  bindVolumes();
  const art = artwork();
  const credits = creditsRoll(reduced);
  const windows = panels({ resume, vitals, quit, leave: () => leave('main') });
  const play = freePlay({ show, launch, preview, refreshPreview });
  const focusMain = (i) => art.focus(scenes[i]);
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
    intro.finish();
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

  function showLoading(message) {
    loading.textContent = message;
    loading.hidden = false;
    curtain.hidden = false;
  }

  function hideLoading() {
    curtain.hidden = true;
    loading.hidden = true;
  }

  async function refreshPreview(screen, config) {
    if (busy) return;
    busy = true;
    root.inert = true;
    curtain.hidden = false;
    const timer = setTimeout(() => showLoading('Preparing the preview…'), 140);
    try {
      preview(screen, config);
      await preparePreview();
    } finally {
      clearTimeout(timer);
      hideLoading();
      root.inert = false;
      busy = false;
      activeWheel?.element.querySelector('[data-pos="0"]')?.focus({ preventScroll: true });
    }
  }

  async function show(id, prepare) {
    if (busy || windows.active()) return;
    busy = true;
    const previous = $(current);
    root.inert = true;
    if (current === 'credits') credits.stop();
    if (current === 'title') {
      intro.finish();
      await art.depart();
    } else if (current !== 'combat' && previous && !previous.hidden) {
      await animate(previous, [{ opacity: 1 }, { opacity: 0 }], 240);
    }
    if (previous) previous.hidden = true;
    const loadingTimer = setTimeout(() => showLoading('Preparing the screen…'), 140);
    curtain.hidden = false;
    current = root.dataset.screen = id;
    activeWheel = id === 'main' ? main : null;
    const next = $(id);
    try {
      if (id !== 'select') preview(id);
      const prepared = prepare?.();
      if (prepared?.then) await prepared;
      else if (prepare) activeWheel = prepared;
      if (id === 'main') await focusMain(main.index);
      if (id === 'title') await art.focus('campaign');
      if ((id === 'select' && next.dataset.stage !== 'character') || id === 'review') {
        await preparePreview();
      }
      art.compose(id);
    } finally {
      clearTimeout(loadingTimer);
      hideLoading();
    }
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
    if (id === 'credits') credits.open();
  }
  function back() {
    if (busy || windows.active()) return;
    if (current === 'main') return windows.show('quit');
    if (current === 'title' || current === 'boot' || current === 'splash')
      return;
    cue('return');
    if (current === 'select' || current === 'review') return play.back(current);
    show('main');
  }
  for (const b of root.querySelectorAll('[data-back]')) b.onclick = back;
  $('title').onclick = () => {
    if (busy || portrait.matches || intro.skip()) return;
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
  const intro = opening({
    musicTime,
    reduced,
    onTitle() {
      current = root.dataset.screen = 'title';
      $('enter').focus({ preventScroll: true });
    },
  });
  $('start').onclick = () => {
    if (busy || portrait.matches || current !== 'boot') return;
    // Both operations belong to the same user gesture. Never wait for one
    // promise before starting the other.
    music(true);
    void beginFullscreen(document);
    $('boot').hidden = true;
    current = root.dataset.screen = 'splash';
    art.compose('title');
    $('title').hidden = false;
    preview('title');
    intro.play();
    $('enter').focus({ preventScroll: true });
  };
  const splashReady = splash.contentWindow.SESplash
    ? Promise.resolve()
    : withDeadline(new Promise((resolve) => {
        splash.addEventListener('load', resolve, { once: true });
      }), 8000).catch(() => {});
  const startup = Promise.all([
    splashReady,
    art.prepare(scenes),
    withDeadline(document.fonts.load('500 16px Cinzel'), 8000).catch(() => {}),
    ...Array.from(document.querySelectorAll(
      '#main img, #title img, #settings img, #credits img, #pauseCover img, #exemplars img',
    )).map(decodeImage),
  ]);
  void startup.then(async () => {
    await art.focus('campaign');
    hideLoading();
    $('start').disabled = false;
  });

  async function launch(config) {
    if (busy || portrait.matches) return;
    busy = true;
    root.inert = true;
    $('frontError').hidden = true;
    curtain.hidden = false;
    cue('begin');
    fadeMusic(reduced.matches ? 0 : 0.85);
    await animate(curtain, [{ opacity: 0 }, { opacity: 1 }], 900);
    music(false);
    const waiting = setTimeout(() => showLoading('Preparing the encounter…'), 140);
    let available = false;
    try {
      if (await ready) {
        await start(config);
        available = true;
      }
    } catch (error) {
      console.warn('Encounter preparation failed', error);
      exit();
      preview('review');
      await preparePreview();
    } finally {
      clearTimeout(waiting);
      loading.hidden = true;
    }
    if (!available) {
      busy = false;
      root.inert = false;
      hideLoading();
      music(true);
      $('frontError').hidden = false;
      return;
    }
    $(current).hidden = true;
    current = root.dataset.screen = 'combat';
    window.dispatchEvent(
      new CustomEvent('arnaga:launch', { detail: { ...config } }),
    );
    await animate(curtain, [{ opacity: 1 }, { opacity: 0 }], 500, 'ease-out');
    root.hidden = true;
    hideLoading();
    root.inert = false;
    enterCombat();
    busy = false;
  }
  async function leave(id) {
    if (busy || current === 'boot' || current === 'splash') return;
    windows.close();
    if (current === 'combat') {
      exit();
      curtain.hidden = false;
      root.hidden = false;
      resetMusic();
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
