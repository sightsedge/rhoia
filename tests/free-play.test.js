import test from 'node:test';
import assert from 'node:assert/strict';
import { choice, stages, newSelection } from '../src/frontend/catalog.js';
import { combat, resetCombat } from '../src/combat.js';
import { world } from '../src/world.js';
import { ENCOUNTERS } from '../src/enemy-types.js';
import { PROVING_LAYOUT } from '../src/prop-definitions.js';
import { menuScene } from '../src/frontend/preview.js';

test('The Arena exposes real lineups and one playable practitioner', () => {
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
            arena === 'proving' ? PROVING_LAYOUT.length : 0,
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
  assert.deepEqual(roles, ['almar', ...ENCOUNTERS.hunt.types]);
  assert.equal(combat.enemies, enemies);
  assert.equal(world.dynamic, props);
});
