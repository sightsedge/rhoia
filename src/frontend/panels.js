import { cue } from './audio.js';
import { ALMAR_ATTACKS } from '../manifestation.js';
import { strainCost } from '../combat-math.js';
import { COMBO_WINDOW } from '../swordsmanship.js';
import { RECOVERY_QTE } from '../recovery-math.js';
import { SKILLS } from '../skills.js';

const $ = (id) => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const portrait = matchMedia('(orientation: portrait)');
const focus = (node) => node?.focus({ preventScroll: true });

async function fade(node, from, to, duration) {
  if (reduced.matches) return;
  await node
    .animate([{ opacity: from }, { opacity: to }], {
      duration,
      easing: to ? 'ease-out' : 'ease-in',
    })
    .finished.catch(() => {});
}

function bindControls() {
  const tabs = Array.from($('tabs').querySelectorAll('button'));
  function select(tab, animate = true) {
    for (const button of tabs) {
      const active = tab === button;
      button.tabIndex = active ? 0 : -1;
      button.setAttribute('aria-selected', String(active));
      const panel = $(button.getAttribute('aria-controls'));
      panel.hidden = !active;
      if (active && animate) fade(panel, 0, 1, 180);
    }
    if (animate) {
      focus(tab);
      cue('focus');
    }
  }
  for (const button of tabs) button.onclick = () => select(button);
  $('tabs').onkeydown = (event) => {
    const delta = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!delta) return;
    event.preventDefault();
    select(
      tabs[(tabs.indexOf(event.target) + delta + tabs.length) % tabs.length],
    );
  };
  return (vitals) => {
    select(tabs[0], false);
    $('chain')
      .querySelectorAll('div')
      .forEach((step, i) => {
        const attack = ALMAR_ATTACKS[i];
        step.querySelector('strong').textContent = attack.label;
        step.querySelector('span').textContent = Math.round(
          strainCost(vitals, attack.strain),
        );
      });
    $('comboWindow').textContent = COMBO_WINDOW;
    $('pinTime').textContent = SKILLS.stay.pin;
    $('recoveryTime').textContent = RECOVERY_QTE.window;
  };
}

// A single band sits outside both inert roots. A submenu replaces its contents
// without ever resuming the encounter or exposing the carousel beneath it.
export function panels({ resume, quit, leave, vitals }) {
  const cover = $('pauseCover');
  const band = $('band');
  const controls = bindControls();
  let panel,
    owner,
    returnTo,
    busy = false;
  const active = () => !cover.hidden;
  function show(id, target) {
    const first = !active();
    if (first) {
      const menu = id === 'soon' || id === 'quit';
      owner = $(menu ? 'frontend' : 'gameplay');
      returnTo = menu
        ? $('main-wheel').querySelector('[data-pos="0"]')
        : $('pause');
      owner.inert = true;
    }
    if (panel) panel.hidden = true;
    panel = $(id);
    if (id === 'controls') controls(vitals());
    if (id === 'options') $('pauseMix').append($('mix'));
    if (id === 'debug') $('debugNotice').hidden = true;
    const heading = panel.querySelector('h1');
    heading.id = id + '-heading';
    band.setAttribute('aria-labelledby', heading.id);
    cover.hidden = panel.hidden = false;
    cover.dataset.panel = id;
    cover.scrollTop = 0;
    fade(first ? cover : panel, 0, 1, first ? 230 : 180);
    focus(target || panel.querySelector('input,select,button'));
  }

  function close() {
    if (!active()) return;
    cover.hidden = panel.hidden = true;
    owner.inert = false;
    panel = null;
    delete cover.dataset.panel;
    $('fullMix').append($('mix'));
    focus(returnTo);
  }

  async function back() {
    if (busy || !active()) return;
    cue('return');
    const parentButton = $('pausePanel').querySelector(
      '[data-do="' + panel.id + '"]',
    );
    if (parentButton) {
      show('pausePanel', parentButton);
      return;
    }
    busy = true;
    const unpause = panel.id === 'pausePanel';
    await fade(cover, 1, 0, 165);
    close();
    if (unpause) resume();
    busy = false;
  }

  async function changeScene(action) {
    busy = true;
    const curtain = $('blackout');
    curtain.hidden = false;
    await fade(curtain, 0, 1, 260);
    close();
    action();
    await fade(curtain, 1, 0, 270);
    curtain.hidden = true;
    busy = false;
  }
  cover.addEventListener('click', (event) => {
    const button = event.target.closest('[data-do]');
    if (!button || busy || !panel?.contains(button) || portrait.matches) return;
    const action = button.dataset.do;
    if (action === 'back') return back();
    cue('confirm');
    if (action === 'quit') return changeScene(quit);
    if (action === 'home') return changeScene(leave);
    show(action);
  });
  document.addEventListener('keydown', (event) => {
    if (!active()) return;
    if (
      busy ||
      portrait.matches ||
      (event.repeat && ['Enter', ' '].includes(event.key))
    ) {
      event.preventDefault();
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      back();
    } else if (event.key === 'Tab') {
      event.preventDefault();
      const targets = Array.from(
        panel.querySelectorAll('button,select,input'),
      ).filter(
        (item) =>
          item.tabIndex >= 0 && !item.disabled && !item.closest('[hidden]'),
      );
      const next =
        targets.indexOf(document.activeElement) + (event.shiftKey ? -1 : 1);
      focus(targets[(next + targets.length) % targets.length]);
    }
  });
  return { show, active, close };
}
