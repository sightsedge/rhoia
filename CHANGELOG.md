# RHOIA changelog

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
