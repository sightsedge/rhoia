export function creditsRoll(reducedMotion) {
  const viewport = document.getElementById('credit-scroll');
  const toggle = document.getElementById('credit-toggle');
  let frame = 0;
  let previous;
  let position = 0;
  let holdUntil = 0;
  let finished = false;

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    previous = undefined;
  }

  function tick(now) {
    const bottom = viewport.scrollHeight - viewport.clientHeight;
    const speed = Math.min(48, Math.max(24, viewport.clientHeight * 0.1));
    if (previous !== undefined && now >= holdUntil) {
      position += (Math.min(now - previous, 64) / 1000) * speed;
      viewport.scrollTop = Math.min(position, bottom);
    }
    previous = now;
    if (position >= bottom) {
      stop();
      finished = true;
      toggle.textContent = 'Replay';
      return;
    }
    frame = requestAnimationFrame(tick);
  }

  function play(delay = 0) {
    holdUntil = performance.now() + delay;
    position = viewport.scrollTop;
    toggle.textContent = 'Pause';
    frame = requestAnimationFrame(tick);
  }

  function pause() {
    if (!frame) return;
    stop();
    toggle.textContent = 'Resume';
  }

  toggle.onclick = () => {
    if (frame) return pause();
    if (finished) {
      finished = false;
      viewport.scrollTop = 0;
      return play(1400);
    }
    play();
  };
  viewport.addEventListener('wheel', pause, { passive: true });
  viewport.addEventListener('touchstart', pause, { passive: true });
  viewport.addEventListener('keydown', (event) => {
    if (
      [
        'ArrowUp',
        'ArrowDown',
        'PageUp',
        'PageDown',
        'Home',
        'End',
        ' ',
      ].includes(event.key)
    )
      pause();
  });
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) pause();
  });

  return {
    open() {
      stop();
      finished = false;
      viewport.scrollTop = 0;
      if (reducedMotion.matches) toggle.textContent = 'Play';
      else play(1400);
    },
    stop,
  };
}
