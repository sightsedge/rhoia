# RHOIA
Mobile-first action RPG prototype by Sight's Edge.

Current development build **0.0.13b.5 — Logistics**, part of **0.0.13 — The Theatre of War**

In landscape, Tap to Begin requests fullscreen and starts *The Weight of Knowledge*. If fullscreen is unavailable, play continues in the browser window. Tap during the studio splash or title reveal to finish it early. Tap again to enter. Reduced motion skips the opening animation.

Swipe vertically or tap a neighboring row to focus it. Tap the center to confirm. Arrow keys, Enter and Escape also work. The Journey opens a coming-soon notice. Confirming Quit in the browser returns to Tap to Begin and clears the current Arena choices. Music, sound effects and voice settings persist on the device.

The Arena opens with Choose Exemplar. Tap a diamond or use the arrow keys to preview a portrait. Only Almar, The Heretic Prophet, can advance with Next. Locked portraits show their silhouettes and keep the previous playable choice.

Pair Almar with either the original stone arena or The Proving Grounds. Regular encounters use the selected battleground. Logistics Laboratory has its own test field. Tap an item on Review Encounter to change it. Returning to Main Menu keeps the last selections.

Pause freezes the encounter while browsing Controls, Settings and Debug. Controls shows Almar’s attack chain, skills, movement and recovery. Both Settings screens share the same controls. Debug holds the active renderer, frame rate, fullscreen, encounter picker and restart. Start Encounter loads a preset with its default layout. Restart keeps the current lineup and arena. The Proving Grounds also enables collider and Discharge tools.

The identity artwork, SES V4, Cinzel, menu effects and a browser-compatible MP3 of the supplied theme are under `assets/identity/`. The existing engine and loader use their original CDNs. The menu and combat share one renderer and use separate actors. The menu suspends simulation and releases gameplay input. The frontend emits `arnaga:launch` with `{character, arena, encounter}` IDs after a successful handoff.

## 0.0.13b.5 — Logistics

Choose **The Arena → Almar → either battleground → Logistics Laboratory**. The review screen will show **Test Field**. The lab uses a flat, unobstructed field with eight marked strongholds. Your battleground choice still applies when you switch back to a regular encounter.

Leave the controls alone to watch the armies fight. Move or attack to follow Almar. Red is the enemy, teal is friendly. Each army starts with **12 deployed + 12 in reserve**. Momentum describes which army has the advantage. It never adds combat power.

Try breaking through the middle to the enemy outpost. Forcing the defenders out cuts the supply routes to their two forward positions. Almar can clear the approach and hold off counterattacks. Two allied soldiers must arrive to raise their flag. If the defenders return, the position becomes contested and suspends its support.

| Stronghold | Role |
| --- | --- |
| Headquarters | Origin of a side’s supply network. Capture the enemy headquarters to win. |
| Outpost | Connects headquarters to the front. Cutting it can isolate several positions at once. |
| Encampment | Deploys reserves and helps scattered troops rally. |
| Fort | A defensive position that can deploy reserves and support recovery. |

The inset keeps the overview’s orientation. The light dot marks Almar. Solid markers have supply, hollow markers lack it and amber marks a contested site. Dark roads no longer carry supply. A second way to win is to break the opposing army so that it cannot field, reinforce or rally a viable formation.

Run `node --test tests/logistics.test.js` for the supply, command, deployment and intervention checks. The lab layout and force budgets live in `src/logistics-lab.js`. The graph and derived Momentum live in `src/logistics.js`. Army priorities and reinforcement decisions live in `src/army-command.js`. The lab advances combat at 60 Hz, checks occupation four times per simulation second and normally revisits orders once per second. Control changes trigger a fresh supply assessment and orders.

## 0.0.13b.4 — Asymmetry

Choose **The Arena → Almar → either battleground**. Start with **Infantry Line**, then compare the same formation under two different commanders in **Officer’s Line** and **Arnaga Escort**. The larger previews show representative weapons and commanders. Counts exclude Almar.

| Encounter | Hostile | Allied | What to try |
| --- | ---: | ---: | --- |
| Infantry Line | 6 | 0 | Break through two pikes and reach the gunner. |
| Pincer | 12 | 0 | Move off the axis of two opposing advances before they meet. |
| Officer’s Line | 6 | 0 | Focus the Vanguard, then compare breaking the standard first. |
| Arnaga Escort | 6 | 0 | Track the practitioner’s wind-up through the infantry. |
| Relief | 12 | 6 | Support the allied Vanguard against a Halberdier and Fusilier. |
| Asymmetry | 12 | 12 | Fight alongside a practitioner against another on the opposite flank. |

Teal uniforms and standards identify allies. In the new formations, practitioners wear the Vanguard kit with a violet sash and retain their Strain diamond. Only hostile officers and practitioners accept Focus. An infantry line without an officer follows standing orders while its standard stays with the formation. Removing an officer from a commanded squadron still disrupts its advance.

A clean Pierce kills any ordinary soldier. A blade or pike hit between rank-and-file soldiers deals half HP damage, rounded up. Shots and officer strikes retain full force. The Fusilier, Halberdier and Vanguard have 68, 86 and 108 HP respectively. From Pierce, those totals take three, four and five clean hits. Almar’s attack costs, Poise window and protection for friendly units are unchanged.

Run `npm test` for the regression suite and `npm run bench:asymmetry` for progressive headless measurements. The benchmark times ten seconds of stationary held attacks at 60 simulation steps per second across one to 24 NPCs. It also checks two seconds of simultaneous falls. Mean and 95th percentile step times exclude rendering. On a phone, repeat **Pincer**, **Relief** and **Asymmetry** on both battlegrounds. Check sustained camera panning, movement during held attacks, knockdowns, a return to the menu and a second launch.

## 0.0.13b.3 — Cohesion

In The Arena, select either battleground and **Cohesion Drill**. Six teal allies face six opponents. Each unit has two pikemen, a swordsman on the flank, a gunner, a Vanguard and a swordsman bearing the standard. Move away from the centre to watch the two units fight independently.

The allied column deploys into line as it advances. Look for **DISRUPTED**, **ROUT** and **RALLY** above the formation. Compare targeting the officer with scattering the ranks using Make Way. A surviving standard can help rally a unit after its officer falls. The standard bearer remains ordinary infantry.

Squadron morale governs willingness to fight. Cohesion measures how closely the survivors can hold their assigned positions. Personal fear remains local. None of these changes damage, HP or movement stats. A rout leaves survivors alive and the victory count unchanged.

Squadron control applies to Cohesion Drill and the six Asymmetry encounters. The provisional formation offsets, movement objectives, thresholds and four decisions per second are in `src/cohesion.js`. Instinct still owns spacing, firing lanes, weapon timing and interruption. Each unit receives intent between actions, including after an order changes mid-strike.

## 0.0.13b.2.3 — Officers

Choose **The Arena → Almar → either battleground → Officer Drill** to fight the three short-sleeved Zentian officers together. All three can be selected for Focus and can dodge. They carry conventional weapons and cannot parry or trigger Reflex.

For individual fights, choose **Against the Wall** for the sword-wielding Vanguard, **Halberd Drill** for the Halberdier or **Fusilier Drill** for the Fusilier. The Halberdier alternates a descending cut, a wide sweep and a straight thrust. The Fusilier has one pistol round. Step out of his firing line after he finishes tracking and watch him close with the sabre.

## 0.0.13b.2.2 — Ranks

Choose **The Arena → Almar → either battleground → Infantry Drill** to see the Zentian swordsmen, pikeman and gunner. The first swordsman carries a long, blank standard on his back. It can go on any of the three kits. The bearer still uses his own weapon, permissions and hit volume.

**Firing Drill** isolates the gunner. Watch for the muzzle flash, recoil and two ramrod strokes. The reload takes 3.60 seconds after recovery. A gunner can back away while loading. Interrupting him suspends the reload and leaves the weapon empty. With a clear lane, successive shots land about 5.3 seconds apart.

## 0.0.13b.2.1 — Poise

After an enemy hit staggers Almar, he resists further hit stagger for 1.2 seconds from the moment he regains control. All attackers share that window. Hits still deal damage and cannot extend the window. Tap Attack during stagger to queue one strike or hold to chain.

Conventional weapons can interrupt wind-up and Recovery. During BAP only Arnaga practitioners can stagger Almar with a strike. Clash, parry, forced movement, Discharge and Collapse retain priority.

## Instinct in Free Play

Choose **The Arena → Almar → either battleground → Instinct · Test**. A teal ally fights alongside Almar against a swordsman, pikeman, gunner, Vanguard and Practitioner. Only the five hostiles count toward victory. The two officers accept Focus. Watch for the gunner’s aiming and reload cues.

Use **The Duel**, **Pike Drill**, **Firing Drill**, **Against the Wall** or **Duel of Composure** to isolate an opponent. **Infantry Drill** puts four conventional soldiers in the arena. See [Instinct](docs/instinct.md) for the provisional weapon values and integration points.

## Run locally
Serve the repository root over HTTP, e.g. `python -m http.server 8000`, then open http://localhost:8000. Do not open index.html as a local file: ES modules require HTTP on most browsers.

Landscape only: portrait and backgrounding pause gameplay; landscape resumes unless manually paused. Touch and drag anywhere in the lower-left movement area. The larger joystick appears centered at the touch origin and remains there until the next touch. Keyboard controls remain for developer testing only. Watch each opponent’s wind-up. Soldiers can attack simultaneously when they have clear lanes. Move off a committed line to evade a thrust or shot. Hold the Strain diamond for one full second (two in Collapse) to lower one Strain level without draining progress within the level. Release or damage cancels without benefit. Passive recovery is 13⅓ units/s. Eight-direction Reflex prompts only collision-clear escape routes. When a force-induced ragdoll launches Almar, allow one second for the continuous cinematic ease-in, watch the 1.2-second animated four-corner pattern on the enlarged diamond, then trace it within two seconds. Keep the left joystick held during Recovery or Reflex: it continues tracking and resumes control as soon as the physical/action lock ends to land standing at the original collision-resolved destination. Almar has 100 Arnaga units per Strain round. At Strain I or II, a practitioner’s Solid Edge or Arc may trigger Arnaga Reflex. Follow the swipe prompt to evade for Strain. Failing costs HP. Drag empty space on the right to look around; release to return to Almar. Press Attack to start a strike. Hold to repeat Pierce, Reave and Impale, or tap again during a strike to queue one follow-up. Each wind-up plants Almar. Steer with the joystick during the strike to step in any direction. Sliding your thumb off Attack keeps the chain going until you release. Tap a hostile officer or practitioner to lock on. Tap that opponent again to unlock, or tap another eligible opponent to switch. Drag a directional skill to aim it and release over × to cancel. Normal camera framing is PC-centred and fixed-zoom. Refocus is a self-channel. The Babylon 8.47.2 library is loaded from cdnjs; no build step or npm install required. Internet is needed for the Babylon library until it is bundled.

## Source
- src/main.js handles startup, the game loop and HUD
- src/frontend/ holds the title, menu artwork, The Arena, audio and pause panels
- src/skills.js: provisional ability and sword sequence definitions
- src/swordsmanship.js: shared attack geometry, legacy NPC sword specs and attack animation
- src/flow.js defines Almar’s strike paths, timing and footwork
- src/almar-flow.js samples the authored poses and solves Almar’s leg positions
- src/flow-steps.js tracks each boot using collision-resolved displacement
- src/manifestation.js ties each weapon and its effects to the strike path
- src/sword-audio.js plays manifestation, movement and contact sounds
- src/combat.js: combat simulation, enemies and waves
- src/combat-math.js: pure targeting and locked Strain levels
- src/strain-config.js: level visuals, discharge and dialogue
- src/combatants.js defines combat permissions, allegiance and AI settings
- src/enemy-types.js defines weapon profiles, units and Free Play lineups
- src/enemy-tactics.js handles local perception, fear, movement decisions and spacing
- src/weapon-contact.js resolves the first obstruction in a committed shot
- src/zentian-motion.js samples battle stances, movement, weapon actions and equipment drops
- src/zentian-livery.js applies cloth dyes and optional standard designs
- src/infantry-visuals.js draws ally markers and fallback equipment
- src/voice.js: temporary browser speech synthesis
- src/skill-input.js handles Attack, Refocus and skill gestures
- src/target-input.js distinguishes taps on projected opponents from joystick and camera drags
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

Almar retains his 81-joint rig and 49 packaged clips. His basic attacks use the 60 Hz Flow motion study, sampled on the combat clock. Consecutive attacks share endpoint poses. A separate transition carries the low finish of Impale into another Pierce. Almar’s feet follow actual movement after collision checks, so a wall or a change of stick direction can shorten the step. During Recovery the legs can resume walking immediately. Debug identifies the active rig.

The browser loads the compact keys in `src/flow-track.js` with the game. To revise the motion, edit the curves in `tools/almar/bake_flow.py` and run `python tools/almar/bake_flow.py` with NumPy and SciPy installed. The script reads the bind pose from `assets/characters/Almar.glb`. Playing the game requires no baking step.

## Almar’s basic attacks

Each strike has a stationary wind-up and an execution phase (BAP). Recovery starts only when the chain stops. Pressing Attack during Recovery continues to the next strike. Letting Recovery finish resets the next strike to Pierce. This timer is separate from the four-corner ragdoll Recovery prompt.

| Attack | Wind-up | BAP | Recovery | Full stick travel | Arnaga | Strike path |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Pierce | 0.40 s | 0.32 s | 0.28 s | 0.72 m | 3 | Narrow forward thrust |
| Reave | 0.45 s | 0.40 s | 0.30 s | 0.56 m | 5 | 200° rising guard to low sweep |
| Impale | 0.50 s | 0.36 s | 0.42 s | 0.46 m | 8 | Three daggers gather above the left hand and project across a 36° fan |

The joystick keeps its 15% dead zone. During BAP, easing off immediately reduces travel and releasing stops it. The attack keeps its committed direction. The weapon and hit detection share the same path, with up to 3.2 m of reach from Almar’s moving position. Every actor or prop can take one hit per strike. A released dagger fan finishes its flight even if Almar is staggered.

With no lock, the stick sets the strike direction. With the stick centered, each wind-up aims at a nearby visible opponent or keeps Almar’s current facing. He can strike empty space.

Tap an officer or Practitioner to focus them. Gold chevrons mark the selected opponent. Tap them again to unlock or tap another eligible opponent to switch. Rank-and-file soldiers, allies and props cannot be locked. Distance alone never clears a lock. A defeated, removed or invalid opponent loses the marker.

While locked, Almar faces the opponent through each wind-up. The strike commits as BAP starts. The stick controls whether he advances, retreats, steps sideways or holds position. He never chases. The opponent can evade or move out of reach, and other hostiles in the strike path can still take damage. Allied fighters can stagger or be pushed without losing HP or Arnaga.

Arnaga is spent once as BAP begins, including on a miss or ordinary parry. A wind-up interrupted by stagger or Clash is free. A pending Discharge or Collapse takes precedence over the next strike. Collapse disables basic attacks until Refocus.

## Almar’s skills

Tap Dodge to move toward the locked opponent. Without a lock, Dodge follows the stick or Almar’s facing. Drag Dodge or Stay to aim manually for one cast. The existing lock stays active.

**I · Stay** prioritizes the locked opponent within 6 m and in line of sight. Otherwise a tap selects the nearest valid enemy. The non-homing javelin costs 25 Arnaga, deals 24 base damage and pins for 2 s after a 0.5 s wind-up. Cooldown is 4 s. Inside Beat remains NPC-only.

Skill II: Make Way (Self-Cast), 55 Arnaga, 15 base damage, 3m radial sweep, 7s cooldown, .5s preparation/.6s two-turn sweep/.3s base recovery. Three curved sabres, one damage event per victim, mass-dependent impulse and light-enemy knockdown. NPC Solid Edge remains unchanged.

Skill III: Witness (Self-Cast, Strain IV only), 1s activation and 10s active, 55% forward-only movement speed and 90°/s yaw, incoming HP damage ×.35, superarmor; four persistent montantes. BA becomes Dominance, unlimited manual 1.5s alternating commands while Witness lasts (one continuous turn; .30s unfold, folding from 1.15s), each sword deals 14 fixed damage once per target, radius 3m. Forced non-damaging but force-producing Collapse at expiry; 30s cooldown starts then. Player kills of Arnaga users during Witness add 2s each, uncapped. Golden eye diamond drains, pulses on extension and shatters. Subtle body glow and low-frequency camera shake accompany Witness and Dominance. NPC Fracture Arc retained.
