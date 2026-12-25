import test from 'node:test';
import assert from 'node:assert/strict';
import {
  beginFullscreen,
  openingClock,
  openingFrame,
  pupilOrigin,
} from '../src/frontend/opening.js';
import { menuItems, stages, newSelection } from '../src/frontend/catalog.js';

test('begin requests fullscreen synchronously once and tolerates rejection or missing APIs', async () => {
  const calls = [];
  const doc = {
    documentElement: {
      requestFullscreen(options) {
        calls.push(options);
        return Promise.reject(new Error('Denied'));
      },
    },
  };
  const result = beginFullscreen(doc);
  assert.deepEqual(calls, [{ navigationUI: 'hide' }]);
  await result;
  doc.fullscreenElement = doc.documentElement;
  await beginFullscreen(doc);
  await beginFullscreen({ documentElement: {} });
  assert.equal(calls.length, 1);
});

test('the eye diamond starts on the studio pupil across landscape aspect ratios', () => {
  for (const [w, h] of [
    [480, 242],
    [960, 540],
    [844, 390],
    [1024, 768],
  ]) {
    const size = Math.min(h * 0.81, w * 0.58),
      s = Math.min(w / 960, h / 540);
    const { x, y, r } = pupilOrigin(w, h, size);
    const screenX = w / 2 + ((x - 500) * size) / 1000;
    const screenY = 0.46 * h + ((y - 500) * size) / 1000;
    assert.ok(Math.abs(screenX - ((w - 960 * s) / 2 + 528 * s)) < 0.01);
    assert.ok(Math.abs(screenY - ((h - 540 * s) / 2 + 202.2 * s)) < 0.01);
    assert.ok(Math.abs((r * size) / 1000 - 21.6 * s) < 0.01);
  }
});

test('the handoff leads into the diagram, upper line and first musical accent', () => {
  assert.equal(openingFrame(3.55).pupil, 1);
  assert.equal(openingFrame(4.65).handoff, 1);
  assert.equal(openingFrame(5.1).pupil, 0);
  assert.equal(openingFrame(6.76).drawMs, 1920);
  assert.equal(openingFrame(6.76).kicker, 1);
  assert.equal(openingFrame(6.76).edge, 0);
  assert.ok(openingFrame(7.2).edge > 0 && openingFrame(7.2).edge < 1);
  const reveal = openingFrame(7.52);
  assert.equal(reveal.edge, 1);
  assert.equal(reveal.castle, 1);
  assert.ok(reveal.first > 0.99);
  assert.equal(reveal.prompt, 0);
  assert.equal(openingFrame(8.94).prompt, 1);
});

test('the later pulse illuminates the ring without hiding the wordmark or prompt', () => {
  const peak = openingFrame(14.6);
  assert.equal(peak.echo, 1);
  assert.equal(peak.edge, 1);
  assert.equal(peak.prompt, 1);
  assert.ok(peak.sweep > 0 && peak.sweep < 1);
  assert.ok(peak.diagram > openingFrame(12).diagram);
  assert.equal(openingFrame(17).echo, 0);
  assert.equal(openingFrame(17).sweep, 1);
});

test('opening follows media time over dropped frames, short stalls and tab changes', () => {
  const tick = openingClock();
  assert.equal(tick(12, 0), 0);
  assert.equal(tick(14, 1.7), 1.7);
  assert.equal(tick(14.21, 1.7), 1.7);
  assert.equal(tick(14.4, 1.7, true), 1.7);
  assert.equal(tick(100, 1.7), 1.7);
  assert.equal(tick(106, 7.52), 7.52);
  assert.equal(tick(113.2, 14.6), 14.6);
});

test('unavailable audio cannot freeze or rewind the opening', () => {
  const tick = openingClock();
  tick(0, 0);
  tick(0.4, 0);
  const t = tick(0.8, 0);
  assert.ok(t > 0);
  assert.ok(tick(10, 0.2) > 8.94);
  assert.ok(tick(14, 0) > 12);
});

test('renamed modes keep stable scene and launch IDs', () => {
  assert.deepEqual(menuItems.slice(0, 2), [
    { label: 'The Journey', badge: 'Coming Soon', scene: 'campaign' },
    { label: 'The Arena', scene: 'free' },
  ]);
  assert.equal(
    stages.find((stage) => stage.key === 'arena').name,
    'Battleground',
  );
  assert.deepEqual(newSelection(), {
    character: 'almar',
    arena: 'baseline',
    encounter: 'baseline',
  });
});
