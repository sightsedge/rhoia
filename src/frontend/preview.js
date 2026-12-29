import { drawEnemies } from '../combat.js';
import { ENCOUNTERS, unitConfig } from '../enemy-types.js';
import { world, obj } from '../world.js';
import { newPropWorld, PROVING_LAYOUT } from '../prop-definitions.js';
import { drawProps } from '../prop-visuals.js';

// Reuse the renderer and loaded containers. Menu actors and props never enter simulation.
const props = newPropWorld(PROVING_LAYOUT);

// Allocate only the maximum simultaneous count of each role, across all lineups.
export function arenaPreviews() {
  const pool = new Map();
  const encounters = Object.fromEntries(Object.keys(ENCOUNTERS).map(encounter =>
    [encounter, menuScene('encounter', { encounter }, pool)],
  ));
  return {
    encounter: id => encounters[id],
    warm(renderer) {
      menuScene('arena', { arena: 'proving' }).draw(renderer, 0);
      // Compile every distinct skin together, including repeated swordsmen.
      sceneFor([...pool.values()]).draw(renderer, 0);
    },
  };
}

export function menuScene(screen, config, pool = new Map()) {
  // The painted roster covers the canvas. Stop rendering the outgoing preview.
  if (screen === 'character') return { animated: false, draw() {} };
  const lineup = screen === 'encounter' ? ENCOUNTERS[config.encounter] : null;
  const indices = lineup?.preview ?? lineup?.types.map((_, i) => i) ?? [];
  const counts = new Map();
  const actors = indices.map(i => {
    const role = lineup.types[i];
    const kit = unitConfig(role, lineup.units?.[i]);
    const look = JSON.stringify([role, kit.visual, kit.weaponVisual, kit.tint, kit.dyes, kit.attachments, kit.clips]);
    const count = counts.get(look) ?? 0;
    counts.set(look, count + 1);
    const key = look + count;
    if (!pool.has(key)) pool.set(key, {
      arenaPreview: true,
      id: i,
      role,
      ...kit,
      phase: 0,
      vx: 0,
      vz: 0,
      hp: 100,
      walkPhase: 0,
      walkBlend: 0,
      stepX: 0,
      stepZ: 0,
      flash: 0,
      mode: 'guard',
      v: kit.arnaga ? { collapsed: false } : null,
      z: 0,
      yaw: -0.52,
    });
    return pool.get(key);
  });
  return sceneFor(actors, screen, config);
}

function sceneFor(actors, screen, config) {
  const arena = screen === 'arena';
  return {
    animated: actors.length > 0,
    draw(renderer, time) {
      const aspect =
        renderer.canvas.clientWidth / Math.max(1, renderer.canvas.clientHeight);
      const hasStandard = actors.some(actor => actor.attachments.some(a => a.kind === 'standard'));
      const polearm = actors.some(actor => actor.visual === 'halberdier');
      const spacing = actors.length > 4 || hasStandard || polearm ? 1.22 : 1.08;
      // Keep the 4.5 m mast in frame and the bases above the caption.
      const span = Math.max(hasStandard ? 8.45 : polearm ? 4.35 : 3.88, (actors.length * (spacing + 0.14)) / (0.39 * aspect));
      const offset = -0.228 * span * aspect;
      const frame = actors.length
        ? {
            eye: [offset, 1.25, span * 1.65],
            target: [offset, span * 0.10, 0],
            fov: 0.59,
          }
        : arena
          ? { eye: [-3.5, 8, 8], target: [-3.5, 0, 0], fov: 0.91 }
          : { eye: [8, 3.6, 8], target: [-3, 1, -3], fov: 0.69 };
      renderer.begin({
        x: 0,
        z: 0,
        zoom: 1,
        menuFrame: {
          ...frame,
          aspect,
          halfHeight: arena ? 5.5 : actors.length ? span / 2 : 4,
        },
      });
      if (!actors.length) {
        for (const o of world.objects) renderer.draw(o);
        if (arena && config.arena === 'proving')
          drawProps(renderer, props, obj);
      } else {
        for (const [i, actor] of actors.entries()) {
          actor.x = (i - (actors.length - 1) / 2) * spacing;
          renderer.draw(obj('disc', actor.x, -0.055, 0, 1, 0.09, 1, '#74684c'));
          renderer.draw(
            obj('disc', actor.x, -0.015, 0, 0.97, 0.09, 0.97, '#36362b'),
          );
          drawEnemies(renderer, time, [actor]);
        }
      }
      renderer.end?.();
    },
  };
}
