# RHOIA
Mobile-first action RPG prototype by Sight's Edge.

Current development build: **0.0.1b** (Babylon migration).

## Run locally
Serve the repository root over HTTP, e.g. `python -m http.server 8000`, then open http://localhost:8000. Do not open index.html as a local file: ES modules require HTTP on most browsers.

Use a virtual joystick or WASD/arrow keys. Reach the three beacons. The HUD shows whether Babylon or the legacy fallback is active. The Babylon 8.47.2 library is loaded from cdnjs; no build step or npm install required. Internet is needed for the Babylon library until it is bundled.

## Source
- src/main.js: startup, loop and HUD
- src/input.js: touch and keyboard
- src/player.js: player movement and character geometry
- src/world.js: arena, collision and beacon geometry
- src/geometry.js: shared shapes and transformations
- src/babylon-renderer.js: Babylon engine adapter
- src/legacy-renderer.js: fallback

Run `npm test` with Node.js 18+ for movement/collision regression tests. No npm dependencies needed.

Main is the stable release; development changes are reviewed on a separate branch. See CHANGELOG.md.
