# Provisional character assets

KayKit – Character Pack: Adventurers by Kay Lousberg. CC0 1.0 Universal.

Source: https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0
License: https://creativecommons.org/publicdomain/zero/1.0/

The original GLB files are identified by their source blob SHA in manifest.json. The converted, self-contained glTF assets retain their rig, material atlas and selected animation clips, omit unused accessories and remove root translation from animation tracks so the combat simulation remains authoritative. They are placeholders and not original Rhoian character designs.

## Almar (original prototype)

Almar.glb is an original Sight's Edge Softworks procedural character built from the approved 174 cm concept. Geometry and skin are retained from Almar v0.1, with 23 new provisional gameplay clips keyed on all 25 joints. Three skinned meshes (body, scarf and weapon), 20,954 triangles. Vertical ground compensation is authored in the root track; horizontal movement remains gameplay-driven. Source generator and clip builder live in tools/almar/. The three KayKit assets remain provisional enemy rigs, not original character designs.

## 0.0.9a — presentation calibration

The original assets are retained. The renderer corrects head proportions using measured rest-pose head bounds and the linked head joint, including helmet geometry. Overall role height is retained. The gait profiles in src/character-motion.js were measured from shipped animation samples (96 intervals, lower toe support, 16-bin cumulative travel with regularization); Almar's forward, run and backward cycles require reversed playback, and KayKit's lateral naming is opposite gameplay's local X convention. This is distance-based animation sampling, not full foot IK or rigid-body physics.

## 0.0.9b — anatomical physics interface

Both rig families resolve through src/anatomy.js (18 native anatomical joints and one virtual head endpoint). The fixed-step position-based solver in src/body-physics.js owns impulse motion, articulated constraints, approximate limb contact and recovery; src/rig-physics.js maps its world-space pose to the cloned skeleton. Existing mesh geometry, animation clips and equipment attachments are unchanged. This is a lightweight prototype, not a general rigid-body engine or a completed animation retargeting pipeline. Environment colliders are conservative vertical columns; no dynamic prop or inter-ragdoll collision solver is included.

## 0.0.9c — physical refinement

Recovery samples always restore immutable local joint translations, rotations and scales before animation evaluation, and leaving physics explicitly resets the rig. A toe-height safety check applies to upright locomotion. Discharge uses X/Z radial momentum, reduced Y lift, shorter horizontal travel and capped repeated impulses. Aim/telegraphs, Arnaga rings, sparks and trails share world-space geometry emitted into one transparent, depth-tested Babylon mesh. The legacy renderer retains the 2D effects fallback. No character geometry or source animation assets were changed.
