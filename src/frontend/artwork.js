import { decodeImage } from './loading.js';

// The title and the carousel use one drawing, mounted at a different size
// only after the previous composition has completely disappeared.
const base = new URL('../../assets/identity/', import.meta.url);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const touch = matchMedia('(pointer: coarse)');

export function artwork() {
  const title = document.getElementById('title');
  const main = document.getElementById('main');
  const sigil = title.querySelector('.sigil');
  const paintings = document.getElementById('paintings');
  const campaign = paintings.firstElementChild;
  const images = new Map([['campaign', campaign]]);
  const decoded = new Map();
  let requested = 'campaign';

  // Internal SVG files only. Static images remain visible if a request fails.
  async function loadVector(holder, asset) {
    try {
      const response = await fetch(new URL(asset, base), { signal: AbortSignal.timeout(10000) });
      if (!response.ok) return;
      const svg = new DOMParser().parseFromString(
        await response.text(),
        'image/svg+xml',
      ).documentElement;
      if (svg.localName !== 'svg') return;
      svg.dataset.phase = 'idle';
      holder.replaceChildren(document.importNode(svg, true));
    } catch {
      // Keep the image fallback and allow entry even when offline.
    }
  }
  const vectors = Promise.all([
    loadVector(sigil, 'arnaga-diagram.svg'),
    loadVector(title.querySelector('.name'), 'arnaga-title.svg'),
  ]);

  function preload(scene) {
    if (images.has(scene)) return images.get(scene);
    const image = new Image();
    image.className = 'scape';
    image.alt = '';
    image.dataset.pic = scene;
    image.decoding = 'async';
    image.src = new URL('scenes/' + scene + '.webp', base);
    images.set(scene, image);
    return image;
  }

  function loadScene(scene) {
    if (!decoded.has(scene)) decoded.set(scene, decodeImage(preload(scene)));
    return decoded.get(scene);
  }

  async function focus(scene) {
    requested = scene;
    const image = preload(scene);
    await loadScene(scene);
    if (requested !== scene) return;
    if (!paintings.contains(image)) {
      paintings.append(image);
      void image.offsetWidth;
    }
    for (const layer of paintings.children)
      layer.classList.toggle('on', layer === image);
  }

  async function prepare(scenes) {
    await Promise.all([vectors, ...scenes.map(loadScene)]);
  }

  function compose(screen) {
    if (screen === 'title') {
      title.prepend(sigil);
      title.classList.remove('depart');
      title.style.removeProperty('opacity');
      for (const svg of title.querySelectorAll('.rho-name, .rho-orbit'))
        svg.dataset.phase = 'idle';
    } else if (screen === 'main') {
      main.prepend(sigil);
      if (sigil.querySelector('svg'))
        sigil.querySelector('svg').dataset.phase = 'idle';
      main.classList.add('rising');
    }
  }

  async function depart() {
    if (reduced.matches) return;
    title.style.setProperty(
      '--last-prompt',
      getComputedStyle(document.getElementById('enter')).opacity,
    );
    title.classList.add('depart');
    if (touch.matches) {
      const fade = title.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 360,
        easing: 'ease-in',
        fill: 'forwards',
      });
      await fade.finished.catch(() => {});
      // Hold the finished frame until the controller hides the title.
      title.style.opacity = '0';
      fade.cancel();
      return;
    }
    for (const svg of title.querySelectorAll('.rho-name, .rho-orbit'))
      svg.dataset.phase = 'out';
    await new Promise((resolve) => setTimeout(resolve, 575));
  }
  return { compose, focus, prepare, depart };
}
