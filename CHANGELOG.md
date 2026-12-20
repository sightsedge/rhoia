# RHOIA changelog

## 0.0.1b — Babylon migration (development)
- Added Babylon.js 8.47.2 as the primary renderer, loaded from a version-pinned CDN.
- Preserved original movement, collision, camera framing, input, arena geometry, beacons and HUD logic.
- Separated geometry, world, player, input, rendering and bootstrap modules.
- Kept original WebGL/Canvas rendering as an explicitly labeled startup fallback.
- Added a renderer indicator and movement/collision regression tests.

Known limitations: Babylon requires a reachable CDN and WebGL; fallback is not evidence that Babylon works. No offline install or combat yet. Babylon visuals and actual mobile performance require playtesting. The CDN is not vendored; a production build should bundle the dependency.

## 0.0.1 — Movement prototype
- Dependency-free 3D courtyard, Almar placeholder, joystick and keyboard movement, collision, three beacons, reset, pause and FPS.
