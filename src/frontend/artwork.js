// The title and the carousel use one drawing, mounted at a different size
// only after the previous composition has completely disappeared.
const base = new URL('../../assets/identity/', import.meta.url);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

export function artwork() {
  const title = document.getElementById('title');
  const main = document.getElementById('main');
  const sigil = title.querySelector('.sigil');
  const paintings = document.getElementById('paintings');
  const campaign = paintings.firstElementChild;
  const images = new Map([['campaign', campaign]]);
  let requested = 'campaign';
  let started = 0;

  // Internal SVG files only. Static images remain visible if a request fails.
  async function loadVector(holder, asset) {
    try {
      const response = await fetch(new URL(asset, base));
      if (!response.ok) return;
      const svg = new DOMParser().parseFromString(
        await response.text(),
        'image/svg+xml',
      ).documentElement;
      if (svg.localName !== 'svg') return;
      // A slow response must not restart the reveal over a finished title.
      if (title.classList.contains('depart') && title.contains(holder)) return;
      svg.dataset.phase =
        main.contains(holder) || !title.hidden ? 'idle' : 'in';
      holder.replaceChildren(document.importNode(svg, true));
    } catch {
      // Keep the image fallback and allow entry even when offline.
    }
  }
  loadVector(sigil, 'arnaga-diagram.svg');
  loadVector(title.querySelector('.name'), 'arnaga-title.svg');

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

  async function focus(scene, adjacent = []) {
    requested = scene;
    const image = preload(scene);
    adjacent.forEach(preload);
    if (!image.complete || !image.naturalWidth) {
      try {
        await image.decode();
      } catch {
        // Retain the last painted scene. Retry on the next visit.
        if (images.get(scene) === image) images.delete(scene);
        return;
      }
    }
    if (requested !== scene || image.classList.contains('on')) return;
    if (!paintings.contains(image)) {
      paintings.append(image);
      void image.offsetWidth;
    }
    for (const layer of paintings.children)
      layer.classList.toggle('on', layer === image);
  }

  function compose(screen) {
    if (screen === 'title') {
      title.prepend(sigil);
      title.classList.remove('depart');
      for (const svg of title.querySelectorAll('svg')) svg.dataset.phase = 'in';
      focus('campaign', ['free', 'quit']);
      started = performance.now();
    } else if (screen === 'main') {
      main.prepend(sigil);
      if (sigil.querySelector('svg'))
        sigil.querySelector('svg').dataset.phase = 'idle';
      main.classList.add('rising');
    }
  }

  function skipReveal() {
    if (reduced.matches || performance.now() - started >= 2500) return false;
    for (const animation of [
      ...title.getAnimations({ subtree: true }),
      ...paintings.getAnimations(),
    ]) {
      if (animation.effect.getTiming().iterations !== Infinity)
        animation.finish();
    }
    started = -Infinity;
    return true;
  }

  async function depart() {
    if (reduced.matches) return;
    title.style.setProperty(
      '--last-prompt',
      getComputedStyle(document.getElementById('enter')).opacity,
    );
    title.classList.add('depart');
    for (const svg of title.querySelectorAll('svg')) svg.dataset.phase = 'out';
    await new Promise((resolve) => setTimeout(resolve, 575));
  }
  return { compose, focus, skipReveal, depart };
}
