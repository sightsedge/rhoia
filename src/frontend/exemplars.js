import { newVitals } from '../combat-math.js';
import { PLAYER_MAX_SPEED } from '../instinct-math.js';
import { ALMAR_BA_RADIUS } from '../manifestation.js';
import { cue } from './audio.js';
import { decodeImage } from './loading.js';
import { exemplars } from './catalog.js';

const portraits = new URL('../../assets/identity/exemplars/', import.meta.url);
const $ = (id) => document.getElementById(id);

export function showExemplars(selected, onPreview) {
  const roster = $('roster');
  const art = $('portraits');
  const profile = $('exemplar-profile');
  const locked = $('exemplar-locked');
  let current = -1;

  function select(index) {
    if (index === current) return;
    const item = exemplars[index];
    if (current >= 0) {
      cue('focus');
      buttons[current].setAttribute('aria-pressed', 'false');
      images[current].hidden = true;
    }
    current = index;
    buttons[index].setAttribute('aria-pressed', 'true');
    images[index].hidden = false;
    profile.hidden = !item.playable;
    locked.hidden = item.playable;
    if (item.playable) {
      $('exemplar-name').textContent = item.label;
      $('epithet').textContent = item.description;
      $('exemplar-hp').textContent = newVitals().hp;
      $('exemplar-reach').textContent = ALMAR_BA_RADIUS.toFixed(1);
      $('exemplar-speed').textContent = PLAYER_MAX_SPEED.toFixed(1);
    }
    onPreview(item);
  }

  // Each silhouette uses the alpha of its own thumbnail source. Swapping
  // visibility avoids flashing the previous portrait during a rapid tap.
  const images = exemplars.map((item) => {
    const image = new Image();
    image.alt = '';
    image.hidden = true;
    image.dataset.exemplar = item.id;
    image.classList.toggle('silhouette', !item.playable);
    image.src = new URL(item.id + '.webp', portraits);
    return image;
  });
  const buttons = exemplars.map((item, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.exemplar = item.id;
    button.setAttribute('aria-pressed', 'false');
    button.setAttribute(
      'aria-label',
      item.label ?? 'Locked Exemplar ' + (index + 1),
    );
    const bust = document.createElement('span');
    bust.className = 'bust';
    const thumbnail = new Image();
    thumbnail.alt = '';
    thumbnail.src = images[index].src;
    bust.append(thumbnail);
    button.append(bust);
    if (!item.playable) {
      const lock = document.createElement('span');
      lock.className = 'padlock';
      lock.setAttribute('aria-hidden', 'true');
      button.append(lock);
    }
    button.onclick = () => select(index);
    return button;
  });
  art.replaceChildren(...images);
  roster.replaceChildren(...buttons);
  select(exemplars.indexOf(selected));

  roster.onkeydown = (event) => {
    const step = { ArrowDown: 3, ArrowUp: -3, ArrowLeft: -1, ArrowRight: 1 }[
      event.key
    ];
    if (!step) return;
    event.preventDefault();
    const index =
      (buttons.indexOf(event.target) + step + buttons.length) % buttons.length;
    buttons[index].focus({ preventScroll: true });
    select(index);
  };
  return Promise.all(
    [...images, ...roster.querySelectorAll('img')].map(decodeImage),
  );
}
