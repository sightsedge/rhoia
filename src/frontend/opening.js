// Opening A. All cues are seconds into The Weight of Knowledge.
const clamp = (n) => Math.max(0, Math.min(1, n));
const mix = (a, b, p) => a + (b - a) * p;
function smooth(a, b, t) {
  const p = clamp((t - a) / (b - a));
  return (3 - 2 * p) * p * p;
}
function pulse(t, hit, length) {
  return smooth(hit - 0.2, hit, t) * (1 - smooth(hit, hit + length, t));
}

// Follow playback, including buffering and background pauses. If the browser
// refuses playback or the connection stalls, finish the visuals independently.
export function openingClock() {
  let elapsed = 0,
    last,
    stalled = 0,
    fallback = false;
  return (now, mediaTime, hidden = false) => {
    const delta = last === undefined ? 0 : Math.max(0, now - last);
    last = hidden ? undefined : now;
    if (hidden) return elapsed;
    if (mediaTime > elapsed) stalled = 0;
    else stalled += delta;
    if (stalled >= 0.6) fallback = true;
    elapsed = fallback ? elapsed + delta : Math.max(elapsed, mediaTime);
    return elapsed;
  };
}

// The eye uses a 960 × 540 viewBox. The chest is at (500,396) in a
// 1000-unit square. Convert via the actual viewport after fullscreen or resize.
export function pupilOrigin(width, height, size) {
  const scale = (Math.min(width / 960, height / 540) * 1000) / size;
  return {
    x: 500 + 48 * scale,
    y: 500 + (0.04 * height * 1000) / size - 67.8 * scale,
    r: 21.6 * scale,
  };
}

export function openingFrame(t) {
  const edge = smooth(6.805, 7.52, t) ** 1.26;
  const first = pulse(t, 7.5, 1.22);
  const echo = pulse(t, 14.6, 1.25);
  return {
    handoff: smooth(3.6, 4.65, t),
    pupil: smooth(3.41, 3.55, t) * (1 - smooth(4.65, 5.1, t)),
    castle: smooth(4.1, 7.52, t),
    diagram:
      smooth(4.56, 4.78, t) *
      (0.58 - 0.26 * smooth(6.42, 7.62, t) + 0.14 * echo),
    drawMs: 1920 * clamp((t * 1000 - 4610) / 2150),
    kicker: smooth(5.6, 6.62, t),
    edge,
    prompt: smooth(8.17, 8.94, t),
    first,
    echo,
    ripple: clamp((t - 14.25) / 1.74),
    sweep: clamp((t - 14.25) / 2.7),
  };
}

export async function beginFullscreen(doc) {
  if (doc.fullscreenElement || !doc.documentElement.requestFullscreen) return;
  try {
    await doc.documentElement.requestFullscreen({ navigationUI: 'hide' });
  } catch {
    // The opening and music must also work in embedded or windowed browsers.
  }
}

const $ = (id) => document.getElementById(id);
const alpha = (node, value) => {
  node.style.opacity = value;
};

export function opening({ musicTime, reduced, onTitle }) {
  const touch = matchMedia('(pointer: coarse)');
  const title = $('title'),
    studio = $('splash'),
    fx = $('openingFx');
  const scenery = $('scenery'),
    sigil = title.querySelector('.sigil');
  const name = title.querySelector('.name'),
    prompt = $('enter');
  const pupil = $('openingPupil'),
    glow = $('heartGlow'),
    star = $('heartStar');
  const ripple = $('heartRipple'),
    ring = $('ringLight');
  let origin,
    clock,
    request,
    drawing,
    elapsed = 0,
    running = false;

  function resize() {
    if (!running) return;
    const size = fx.getBoundingClientRect().width;
    origin = pupilOrigin(title.clientWidth, title.clientHeight, size || 1);
  }

  // Only release the looping guides. Playing a finished one-shot would draw
  // the entire figure a second time as the wordmark arrives.
  function settleDrawing() {
    if (!drawing) return;
    for (const a of drawing) {
      if (a.effect.getTiming().iterations === Infinity) {
        a.currentTime = 1920;
        a.play();
      } else a.finish();
    }
    drawing = null;
  }

  function draw(t, frame) {
    const { handoff, first, echo } = frame;
    const x = mix(origin.x, 500, handoff),
      y = mix(origin.y, 396, handoff);
    if (!pupil.hasAttribute('hidden')) {
      const radius = mix(origin.r, 10.7, handoff);
      pupil.setAttribute('transform', `translate(${x} ${y}) scale(${radius})`);
      const tint = smooth(3.55, 4, t);
      pupil.setAttribute(
        'fill',
        `rgb(${mix(243, 247, tint)} ${mix(240, 214, tint)} ${mix(231, 149, tint)})`,
      );
      alpha(pupil, frame.pupil);
      pupil.toggleAttribute('hidden', t >= 5.1);
    }
    glow.setAttribute('cx', x);
    glow.setAttribute('cy', y);
    glow.setAttribute('r', 50 + 53 * handoff + 82 * first + 103 * echo);
    alpha(
      glow,
      0.85 * smooth(3.56, 4.38, t) * (1 - smooth(4.65, 5.65, t)) +
        0.75 * first +
        0.63 * echo,
    );
    alpha(
      star,
      smooth(4.56, 4.78, t) *
        (0.1 + 0.84 * first + 0.65 * echo) *
        (1 - smooth(15.82, 16.17, t)),
    );
    alpha(
      ripple,
      0.33 * smooth(14.25, 14.56, t) * (1 - smooth(14.55, 15.99, t)),
    );
    ripple.setAttribute('r', 7 + 183 * (1 - (1 - frame.ripple) ** 3));
    alpha(ring, 0.75 * smooth(14.25, 14.6, t) * (1 - smooth(15.04, 16.95, t)));
    ring.setAttribute(
      'stroke-dashoffset',
      0.064 - 1.08 * (1 - (1 - frame.sweep) ** 1.7),
    );

    alpha(sigil, frame.diagram);
    if (t >= 4.56 && drawing === undefined) {
      const diagram = sigil.querySelector('svg');
      if (diagram) {
        diagram.dataset.phase = 'in';
        drawing = diagram.getAnimations({ subtree: true });
        for (const a of drawing) a.pause();
      }
    }
    if (drawing) {
      for (const a of drawing) a.currentTime = frame.drawMs;
      if (t >= 6.76) settleDrawing();
    }
    alpha(scenery, frame.castle);
    const kicker = name.querySelector('.rho-kicker'),
      word = name.querySelector('.rho-lettering');
    if (word && kicker) {
      alpha(name, 1);
      alpha(kicker, frame.kicker);
      alpha(word, frame.edge ** 0.85);
      // Avoid rasterizing clipped and blurred SVG paths on every touch frame.
      if (!touch.matches) {
        kicker.style.filter = frame.kicker === 1 ? 'none' : 'blur(' + 3.5 * (1 - frame.kicker) + 'px)';
        word.style.clipPath = frame.edge === 1 ? 'none' : 'inset(0 ' + 49.98 * (1 - frame.edge) + '%)';
        word.style.filter = frame.edge === 1 ? 'none' : 'blur(' + 4 * (1 - clamp((t - 6.805) / 0.715)) + 'px)';
      }
    } else alpha(name, frame.edge);
    alpha(prompt, frame.prompt);
    if (frame.prompt === 1) title.classList.remove('drawing');
  }

  function reveal() {
    if (studio.hidden) return;
    studio.hidden = true;
    onTitle();
  }
  function finish() {
    if (!running) return;
    running = false;
    cancelAnimationFrame(request);
    window.removeEventListener('resize', resize);
    document.removeEventListener('visibilitychange', visibility);
    reveal();
    fx.toggleAttribute('hidden', true);
    title.classList.remove('drawing');
    for (const el of [scenery, sigil, name, prompt])
      el.style.removeProperty('opacity');
    for (const path of name.querySelectorAll('.rho-kicker,.rho-lettering'))
      path.removeAttribute('style');
    settleDrawing();
    drawing = undefined;
  }
  function visibility() {
    clock(performance.now() / 1000, musicTime(), true);
  }
  function tick() {
    elapsed = clock(performance.now() / 1000, musicTime(), document.hidden);
    if (elapsed >= 16.95 || reduced.matches) return finish();
    if (!studio.hidden) {
      if (elapsed >= 4.1) reveal();
      else studio.contentWindow.SESplash.render(elapsed);
    }
    draw(elapsed, openingFrame(elapsed));
    request = requestAnimationFrame(tick);
  }
  function play() {
    running = true;
    elapsed = 0;
    studio.hidden = false;
    if (reduced.matches || !studio.contentWindow.SESplash?.render)
      return finish();
    fx.removeAttribute('hidden');
    pupil.removeAttribute('hidden');
    title.classList.add('drawing');
    clock = openingClock();
    resize();
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', visibility);
    tick();
  }
  function skip() {
    if (!running || elapsed >= 7.52) return false;
    finish();
    return true;
  }
  return { play, skip, finish };
}
