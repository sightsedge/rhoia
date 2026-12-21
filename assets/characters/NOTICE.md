# Provisional character assets

KayKit – Character Pack: Adventurers by Kay Lousberg. CC0 1.0 Universal.

Source: https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0
License: https://creativecommons.org/publicdomain/zero/1.0/

The original GLB files are identified by their source blob SHA in manifest.json. The converted, self-contained glTF assets retain their rig, material atlas and selected animation clips, omit unused accessories and remove root translation from animation tracks so the combat simulation remains authoritative. They are placeholders and not original Rhoian character designs.

## Almar (original prototype)

Almar.glb is an original Sight's Edge Softworks procedural character built from the approved 174 cm concept. Geometry and skin are retained from Almar v0.1, with 23 new provisional gameplay clips keyed on all 25 joints. Three skinned meshes (body, scarf and weapon), 20,954 triangles. Vertical ground compensation is authored in the root track; horizontal movement remains gameplay-driven. Source generator and clip builder live in tools/almar/. The three KayKit assets remain provisional enemy rigs, not original character designs.

## 0.0.9a — presentation calibration

The original assets are retained. The renderer corrects head proportions using measured rest-pose head bounds and the linked head joint, including helmet geometry. Overall role height is retained. The gait profiles in src/character-motion.js were measured from shipped animation samples (96 intervals, lower toe support, 16-bin cumulative travel with regularization); Almar's forward, run and backward cycles require reversed playback, and KayKit's lateral naming is opposite gameplay's local X convention. This is distance-based animation sampling, not full foot IK or rigid-body physics.
