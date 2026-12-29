# Character assets

## Zentian infantry

These are the project's Zentian Standard kit formation exports (LOD1), in metres, with +Y up and +Z forward. Bind height is 1.77 m. They retain the repaired rear cuirass and carry a sword, pike or arquebus. Their drawn-weapon stances replace a relaxed idle.

| Model | Body and weapon triangles | Clips | Opening stance |
| --- | ---: | ---: | --- |
| Swordsman | 4,070 | 17 | Ready_A |
| Pikeman | 4,036 | 18 | Ready |
| Gunner | 4,053 | 18 | Ready |

The optional 168-triangle standard attaches at `SOCKET_Standard`. Its pole reaches about 4.5 m above the floor and the 2.31 m linen hangs from the crossbar. The banner releases on frame 4 of a fall, as do the pike and gun. The sword releases on frame 6. The body follows the live ragdoll solver.

Keep the three GLBs and six shared maps together in `Zentian/`. To rebuild, install `sharp` for offline packing and run `node tools/zentian/pack.mjs /path/to/Standard/Mobile` from the repository root with the extracted Zentian Standard kit. The packing step combines the common armour with three 64-pixel weapon strips and adjusts the UVs. It leaves joint transforms and animation keys intact. Run `node --test tests/zentian.test.js` to check the game copies against combat timing.

## Zentian officers

The project's three LOD1 command models share a 1.917 m helmet height in bind pose. Their plumes extend above that height. Each GLB carries one skinned primitive, two drawn-weapon stances and 23 other actions, including eight directional dodges. The mantle and crest follow the imported animation. Handheld equipment releases 0.20 seconds into a fall.

| Model | Triangles including equipment | Weapon actions |
| --- | ---: | --- |
| Vanguard | 5,782 | Chop, Slash, Thrust |
| Halberdier | 5,785 | Hew, Sweep, Point |
| Fusilier | 5,895 | Sabre_Cut, Sabre_Sweep, Pistol_Shot |

Keep all four `Command*` texture files beside these GLBs. The 1024 × 1600 atlas preserves the Vanguard sword strip and appends a 64-pixel strip shared by the halberd, sabre, scabbard and pistol.

Run the following from the repository root with the original short-sleeved Ranks swordsman already packed. Supply the three extracted Mobile directories in the order shown. The offline tool uses `sharp` and keeps the supplied kits intact. It restores the infantry sleeve geometry and skin UVs at officer scale, removes the two extra cloth cuffs and retains each weapon's grip, rig and keyframes.

```sh
node tools/zentian/pack-officers.mjs Vanguard/Mobile Halberdier/Mobile Fusilier/Mobile
node --test tests/officers.test.js
```

## Provisional KayKit characters

KayKit – Character Pack: Adventurers by Kay Lousberg. CC0 1.0 Universal.

Source: https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0
License: https://creativecommons.org/publicdomain/zero/1.0/

The original GLB files are identified by their source blob SHA in manifest.json. The converted, self-contained glTF assets retain their rig, material atlas and selected animation clips, omit unused accessories and remove root translation from animation tracks so the combat simulation remains authoritative. They are placeholders and not original Rhoian character designs.

## Almar animation set

The game uses a compact version of the project's Almar animation set. His 1.74 m rig has 52 character joints, 29 secondary motion joints, two meshes, 26,846 triangles and 49 clips. The hair uses an alpha cutout. The original proportions are preserved.

The game's Almar.glb contains revised Dodge and Dominance tracks. Preserve those ten actions when working from older animation exports. Frame 1 of each directional dodge has the same planted stance. Both Dominance clips begin and end with the same raised left hand, which the game layers over Witness. Run `python3 tools/almar/pack_animation_set.py /path/to/Almar_Animation_Set.glb` with the revised export to rebuild the game copy and manifest. The packer checks each constant track against its bind transform before removing it. Run `node --test tests/almar-asset.test.js` to verify the action poses.

The authored clips are sampled from the combat clock. Distance drives the walking and brisk strides. The two-second moving Collapse channel adds only upper-body motion. The live solver drives the hair, scarf and tunic after the main pose. World displacement, levitation, blade contact and ragdoll motion remain with the game. The following notes describe earlier assets and calibration.

## Almar (retired procedural prototype)

The first Almar.glb was an original Sight's Edge Softworks procedural character built from the approved 174 cm concept. Geometry and skin are retained from Almar v0.1, with 23 new provisional gameplay clips keyed on all 25 joints. Three skinned meshes (body, scarf and weapon), 20,954 triangles. Vertical ground compensation is authored in the root track; horizontal movement remains gameplay-driven. Source generator and clip builder live in tools/almar/. The three KayKit assets remain provisional enemy rigs, not original character designs.

## 0.0.9a — presentation calibration

The original assets are retained. The renderer corrects head proportions using measured rest-pose head bounds and the linked head joint, including helmet geometry. Overall role height is retained. The gait profiles in src/character-motion.js were measured from shipped animation samples (96 intervals, lower toe support, 16-bin cumulative travel with regularization); Almar's forward, run and backward cycles require reversed playback, and KayKit's lateral naming is opposite gameplay's local X convention. This is distance-based animation sampling, not full foot IK or rigid-body physics.

## 0.0.9b — anatomical physics interface

Both rig families resolve through src/anatomy.js (18 native anatomical joints and one virtual head endpoint). The fixed-step position-based solver in src/body-physics.js owns impulse motion, articulated constraints, approximate limb contact and recovery; src/rig-physics.js maps its world-space pose to the cloned skeleton. Existing mesh geometry, animation clips and equipment attachments are unchanged. This is a lightweight prototype, not a general rigid-body engine or a completed animation retargeting pipeline. Environment colliders are conservative vertical columns; no dynamic prop or inter-ragdoll collision solver is included.

## 0.0.9c — physical refinement

Recovery samples always restore immutable local joint translations, rotations and scales before animation evaluation, and leaving physics explicitly resets the rig. A toe-height safety check applies to upright locomotion. Discharge uses X/Z radial momentum, reduced Y lift, shorter horizontal travel and capped repeated impulses. Aim/telegraphs, Arnaga rings, sparks and trails share world-space geometry emitted into one transparent, depth-tested Babylon mesh. The legacy renderer retains the 2D effects fallback. No character geometry or source animation assets were changed.
