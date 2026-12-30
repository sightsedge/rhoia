# RHOIA changelog

## 0.0.13b.5 — Logistics

- Add Logistics Laboratory to The Arena. Watch two autonomous armies from above or intervene as Almar.
- Connect headquarters, outposts, encampments and forts. Contests suspend support and isolated positions lose reinforcement and safe withdrawal functions.
- Require occupation by two eligible soldiers. An Exemplar can drive out defenders and deny supply. Killing an officer alone never transfers ownership.
- Dispatch complete six-person squadrons from finite reserves. Command weighs threats, territory, available troops, officers, supply, morale and Momentum.
- Show field strength, reserves and Momentum. Mark contested and isolated positions and report headquarters capture or army defeat.
- Preserve the existing battlegrounds, encounters, combat timings and Arnaga costs. Add tests for network changes, recapture, reserve exhaustion, autonomous battles and player intervention.

## 0.0.13b.4 — Asymmetry

- Add six Arena encounters on both battlegrounds, from a single infantry line to four opposing squadrons with two practitioners.
- Let infantry-only lines follow standing orders under their standard. Resolve overlapping manifestations by side and distinguish friendly and hostile Discharge and Collapse.
- Match sword and Vanguard thrusts to narrow strike paths. Allow posted officers to use available ranged attacks. Set officer durability by kit and reduce ordinary melee damage between rank-and-file soldiers.
- Reuse the Zentian field and command rigs, mark allied practitioners, share uniform materials and limit the largest previews to representative soldiers.
- Reduce work for distant marches, offscreen rigs, settled bodies and collision constraints. Preserve 120 Hz body physics, full attack clocks and the shared Poise window.
- Add mixed encounter regression checks and a repeatable headless combat and casualty benchmark.

## 0.0.13b.3 — Cohesion

- Add Cohesion Drill on both existing battlegrounds. Two six-person units advance and engage independently of Almar.
- Deploy a marching column into a fighting line with forward pikes, a sword flank, a gunner on the wing and a protected standard.
- Officers direct advances. A surviving officer or standard can rally routed soldiers once clear of immediate danger.
- Track formation integrity and shared morale separately from individual fear. Losses, visible manifestations, Discharge and Collapse affect battlefield decisions.

## 0.0.13b.2.3 — Officers

- Replace the Vanguard placeholder and add the Halberdier and Fusilier. All three use the short shirt, fitted shoulder armour and animated mantle and plume. The infantry assets stay as shipped in Ranks.
- Add Halberd Drill, Fusilier Drill and Officer Drill to both Arena maps. Keep the original Vanguard encounters.
- Time the halberd and sabre strikes to the weapon edges. A Fusilier fires one pistol round when he has a clear shot, then closes for melee. His pistol and sabre drop separately when he falls.

## 0.0.13b.2.2 — Ranks

- Equip the three infantry roles with the Zentian formation models in Arena previews and battle. They use drawn weapons and ready stances. The Vanguard, Practitioner and Skirmisher keep their current models.
- Give the first swordsman in Infantry Drill a back-mounted standard. The attachment fits all three kits and falls independently of the bearer. Only the cloth takes the allied uniform colour.
- Match sword and pike contact to the committed strike. Align gunfire with the muzzle on frame 6 and lengthen the gameplay reload from 2.60 to 3.60 seconds. Loading continues during movement and pauses when interrupted.

## 0.0.13b.2.1 — Poise

After an enemy hit staggers Almar, he resists further hit stagger for 1.2 seconds from the moment he regains control. All attackers share that window. Hits still deal damage and cannot extend the window. Tap Attack during stagger to queue one strike or hold to chain.

Conventional weapons can interrupt wind-up and Recovery. During BAP only Arnaga practitioners can stagger Almar with a strike. Clash, parry, forced movement, Discharge and Collapse retain priority.

## 0.0.13b.2 — Instinct

- Add Swordsmen, Pikemen and Gunners to the individual infantry rules. The Vanguard is a conventional officer and the Practitioner is an Arnaga-endowed officer. The Exemplar profile is available for future opponents.
- Let several opponents attack at once when space, weapon reach and clear lanes allow. Soldiers withdraw from Witness, respond to nearby losses and press a visible opening after Collapse.
- Resolve conventional strikes by timing and physical contact. A pike thrust, gunshot or officer strike can interrupt Almar. Brief stagger resistance leaves incoming damage intact. Only designated Arnaga techniques can prompt Reflex.
- Keep Focus on hostile officers and Exemplars. Almar’s attacks can stagger or displace allies without costing them HP or Arnaga. Only hostile casualties count toward arena completion.
- Add Pike Drill, Firing Drill, Infantry Drill and Instinct · Test on both existing battlegrounds. The mixed test includes a teal ally. Soldier equipment and balance are provisional.

## 0.0.13a.2 — Focus

- Tap a Vanguard, Practitioner or named officer to lock on. Tap again to release or tap another eligible opponent to switch. Gold chevrons mark the selected opponent. Camera and joystick drags leave selection alone.
- Hold Attack to chain, even if your finger slides off the button. Remove drag targeting and both targeting rings. Aim freely with the stick or center it for nearby assistance.
- Track the selected opponent during wind-up and commit the strike at execution. Step in any direction or stand still. Keep Flow’s attack timing, spatial damage, reach, Arnaga costs and Recovery.
- Prioritize the lock on tapped Dodge and on Stay within its existing range and line of sight. Drag either skill to override it for one cast.

## 0.0.13a.1 — Flow

- Bring the motion study onto Almar’s rig. He drives a left-handed thrust, turns through a falling glaive cut and launches three daggers from above his hand. A held chain carries the low release into Pierce.
- Keep a supporting boot planted through direction changes and collisions. Shorten a step when needed and carry the final stance into the next wind-up or Recovery.
- Pin the spear and glaive to the animated palm. Match their tips, the dagger fan and fading trails to the moving strike paths. Impale gathers for the first 31% of execution before the daggers leave the hand.
- Add separate sounds for manifestation, air movement and boot contact. Retain the existing strike costs, range, phase durations and damage.

## 0.0.13a — Flow

First combat update for **0.0.13 — The Theatre of War**.

- Hold Attack to loop Pierce, Reave and Impale. A tap during any swing queues one more. Recovery starts only when the chain ends and can be interrupted to continue it.
- Keep both feet planted during wind-up. Steer each strike with the joystick and walk freely during Recovery. Pierce holds its ground after the step and Impale stays grounded.
- Hit every enemy along the moving spear, glaive or dagger fan once per strike. Pay Arnaga at execution and resolve pending Discharge or Collapse before chaining.
- Aim each unlocked strike afresh. Drag to lock an elite or named officer. Infantry remain eligible for temporary aim assistance and spatial damage.
- Rework Almar’s left-handed poses, foot placement, follow-through and transitions using the existing rig. Update Controls and the build label.

## 0.0.12g.1 — Arena previews

- Reveal the animated anatomical diagram on waits over 800 ms, with a static reduced-motion version.
- Prepare the battleground props and shared encounter rigs alongside portraits on Arena entry.
- Keep selection visible and interactive while browsing. Release preview rigs on exit or launch.

## 0.0.12g — Frontend loading

- Settle title artwork before playback and simplify the touch-device title reveal to avoid flicker.
- Cover screen changes while required artwork and 3D scenes are prepared.
- Show the build in main-menu Settings and restart the main theme after returning from combat.

## 0.0.12f — Credits

- Credits roll automatically over the scriptorium, with the studio logo and production credits. Pause, resume, scroll manually, or replay.
- The three Arena selection screens use only their step titles. Review Encounter retains The Arena above its title.

## 0.0.12e — Exemplars

- Choose Exemplar shows six portraits in staggered diamonds. Almar displays his epithet, health, attack reach and speed.
- Five locked Exemplars show silhouettes, with a larger view for Pana. Previewing them cannot change the encounter.

## 0.0.12d — Homeward

- Tap to Begin requests fullscreen and starts The Weight of Knowledge under the studio eye. The diamond becomes the diagram’s heart. ARNAGA resolves at 7.52 seconds, followed by an optional second pulse at 14.6 seconds.
- The Journey and The Arena replace Campaign and Free Play. Choose Battleground sets the arena layout.
- Quit asks “Homeward? Shall we leave Rhoia for now?” Back remains the default. The browser prototype returns to Tap to Begin on confirmation.

## 0.0.12c — Title, main menu and pause

- The hand-drawn diagram and ARNAGA lettering enter and withdraw separately over the Campaign castle. The diagram idles behind the carousel. Each selection has its own landscape or interior.
- Campaign opens a development notice. Confirming Quit returns to the screen before the studio splash, clears Free Play choices and preserves audio settings.
- Pause keeps the encounter frozen while you browse illustrated combos, skills, movement, recovery and shared Settings. Debug groups the encounter presets, restart, fullscreen, diagnostics and Proving Grounds tools.
- Leaving an encounter now asks for confirmation and restores Free Play focus. Back returns to the same pause menu.

## 0.0.12b — Free Play
- Choose Almar, one of two arena layouts and one of eight existing lineups. Inspect the live models, edit the review, then launch with the gong transition. Pause can return to the main menu.
- Arena selection controls props and the physics tools independently of the lineup. The original pause picker retains the bundled encounter presets.

## 0.0.12a — Identity
- SES V4, ARNAGA reveal, circular menu, Settings and Credits. Local Cinzel and The Weight of Knowledge, separate persistent levels for music and effects. Free Play opens the baseline encounter at this checkpoint.

## 0.0.11d.3 — Sovereignty
- Unlimited manual Dominance commands within Witness; qualifying player kills of Arnaga users extend remaining time by 2s each, uncapped. Timer HUD and gold extension feedback.
- 3Hz low-amplitude camera oscillation during each Dominance cast; subtle body-following champagne aura throughout Witness. Continuous sword trajectory unchanged.

## 0.0.11d.2 — Sovereignty
- Independent rotational and extension easing, continuous 360-degree flourish; first half of folding remains a live cut, final half harmless.

## 0.0.11d.1 — Sovereignty
- Historical-proportion 1.65m montantes with articulated silhouette, staggered rear formation and independent floating motion. 0.9m levitation, 55% forward speed and 90°/s yaw, live actor-relative attack trajectories.
- Dominance: 3m radius, 14 damage per sword, zero windup, 1.15s continuous unfolding sweep and .35s settle. Four commands maximum, alternating directions; one hit per blade. Curved spatial trails follow actual blade geometry.
- Entry vignette, camera push-in and audio swell; Witness expiry shatters the HUD and swords with a single IV-equivalent pure-force pulse at the Collapse eruption. Ordinary Collapse unchanged.

## 0.0.11d — Witness & Dominance
- Strain IV-only Self-Cast transformation; 1s activation, 10s active, 25% movement, direct HP damage at .35 multiplier, immunity to interruption and force, no Arnaga or recovery. Four persistent montantes, four manually initiated alternating grouped sweeps; one hit per blade, no knockback, directional blocks and dodge. Buffer one command during activation or folding.
- Embellished golden eye Strain diamond, perimeter timer, shattering at Collapse burst; levitation, restrained hand commands, activation camera, heavy sweep sound. Forced ordinary non-damaging Collapse, 30s cooldown from expiry. NPC Arc preserved.

## 0.0.11c.2 — Tightening
- Make Way radius reduced from 4m to 3m; two full rotations per sabre over .6s. Windup .5s and base recovery .3s retained (1.4s total). Radius preview, blade/trail geometry, contact intervals and sweep audio updated together; damage, cost, cooldown and knockback unchanged.

## 0.0.11c.1 — Responsiveness
- Make Way: .5s windup, three full rotations over .7s, .3s base recovery; curved slash ribbons replace radial spokes, subtle camera shake and one sweep sound. One 15-damage packet per enemy remains.
- Self-cast release-to-commit with cancel gesture; BA prioritizes nearby eligible enemy when current lock leaves range; explicit directional selection keeps pursuit. No targetless BA while moving. 15% radial joystick dead zone.

## 0.0.11c — Make Way
- Replace player Solid Edge with Self-Cast Make Way: 55 Arnaga, 15 base damage, 4m radius, 7s cooldown; .7s windup, .6s coordinated sweep, .3s base recovery.
- Three independent curved sabres, continuous angular sweep and cutting-energy trails, once-per-target damage, collision-aware mass-scaled push and light-enemy knockdown. No invulnerability or hitstop; canceled casts stop future hits.
- Dedicated planted gesture and brief camera zoom-out; existing QTE/discharge priority and NPC Solid Edge preserved.

## 0.0.11b — Stay
- Replace Almar's Inside Beat with Auto Lock Stay: 6m, 25 Arnaga, 24 base damage, 4s cooldown, 0.5s windup. Dedicated left-handed throw, shallow ballistic javelin, swept collision, 2s restrained in-place pin, no knockback.
- Revalidate locked target and aim precisely at release; no cost on canceled windup. Projectile persists independently, can miss or be intercepted. Brief camera follow with higher-priority cinematics preserved.
- NPC Inside Beat and existing BA/other skill behavior retained.

## 0.0.11a.5 — Engagement
- Pierce's 0.6m lunge follows the torso extension and withdraws in recovery. No teleport or extra reach.
- Faint press ring, two drag rings and target brackets; 6m lock range, 3.2m attack range, enemy-first directional selection and collision-aware pursuit preserving combo stage.
- Resolve clashes before eligible Reflex; due simultaneous special attacks resolve through the enemy pipeline once.

## 0.0.11a.4 — Stability
- Reset skeletal transforms before every clip sample; blend from the outgoing displayed pose toward clean incoming samples. Avoid same-clip animation restarts and stale Almar skinned bounds.
- Ground living Almar skill/stagger poses while preserving authored hop and physics-owned states.
- Ordinary paid parries advance BA stage with existing stagger, hitstop and counterattack intact; mutual clashes still cancel and reset for no cost.

## 0.0.11a.3 — Commitment
- Full-body ready stance, lower-body articulation, locked joystick locomotion during BA while retaining input.
- Pierce steps forward 0.60m; Reave continuous 120-degree sweep without midpoint hitstop; Impale gathers both hands, launches three level daggers and leaps back 0.80m. Movement collision-checked, no invulnerability, impact origin fixed before displacement.
- Unified 3.2m BA target and hit range. Existing costs, damage, timings, clash and Discharge behavior retained.

## 0.0.11a.2 — Martial Form
- Left-handed Pierce (85-degree torso twist) and right-to-left 120-degree Reave; shared body/weapon phase sampler, return to ready.
- Cosmetic interrupted weapon fall, collision sampling and slow dissolution. Ordinary locomotion 25% slower for all actors. Camera pitch 50°, distance 80% of original.
- Preserve attack timing, damage, resource payment, projectile behavior, dodge and ragdoll mechanics.

## 0.0.11a.1 — Martial Expression
- Separate weapon proportions from hit reach: spear 2.2m, glaive 2.0m, thinner shafts and refined blades.
- Weapons visibly form throughout windup, brighten at commitment and dissolve after execution or interrupted windup.
- Dedicated Almar upper-body keyframes layered over existing locomotion; primitive fallback articulates the right arm, Knight fallback retains imported attack clips.
- Impale windup previews share launch presentation with live projectiles; collision paths, travel range, timing, costs and damage unchanged.

## 0.0.11a — Manifestation
- Character-specific Pierce, Reave and Impale with 3/5/8 actual Arnaga costs; 4.5m target radius; empty-handed Almar.
- Single-target thrust, 120-degree sweep and three swept collision-tested spearheads; one damage hit per target per volley. Melee parry/clash retained, projectiles cannot enter sword clashes.
- Temporary golden weapon geometry, stage labels and collapse attack lock. Existing enemy attacks and active skill mechanics retained.

## 0.0.10e.2 — Recovery Pacing
- Real-time Recovery phases: 1s ease-in, 1.2s animated demonstration, 2s input; resolve on completion, mistake, release or timeout. Delayed chained bursts retain the same cinematic and complete before demonstration.
- Unresolved post-launch flight at 5% simulation speed, smooth camera handoff and release; physical solver and landing position unchanged.
- Preserve joystick pointer capture, anchor and live direction during Recovery and Reflex; dedicated right-half Reflex swipe area allows simultaneous input. Combat locks suppress movement until recovery or dodge completes.

## 0.0.10e.1 — Recovery Refinement
- Single enlarged Recovery diamond with animated 0.8-second demonstration and fade; two-second input window unchanged.
- 14% corner radius with padded hit surface, continuous tracing and optional haptic feedback per accepted corner. Wrong order and premature release still fail.
- Maintain cinematic speed through the extended demonstration, preserve force, landing and Recovery outcome rules.

## 0.0.10e — Equilibrium
- Refocus is one uninterrupted hold per level, preserving within-level Strain; unavailable at I. Player passive recovery reduced by one third.
- Eight-direction Reflex with full swept checks against walls, props and living actors.
- Force-induced ragdoll Recovery uses a real-time four-corner tracing QTE, seamlessly handed off from enemy Discharge contraction/burst. Correct trace gives a blue result and procedural airborne reorientation; wrong trace or timeout gives red and normal recovery. Physical displacement and collision resolution are unchanged; successful landing skips the stand-up and attack lock.

## 0.0.10d — Composure
- Distinct standby spacing for non-attacking enemies; larger role-aware personal space.
- Destructible targets, BA drag range and selection line, joystick fallback at actual attack commitment.
- Positive HP or Strain damage interrupts both sides, including Vanguard windups; mutual clashes remain damage-free.
- Almar has 100 Arnaga units per round / 400 total. His own costs and passive recovery scale 4×; enemy damage, practitioner capacity and practitioner costs do not change.
- Enlarged, animated hold-to-Refocus diamond. Continuous recovery at 100/s, two-second uninterrupted Collapse recovery, release or hit cancels. Displayed damage is floored.

## 0.0.10c — Spatial Awareness
- Unified character-specific BA acquisition, retention and facing radius (Almar: 3.15m); committed strike direction survives target loss.
- Normal camera follows Almar at constant zoom; manual pan, Reflex and Discharge cinematics retained.
- Reserved tactical positions, predicted ally motion, obstacle-aware steering and attack opportunity handoff.
- Existing combat timing, Arnaga costs and Discharge physics retained.

## 0.0.9 — Character Foundation
- Original approved Almar prototype geometry, 174 cm, 25 joints, 20,954 triangles and 23 simulation-sampled skeletal clips. Custom GLB with independent skinned scarf and sword; original mesh unchanged.
- Reuse three existing CC0 enemy placeholders; scale Swordsman/Vanguard/Skirmisher/Practitioner to 180/200/165/182 cm. Preserve gameplay colliders and combat timings. Anchor floating indicators to rendered character height.
- Physical stride sampling, short locomotion blends, exact impact progress, dedicated stationary Collapse pose, ground-compensated vertical root tracks with no horizontal root motion. Fallback to knight or existing procedural renderer on load failure; pause HUD indicates custom Almar status.
- No rigid-body physics, ragdoll or dynamic props yet. On-device rendering and animation feel require playtest.

## 0.0.6 — Swordsmanship
- Attack joins the hold/drag/release/cancel aiming system. Tap auto-selects a nearby visible enemy. I/II use a .45m-radius directional corridor, 1.85m reach with .30m target radius; only the selected enemy can take damage, rechecked against the fixed attack corridor and line of sight at impact. No retarget or damage to new entrants. III hits all enemies in a 120-degree cone at impact.
- Windup .40/.40/.45s; impact follow-through .10/.10/.15s; recovery .20/.20/.30s. Damage 18/22/28, zero Strain, no additional cooldown. Graduated hitstop and provisional synthesized impact sounds, independent pause-menu SFX toggle.
- 1.2s continuation window starts after full recovery, held attack aim and manual dodge preserve remaining time, cancel does not consume stage, offensive skills/Refocus reset; successful Reflex preserves the last completed stage, failure resets. Roman stage shown on Attack; weighted swing and target highlights.
- No changes to enemy tuning, movement or Reflex timing. Headless combat checks passed; audio, browser, multitouch and balance require playtest.

## 0.0.5a — Combat Tuning
- Shared momentum solver for enemy locomotion (3.4m/s cap, same acceleration/braking and sharp pivots), independent guarded facing, directional footwork and collision-aware steering. Enemies brake before winding up; ordinary commit range 1.35m, special commit range 1.9m.
- Special strike: 2.4m cone from final attack origin, 120 degrees, .45s windup; .25s limited tracking (180 degrees/s), followed by .20s locked .6m collision-checked lunge. Telegraph previews the collision-clamped final origin. Normal strikes unchanged.
- Arnaga Reflex distance 2.5m; safe-route checks, .9s window, 8 Strain, 18 HP failure damage and special cadence unchanged. No changes to Almar's movement parameters. Browser/mobile playtest still needed.

## 0.0.5 — Weight & Instinct
- Landscape-only orientation overlay; portrait and hidden document suspend simulation and QTE clock, release inputs and preserve manual pause state.
- Run cap 3.6m/s, gradual acceleration/braking, reduced speed through turns, braking before >90° pivots. Dodge and lunges remain committed motions.
- Normal enemy windup .40s; special .55s, every third attack starting with the second. Distinct amber telegraph. Actual contact at Strain I/II may trigger Arnaga Reflex. No prompt on miss, manual dodge, high Strain or absence of safe escape route.
- .18s cinematic lead, 15% simulation speed, .9s real-time swipe window, 35% camera distance reduction. Correct swipe performs 2m collision-checked dodge for 8 Strain; wrong swipe or timeout deals 18 actual HP without adding Strain. Temporary HP display, energy trail, smooth camera recovery.
- Normal Strain thresholds, skills and engagement rules preserved. Timings/cadence provisional. Actual device orientation, swipe ergonomics and FPS require playtesting.

## 0.0.4 — Presentation & Readability
- Removed title/build/debug from gameplay; pause menu contains title, version, renderer, FPS, resume, restart, fullscreen, voice toggle and controls. Minimal encounter counter and temporary victory status.
- Larger uniformly spaced skill buttons with a larger primary attack. Diamond retained as Refocus and moved to clear top-left space.
- Right-side empty-space drag pans the camera with bounded offsets and smooth return; movement and skill pointer controls retain priority. Subtle engagement/discharge zoom and restrained discharge shake share the same frame with the overlay.
- Dialogue and damage text use live actor references and the same camera projection; stacked text above character heads follows movement and knockback, including after camera panning. Added occasional provisional enemy subtitle barks; synthesized speech remains Almar-only.
- Added preliminary sword anticipation/follow-through, Refocus posture, dodge lean, and enemy stride/weapon/recoil visuals. No changes to damage, Strain thresholds, AI engagement rules, action timings or skill definitions.
- Direct math and static integration checks; full browser and touchscreen validation remains required. Art and audio remain placeholders.

## 0.0.3 — Power & Presence
- Four equal internal Strain bands; diamond shows level and next-threshold progress, doubles as Refocus, displays channel and Collapse cracks.
- Passive recovery cannot descend levels. Refocus drops exactly one level to 0%; Collapse returns to IV 0%, without healing HP. No Refocus cooldown; 1s/50% movement or 2s/35% in Collapse, interruptible.
- Each upward threshold produces escalating radial damage, stagger, knockback, flash, aura, vibration and provisional dialogue. Multiple crossings emit each pulse; Collapse has a distinct non-damaging break effect.
- Arnaga power scales with pre-cast level; recovery commitment increases. Collapse normal speed is 65%. No input disruption.
- Fixed three-swordsman encounter replaces escalating waves. Enemies lock on, maintain spacing, circle, commit, telegraph directional attacks, recover and retreat. One attack slot normally, two in Collapse. Higher Strain increases spacing.
- Tuning and voice lines are provisional. Device speech depends on browser support; subtitles always available. Full runtime, multitouch, AI and balance require playtesting. No skill redesign.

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
