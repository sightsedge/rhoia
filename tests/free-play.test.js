import test from 'node:test';
import assert from 'node:assert/strict';
import {
  choice,
  exemplars,
  stages,
  newSelection,
} from '../src/frontend/catalog.js';
import { combat, resetCombat } from '../src/combat.js';
import { world } from '../src/world.js';
import { ENCOUNTERS } from '../src/enemy-types.js';
import { PROVING_LAYOUT } from '../src/prop-definitions.js';
import { arenaPreviews, menuScene } from '../src/frontend/preview.js';

test('The Arena exposes real lineups and one playable Exemplar', () => {
  assert.deepEqual(
    stages[0].items.map((i) => i.id),
    ['almar'],
  );
  assert.deepEqual(
    stages[2].items.map((i) => i.id),
    Object.keys(ENCOUNTERS),
  );
  const selection = newSelection();
  for (const stage of stages) assert.ok(choice(stage, selection));
});

for (const { id: arena } of stages[1].items) {
  for (const [encounter, { types }] of Object.entries(ENCOUNTERS)) {
    test(
      arena + ' / ' + encounter + ' launches and resets independently',
      () => {
        for (let pass = 0; pass < 2; pass++) {
          resetCombat(encounter, arena);
          assert.deepEqual(
            combat.enemies.map((e) => e.type),
            types,
          );
          assert.equal(
            world.dynamic.props.length,
            arena === 'proving' && !ENCOUNTERS[encounter].logistics ? PROVING_LAYOUT.length : 0,
          );
          assert.equal(world.dynamic.broken, 0);
          world.dynamic.broken = 1;
        }
      },
    );
  }
}
test('legacy defaults follow encounter when no arena is supplied', () => {
  resetCombat('proving');
  assert.equal(world.dynamic.props.length, PROVING_LAYOUT.length);
  resetCombat('duel');
  assert.equal(world.dynamic.props.length, 0);
});
test('preview uses isolated actors and does not reset combat or props', () => {
  resetCombat('duel', 'proving');
  const props = world.dynamic,
    enemies = combat.enemies,
    roles = [];
  const renderer = {
    canvas: { clientWidth: 800, clientHeight: 350 },
    begin() {},
    draw() {},
    drawCharacter(actor, role) {
      assert.ok(!enemies.includes(actor));
      roles.push(role);
      return true;
    },
  };
  const config = { ...newSelection(), encounter: 'hunt' };
  for (const stage of stages) menuScene(stage.key, config).draw(renderer, 1);
  assert.deepEqual(roles, ENCOUNTERS.hunt.types);
  assert.equal(combat.enemies, enemies);
  assert.equal(world.dynamic, props);
});

test('the six diamonds include five preview-only portraits outside the launch catalog', () => {
  const [stage] = stages;
  assert.equal(stage.name, 'Exemplar');
  assert.deepEqual(
    exemplars.map((item) => item.id),
    ['almar', 'axe', 'pana', 'hisha', 'subar', 'thah'],
  );
  assert.equal(
    choice(stage, newSelection()).description,
    'The Heretic Prophet',
  );
  for (const item of exemplars) {
    const chosen = choice(stage, { character: item.id });
    assert.equal(chosen, item.playable ? item : undefined);
  }
});

test('the portrait step never renders a 3D actor or animates the background canvas', () => {
  const scene = menuScene('character', newSelection());
  assert.equal(scene.animated, false);
  scene.draw(null, 0);
});

test('Arena entry prepares every lineup with reusable preview rigs', () => {
  const previews = arenaPreviews();
  let frame = [];
  const renderer = {
    canvas: { clientWidth: 1280, clientHeight: 896 },
    begin() { frame = []; },
    draw() {},
    drawCharacter(actor) {
      frame.push(actor);
      return true;
    },
  };
  previews.warm(renderer);
  const ready = new Set(frame);
  assert.equal(ready.size, 23);
  for (const [id, { types, preview }] of Object.entries(ENCOUNTERS)) {
    const expected = preview?.map(i => types[i]) ?? types;
    previews.encounter(id).draw(renderer, 1);
    assert.deepEqual(frame.map(actor => actor.type), expected);
    assert.equal(new Set(frame).size, expected.length);
    assert.ok(frame.every(actor => actor.arenaPreview && ready.has(actor)));
    assert.ok(Math.abs(frame.reduce((sum, actor) => sum + actor.x, 0)) < 1e-6);
  }
});
