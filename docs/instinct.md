# 0.0.13b.2 — Instinct

## Free Play

Select Almar in The Arena, then choose either battleground and a lineup. The original arena gives clear sight lines. The Proving Grounds adds movable cover.

| Encounter | What to check |
| --- | --- |
| The Duel | A swordsman pressures Almar in close quarters. A cut adds Strain without stopping a basic attack while Arnaga protects him. |
| Pike Drill | Close the gap to force a withdrawal, then move across the thrust after the line settles. |
| Firing Drill | Break the firing lane or sidestep a committed shot. Look for the reload after a shot, including a miss. |
| Against the Wall | Tap the Vanguard to lock on. Catch him during a dodge if the blade still reaches him. |
| Halberd Drill | Step outside the narrow hew, back off from the longer sweep and sidestep the point. |
| Fusilier Drill | Sidestep the off-hand pistol shot. Watch the Fusilier close and switch to sabre attacks. |
| Officer Drill | Check all three officers together, including selection, dodges and firing lanes. |
| Duel of Composure | Check practitioner parries, Clash and low-Strain Reflex against Solid Edge or Arc. |
| Infantry Drill | Two swordsmen, a pikeman and a gunner can attack concurrently. One swordsman carries the standard. Line up a Pierce or sweep several soldiers with Reave. |
| Instinct · Test | Fight one of each infantry type and both officers beside a teal swordsman. Only the five hostiles count toward victory. |

## Combat rules

| Class | Focus | Reactive dodge | Parry, block and Clash | Reflex |
| --- | --- | --- | --- | --- |
| Rank-and-File | No | No | No | No |
| Conventional Officer | Yes | Yes | No | No |
| Arnaga-Endowed Officer | Yes | Yes | Yes | Designated skills |
| Exemplar | Yes | Yes | Yes | Designated skills |

The table describes the maximum permissions for a hostile unit. A scenario can disable individual permissions. Disabling Focus also disables Reflex. An NPC must move clear of the strike to dodge it. Ordinary infantry can reposition to regain reach or an open lane, but never evaluate a player strike to evade it.

A conventional attack tracks only early in its wind-up. The player can interrupt it with stagger, knockback or a killing blow. At execution the attack samples its committed geometry once. A gun checks the nearest body or obstacle along that ray. A friendly blocking the shot prevents discharge by default. The gunner recovers and completes a reload after firing.

Almar pays once at BAP entry. Allies can absorb contact, stagger and move under force with zero HP or Arnaga loss. The NPC friendly-fire switch is independent of this protection. Discharge remains nonlethal.

## Provisional tuning

| Unit | HP | Attack start distance | Wind-up | Execution | Recovery | Base damage |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Swordsman | 14 | 1.35 m | 0.60 s | 0.12 s | 0.82 s | 18 |
| Pikeman | 15 | 3.00 m | 0.69 s | 0.16 s | 0.94 s | 17 |
| Gunner | 12 | 9.20 m | 0.85 s | 0.09 s | 0.33 s | 22 |
| Vanguard | 108 | 1.65 m | 1.02 s | 0.12 s | 1.40 s | 24 |
| Halberdier | 86 | 1.90 m | 1.02 s | 0.12 s | 1.40 s | 25 |
| Fusilier | 68 | 1.55 m | 1.02 s | 0.12 s | 1.40 s | 21 |

The table lists regular attacks. In Asymmetry, a melee hit from rank-and-file against rank-and-file deals half base HP damage rounded up. This leaves a swordsman alive after one ordinary thrust. Almar, practitioners, officers and shots use the full damage rules. The third Swordsman attack thrusts 1.90 m along a 0.36 m line. The Vanguard thrusts 2.20 m along a 0.45 m line.

These timings use simulation seconds. A gunner takes 0.42 s to ready his weapon before wind-up. A fired shot costs 0.09 s in execution, 0.33 s in recovery and 3.60 s to reload (108 frames at 30 fps). Movement can overlap loading. Stagger, pinning and knockdown suspend the remaining time. A miss consumes a round. Holding fire for a friendly in the lane preserves it. Pike thrusts and gunfire can stagger protected practitioners. NPCs retain their 0.48 s post-stagger window and can override it with `staggerResistance`.

Officer sweeps take 1.22 seconds to wind up. The Halberdier's third strike is a 2.22 m thrust along a 0.44 m line. A Fusilier may raise his pistol from 2.75 to 6.50 m. The shot travels up to 7 m and deals 20 base damage. He carries one round and keeps it if interrupted or forced to hold fire. The first discharge spends it for the rest of the fight, even on a miss.

## Unit and asset integration

In `src/enemy-types.js`, an encounter pairs each entry in `types` with optional `positions` and `units` overrides at the same index. The simulation and preview receive the same unit configuration. The following example gives a conventional officer a pike, a distinct faction and a purely visual standard.

```js
const officer = {
  classification: CLASS.officer,
  faction: 'expedition',
  allegiance: 'opposition',
  weapon: 'pike',
  visual: 'pikeman',
  weaponVisual: 'pike',
  tint: [.88, .76, .61],
  clips: {attack: 'Thrust'},
  attachments: [{kind: 'standard', color: '#994b36'}],
  courage: .75,
  permissions: {dodge: false},
  tuning: {recovery: .88, regular: {windup: .72, damage: 19}}
};
```

- Use `CLASS`, `PERMISSIONS` and `RELATIONS` in `src/combatants.js` for capability and side rules. Equal allegiances are allied by default. Other sides are hostile unless a relationship overrides them. Set `allegiance` to `'player'` for Almar’s side. Faction does not select behaviour.
- Use `ENEMY_TYPES` for bodies and movement profiles, and `WEAPONS` for reach, timing and hit geometry. The unit’s `tuning` overrides its weapon values. Set `combat.friendlyFire` for an active encounter or `INSTINCT.friendlyFire` for the reset default.
- Infantry and officers select a matching equipped rig from `CHARACTER_ROLES` by default. Explicit `visual` and `weaponVisual` overrides still work. A mismatched or missing rig uses the legacy equipment path. Officer weapon keys are `heavy`, `halberd` and `sabrePistol`. The two-handed grip and off-hand pistol are part of their respective rigs.
- Select a sword attack with `Chop`, `Slash` or `Thrust`, or a pike attack with `Thrust` or `Jab`. Leaving the override unset uses the normal sequence. A gunner raises, aims and fires once per commitment.
- `dyes` accepts hex colours for `cloth`, `sash` and `edging`. The default standard has blank linen and bronze trim. Optional attachment properties include `field`, `accent`, `pattern` (Plain, Stripe, Split or Border) and `crest` (a decoded image or the Sun example). The attachment leaves weapon behaviour and classification unchanged.
- `INSTINCT` controls perception cadence, search radius, grid size, probe steps, event lifetime, fear thresholds and stagger resistance. `SPACE` controls spacing and lane prediction. The default 0.12 s decision interval is offset per soldier. Marching infantry can use 0.20 s between decisions beyond 7 m from their opponent and clear of nearby hostiles. Each actor can override `thinkInterval` and `sight`. Movement, contacts and attack clocks continue between decisions.
- Individuals remember nearby visible casualties, Discharges and Collapse. Courage, isolation, nearby officers and visible openings affect local fear. Fear changes decisions only. Optional `order.target`, `order.intent` and `order.point` supply local intent. Formation, command, morale and routing belong to Cohesion.

Run `node --test tests/instinct.test.js tests/zentian.test.js tests/officers.test.js tests/asymmetry.test.js` for the Instinct checks and `npm test` for the full suite.
