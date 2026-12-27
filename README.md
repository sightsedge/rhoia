# RHOIA
Mobile-first action RPG prototype by Sight's Edge.

Current development build **0.0.12g.1**

In landscape, Tap to Begin requests fullscreen and starts *The Weight of Knowledge*. If fullscreen is unavailable, play continues in the browser window. Tap during the studio splash or title reveal to finish it early. Tap again to enter. Reduced motion skips the opening animation.

Swipe vertically or tap a neighboring row to focus it. Tap the center to confirm. Arrow keys, Enter and Escape also work. The Journey opens a coming-soon notice. Confirming Quit in the browser returns to Tap to Begin and clears the current Arena choices. Music, sound effects and voice settings persist on the device.

The Arena opens with Choose Exemplar. Tap a diamond or use the arrow keys to preview a portrait. Only Almar, The Heretic Prophet, can advance with Next. Locked portraits show their silhouettes and keep the previous playable choice.

Pair Almar with either the original stone arena or The Proving Grounds and any registered enemy lineup. Choose Battleground sets the layout independently of the encounter. Tap an item on Review Encounter to change it. Returning to Main Menu keeps the last selections.

Pause freezes the encounter while browsing Controls, Settings and Debug. Controls shows Almar’s attack chain, skills, movement and recovery. Both Settings screens share the same controls. Debug holds the active renderer, frame rate, fullscreen, encounter picker and restart. Start Encounter loads a preset with its default layout. Restart keeps the current lineup and arena. The Proving Grounds also enables collider and Discharge tools.

The identity artwork, SES V4, Cinzel, menu effects and a browser-compatible MP3 of the supplied theme are under `assets/identity/`. The existing engine and loader use their original CDNs. The menu and combat share one renderer and use separate actors. The menu suspends simulation and releases gameplay input. The frontend emits `arnaga:launch` with `{character, arena, encounter}` IDs after a successful handoff.

## Run locally
Serve the repository root over HTTP, e.g. `python -m http.server 8000`, then open http://localhost:8000. Do not open index.html as a local file: ES modules require HTTP on most browsers.

Landscape only: portrait and backgrounding pause gameplay; landscape resumes unless manually paused. Touch and drag anywhere in the lower-left movement area. The larger joystick appears centered at the touch origin and remains there until the next touch. Keyboard controls remain for developer testing only. Defeat three swordsmen who guard, circle and selectively engage using the same momentum solver as Almar. Special attacks track briefly then commit to a collision-checked lunge. Hold the Strain diamond for one full second (two in Collapse) to lower one Strain level without draining progress within the level. Release or damage cancels without benefit. Passive recovery is 13⅓ units/s. Eight-direction Reflex prompts only collision-clear escape routes. When a force-induced ragdoll launches Almar, allow one second for the continuous cinematic ease-in, watch the 1.2-second animated four-corner pattern on the enlarged diamond, then trace it within two seconds. Keep the left joystick held during Recovery or Reflex: it continues tracking and resumes control as soon as the physical/action lock ends to land standing at the original collision-resolved destination. Almar has 100 Arnaga units per Strain round. At Strain I or II, an imminent special strike may trigger Arnaga Reflex: follow the swipe prompt to evade for Strain; failing damages actual HP. Drag empty space on the right to look around; release to return to Almar. Tap Attack to retain or acquire a nearby opponent; drag Attack to select an enemy or destructible object inside Almar's 3.2m BA radius; the range ring and selection line appear while dragging. Without an eligible target, Attack follows current joystick direction. Leaving it releases the lock and restores movement-facing. Every BA uses 3.2m reach. Impale launches three daggers before its backward leap. Drag Arnaga skills to aim; release on cancel to abort. Normal camera framing is PC-centred and fixed-zoom. Refocus is a self-channel. The Babylon 8.47.2 library is loaded from cdnjs; no build step or npm install required. Internet is needed for the Babylon library until it is bundled.

## Source
- src/main.js handles startup, the game loop and HUD
- src/frontend/ holds the title, menu artwork, The Arena, audio and pause panels
- src/skills.js: provisional ability and sword sequence definitions
- src/swordsmanship.js: shared attack geometry, legacy NPC sword specs and attack animation
- src/manifestation.js: Almar-specific weapon specs, projectile sweep and rendering anchors
- src/sword-audio.js: provisional synthesized hit sounds
- src/combat.js: combat simulation, enemies and waves
- src/combat-math.js: pure targeting and locked Strain levels
- src/strain-config.js: level visuals, discharge and dialogue
- src/enemy-tactics.js: spacing and attack slots
- src/voice.js: temporary browser speech synthesis
- src/skill-input.js: independent skill pointer controls
- src/combat-overlay.js: projected aiming, telegraphs and actor-anchored text
- src/camera-control.js: pointer panning, follow, cinematic zoom
- src/presentation-math.js: camera, projection and animation helpers
- src/input.js: floating touch joystick and developer keyboard input
- src/control-math.js: joystick and camera calculations
- src/player.js: momentum movement and character geometry
- src/instinct-math.js: turning, special attacks and reflex rules
- src/reflex-input.js: cinematic swipe prompt and input capture
- src/world.js: arena, collision and beacon geometry
- src/geometry.js: shared shapes and transformations
- src/babylon-renderer.js: Babylon engine adapter
- src/legacy-renderer.js: fallback

Run `npm test` with Node.js 18+ for frontend and gameplay regression tests. No npm dependencies needed.

Main is the stable release; development changes are reviewed on a separate branch. See CHANGELOG.md.

## Character foundation
Original Almar GLB, 174 cm, 25 joints and 23 provisional animation clips. Three packaged KayKit rigs supply distinct enemy placeholders and an Almar fallback. Rendering samples simulation state rather than applying horizontal root motion. Debug reports the active rig. Rebuild the custom asset with Python 3, NumPy and SciPy: run `python tools/almar/build_almar.py`, then `python tools/almar/extend_almar.py tools/almar/Almar_v0.1.glb assets/characters/Almar.glb`.

## Almar's Manifestation kit
Almar is empty-handed outside his attacks. Pierce is a single-target golden spear thrust (3 Arnaga); Reave is a frontal glaive sweep (5); Impale launches three collision-tested daggers (8). Targeting radius and all three attack ranges are 3.2m. Arnaga is paid at commitment, even on a miss, never on a canceled windup. Projectiles may survive interrupted recovery and each volley damages an actor or prop at most once. Collapse disables all basic attacks until Refocus. The existing active abilities are deliberately retained for the next milestone; enemy practitioner swordsmanship is unchanged. Temporary weapons use depth-tested procedural geometry and full-body procedural attack poses.

Martial Expression: shorter 2.2m spear and 2.0m glaive, visible gradual formation from the start of the windup, custom upper-body gestures over locomotion, and matching spearhead preview/flight presentation. No combat tuning changes.

Martial Form: left-handed Pierce and Reave with calibrated arm articulation and distributed torso twist; backward cosmetic weapon drops on canceled windups; ordinary locomotion ×0.75; camera pitch 50° and base distance ×0.80 (selected preview settings). Impale and gameplay damage/commitment unchanged.

Commitment: full-body attack stance; normal locomotion locked during BA; 0.60m Pierce step and 0.80m Impale backward leap start at commitment after collision/cost decisions. All BA stages use 3.2m range and lock radius. Continuous Reave arc without impact hitstop, level weapon release, three daggers, unchanged damage and Arnaga costs.

Stability: immutable rest-pose sampling per rendered frame, clean transition snapshots, living Almar ground correction and skinned-mesh culling guard. An ordinary paid parry advances the BA sequence; mutual clashes and real damage interruptions reset it.

Engagement: 3.2m BA range / 6m explicit lock radius, enemy-first directional targeting, press/drag indicators, momentum pursuit, synchronized Pierce lunge and withdrawal, clash-first Reflex fallback. Chase cancels on manual movement, other actions, interruption, loss of eligibility or stall/timeout. Pierce returns to the original position only when unobstructed; damage range stays measured from its pre-lunge origin.

Skill I: Stay (Auto Lock). 6m enemy lock, 25 Arnaga, 24 base damage, 4s cooldown, 0.5s windup, non-homing javelin and 2s in-place pin. Inside Beat remains NPC-only. Skill II and III retain current temporary moves.

Skill II: Make Way (Self-Cast), 55 Arnaga, 15 base damage, 3m radial sweep, 7s cooldown, .5s preparation/.6s two-turn sweep/.3s base recovery. Three curved sabres, one damage event per victim, mass-dependent impulse and light-enemy knockdown. NPC Solid Edge remains unchanged.

Responsiveness: remove radial spokes, curved slash ribbons, subtle sweep shake and sound, cancelable self-cast, BA range handoff and stationary-only untargeted attacks, 15% radial joystick dead zone.

Skill III: Witness (Self-Cast, Strain IV only), 1s activation and 10s active, 55% forward-only movement speed and 90°/s yaw, incoming HP damage ×.35, superarmor; four persistent montantes. BA becomes Dominance, unlimited manual 1.5s alternating commands while Witness lasts (one continuous turn; .30s unfold, folding from 1.15s), each sword deals 14 fixed damage once per target, radius 3m. Forced non-damaging but force-producing Collapse at expiry; 30s cooldown starts then. Player kills of Arnaga users during Witness add 2s each, uncapped. Golden eye diamond drains, pulses on extension and shatters. Subtle body glow and low-frequency camera shake accompany Witness and Dominance. NPC Fracture Arc retained.
