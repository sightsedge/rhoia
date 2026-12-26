import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as settle } from 'node:timers/promises';
import { readFile } from 'node:fs/promises';
import { Wheel } from '../src/frontend/wheel.js';
import { exemplars, menuItems, stages } from '../src/frontend/catalog.js';

function carousel(t, items = menuItems) {
  const old = {
    document: globalThis.document,
    matchMedia: globalThis.matchMedia,
  };
  t.after(() => Object.assign(globalThis, old));
  globalThis.matchMedia = () => ({ matches: true });
  globalThis.document = {
    createElement: () => ({
      dataset: {},
      style: { setProperty() {} },
      setAttribute(k, v) {
        this[k] = String(v);
      },
      set textContent(v) {
        this.text = v;
        this.badge = null;
      },
      append(node) {
        this.badge = node.text;
      },
      closest() {
        return this;
      },
    }),
  };
  const element = {
    replaceChildren() {},
    contains() {
      return false;
    },
    closest() {
      return this.inert;
    },
    setPointerCapture() {},
  };
  const events = [];
  const wheel = new Wheel(
    element,
    items,
    0,
    (i) => events.push(i),
    () => events.push('confirm'),
  );
  const row = (pos) => wheel.nodes.find((r) => +r.dataset.pos === pos);
  function pointer(y, pos = 0) {
    return {
      isPrimary: true,
      button: 0,
      pointerId: 1,
      clientX: 50,
      clientY: y,
      target: row(pos),
      preventDefault() {},
    };
  }
  return { element, wheel, row, pointer, events };
}

test('main menu wraps both ways and Quit reset restores the Coming Soon badge', async (t) => {
  const { wheel, row, events } = carousel(t);
  for (const d of [-1, -1, -1, -1, -1, 1]) {
    wheel.step(d);
    await settle(0);
    assert.equal(row(0)['aria-current'], 'true');
    assert.deepEqual(
      wheel.nodes.filter((r) => r.tabIndex === 0),
      [row(0)],
    );
    assert.equal(
      wheel.nodes.filter((r) => r['aria-hidden'] === 'false').length,
      3,
    );
    assert.deepEqual(
      wheel.nodes.filter((r) => r.badge).map((r) => r.text),
      ['The Journey'],
    );
  }
  assert.deepEqual(events, [4, 3, 2, 1, 0, 1]);
  assert.equal(row(0).text, 'The Arena');
  wheel.reset();
  assert.equal(row(-1).text, 'Quit');
  assert.equal(row(0).badge, 'Coming Soon');
  assert.equal(wheel.index, 0);
});

test('one swipe changes focus once, canceled gestures and taps through a dialog do nothing', async (t) => {
  const { element, pointer, events, row } = carousel(t);
  element.onpointerdown(pointer(80));
  element.onpointermove(pointer(15));
  element.onpointerup(pointer(15));
  element.onclick({ target: row(0), detail: 1 });
  await settle(0);
  element.onpointerdown(pointer(60));
  element.onpointercancel(pointer(60));
  element.onpointerup(pointer(60));
  element.inert = true;
  element.onclick({ target: row(0), detail: 0 });
  element.onkeydown({ key: 'ArrowUp', preventDefault() {} });
  assert.deepEqual(events, [1]);
  element.inert = false;
  element.onpointerdown(pointer(70));
  element.onpointerup(pointer(72));
  element.onclick({ target: row(0), detail: 1 });
  assert.deepEqual(events, [1, 'confirm']);
});

test('a one-item wheel hides duplicate rows', (t) => {
  const { wheel, row, events } = carousel(
    t,
    stages[0].items.map((i) => i.label),
  );
  wheel.step(1);
  wheel.pick(row(0));
  assert.deepEqual(events, ['confirm']);
  assert.equal(row(0).text, 'Almar');
  assert.equal(row(1)['aria-hidden'], 'true');
  assert.equal(row(-1)['aria-hidden'], 'true');
});

test('each main-menu entry has its own packaged WebP scene', async () => {
  const scenes = menuItems.map((i) => i.scene);
  assert.deepEqual(scenes, ['campaign', 'free', 'settings', 'credits', 'quit']);
  for (const scene of scenes) {
    const file = new URL(
      '../assets/identity/scenes/' + scene + '.webp',
      import.meta.url,
    );
    const data = await readFile(file);
    assert.equal(data.toString('ascii', 8, 12), 'WEBP', scene);
    assert.equal(data.readUInt32LE(4) + 8, data.length, scene);
  }
});

test('every Exemplar has a packaged portrait with transparency', async () => {
  for (const { id } of exemplars) {
    const file = new URL(
      '../assets/identity/exemplars/' + id + '.webp',
      import.meta.url,
    );
    const data = await readFile(file);
    assert.equal(data.toString('ascii', 8, 16), 'WEBPVP8X', id);
    assert.equal(data.readUInt32LE(4) + 8, data.length, id);
    assert.ok(data[20] & 0x10, id);
  }
});
