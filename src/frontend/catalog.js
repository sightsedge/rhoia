import { ENCOUNTERS } from '../enemy-types.js';
import { CHARACTER_ROLES } from '../character-state.js';
import { PROVING_LAYOUT } from '../prop-definitions.js';

export const menuItems = [
  { label: 'The Journey', badge: 'Coming Soon', scene: 'campaign' },
  { label: 'The Arena', scene: 'free' },
  { label: 'Settings', scene: 'settings' },
  { label: 'Credits', scene: 'credits' },
  { label: 'Quit', scene: 'quit' },
];

// Preview-only portraits never enter the combat configuration.
export const exemplars = [
  {
    id: 'almar',
    label: CHARACTER_ROLES.almar.model,
    description: 'The Heretic Prophet',
    playable: true,
  },
  ...['axe', 'pana', 'hisha', 'subar', 'thah'].map((id) => ({
    id,
    playable: false,
  })),
];

export const stages = [
  {
    key: 'character',
    name: 'Exemplar',
    items: exemplars.filter((item) => item.playable),
  },
  {
    key: 'arena',
    name: 'Battleground',
    items: [
      {
        id: 'baseline',
        label: 'Original Arena',
        description: 'Open floor · Stone pillars',
      },
      {
        id: 'proving',
        label: 'The Proving Grounds',
        description: PROVING_LAYOUT.length + ' reactive props · Stone pillars',
      },
    ],
  },
  {
    key: 'encounter',
    name: 'Encounter',
    items: Object.entries(ENCOUNTERS).map(([id, s]) => ({
      id,
      // Two legacy encounter names describe their default map instead of the lineup.
      label:
        { baseline: 'Three Swordsmen', proving: 'Four Archetypes' }[id] ??
        s.label,
      description:
        id === 'proving'
          ? 'Vanguard · Swordsman · Skirmisher · Practitioner'
          : s.description,
    })),
  },
];
export function newSelection() {
  return Object.fromEntries(stages.map((s) => [s.key, s.items[0].id]));
}
export function choice(stage, config) {
  return stage.items.find((i) => i.id === config[stage.key]);
}
