# RHOIA changelog

## 0.0.2 — Combat prototype
- Added six actions, directional skill aiming, tap auto-targeting, cancel zone, cooldown feedback, combo, dodge, and interruptible Refocus.
- Added enemy waves, attack windup indicators, stagger, damage numbers, collision-checked lunges and preliminary sword animation.
- Implemented Strain, Collapse and exposed HP, with provisional damage/recovery values. Normal Refocus: 1s at 50% movement; Collapse: 2s at 35% movement. No HP healing yet.
- Preserved 0.0.1c camera and floating movement joystick. Skills and their tuning are defined separately.
- Combat math tested directly; rendering, multitouch, AI and balance still require browser playtesting. Enemy pathfinding is simple obstacle steering; skill art and effects are placeholders.

## 0.0.1c — Mobile controls & camera
- Switched Babylon and legacy WebGL to a 58° elevated perspective camera (34° vertical field of view), with the same heading and target framing. Software Canvas fallback uses a matching elevated orthographic approximation.
- Larger floating joystick anchors to each new touch in the lower-left 55% of the screen, retains its last anchor after release, and resets on resize/reset. Right side remains clear for future combat controls.
- Removed WASD label from mobile HUD; keyboard support remains for developer testing.
- Preserved player speed, acceleration, collision, beacon logic and engine version.
- Added control and camera math regression checks. On-device visual and touch testing remains required.

## 0.0.1b — Babylon migration (development)
- Added Babylon.js 8.47.2 as the primary renderer, loaded from a version-pinned CDN.
- Preserved original movement, collision, camera framing, input, arena geometry, beacons and HUD logic.
- Separated geometry, world, player, input, rendering and bootstrap modules.
- Kept original WebGL/Canvas rendering as an explicitly labeled startup fallback.
- Added a renderer indicator and movement/collision regression tests.

Known limitations: Babylon requires a reachable CDN and WebGL; fallback is not evidence that Babylon works. No offline install or combat yet. Babylon visuals and actual mobile performance require playtesting. The CDN is not vendored; a production build should bundle the dependency.

## 0.0.1 — Movement prototype
- Dependency-free 3D courtyard, Almar placeholder, joystick and keyboard movement, collision, three beacons, reset, pause and FPS.
