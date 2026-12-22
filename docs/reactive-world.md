# Reactive World (0.0.9d)

- `prop-definitions.js`: asset key, mass, footprint radius, height, drag, restitution, durability and encounter layout.
- `prop-physics.js`: fixed 120 Hz planar contact solver; bounded motion/spin, visual tilt, static collision, prop pairs, standing-actor and articulated-body contacts, destructible debris.
- `prop-visuals.js`: replaceable render factories. The optional renderer.drawPropAsset hook receives asset key, state and root transform. No mesh inspection in physics.
- The Proving Grounds is the only encounter with props. Pause controls trigger II/III/IV blasts without spending Strain or toggle footprint visualization. Reset restores layout and removes debris. All prop/character contact is HP- and Strain-neutral.

Prototype limitations: circular planar colliders (not full 3D rigid-body stacking), approximate visual tilt rather than physical toppling, bounded debris with floor/world collisions but no gameplay contacts, no inter-ragdoll or arbitrary mesh collision, no Havok dependency. Preserve the existing renderer and skeleton solver. Future glTF prop import must implement the asset hook or replace the visual factory; collisions and gameplay definitions stay separate.
