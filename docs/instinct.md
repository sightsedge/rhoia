# 0.0.13b.2 — Instinct

## Free Play

Select Almar in The Arena, then choose either battleground and a lineup. The original arena gives clear sight lines. The Proving Grounds adds movable cover.

| Encounter | What to check |
| --- | --- |
| The Duel | A swordsman pressures Almar in close quarters. A cut adds Strain without stopping a basic attack while Arnaga protects him. |
| Pike Drill | Close the gap to force a withdrawal, then move across the thrust after the line settles. |
| Firing Drill | Break the firing lane or sidestep a committed shot. Look for the reload after a shot, including a miss. |
| Against the Wall | Tap the Vanguard to lock on. Catch him during a dodge if the blade still reaches him. |
| Duel of Composure | Check practitioner parries, Clash and low-Strain Reflex against Solid Edge or Arc. |
| Infantry Drill | Two swordsmen, a pikeman and a gunner can attack concurrently. Line up a Pierce or sweep several soldiers with Reave. |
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

These are regular attacks. A gunner requires 0.42 s of readiness and 2.60 s to reload. Pike thrusts and gunfire can stagger protected practitioners. After a stagger, the default 0.48 s resistance window suppresses another stagger while damage continues. An individual actor can override it with `staggerResistance`.

## Unit and asset integration

In `src/enemy-types.js`, an encounter pairs each entry in `types` with optional `positions` and `units` overrides at the same index. The simulation and preview receive the same unit configuration. The following example gives a conventional officer a pike, a distinct faction and a purely visual standard.

```js
const officer = {
  classification: CLASS.officer,
  faction: 'expedition',
  allegiance: 'opposition',
  weapon: 'pike',
  visual: 'swordsman',
  weaponVisual: 'pike',
  tint: [.88, .76, .61],
  clips: {attack: '1H_Melee_Attack_Stab'},
  attachments: [{kind: 'standard', color: '#994b36'}],
  courage: .75,
  permissions: {dodge: false},
  tuning: {recovery: .88, regular: {windup: .72, damage: 19}}
};
```

- Use `CLASS`, `PERMISSIONS` and `RELATIONS` in `src/combatants.js` for capability and side rules. Equal allegiances are allied by default. Other sides are hostile unless a relationship overrides them. Set `allegiance` to `'player'` for Almar’s side. Faction does not select behaviour.
- Use `ENEMY_TYPES` for bodies and movement profiles, and `WEAPONS` for reach, timing and hit geometry. The unit’s `tuning` overrides its weapon values. Set `combat.friendlyFire` for an active encounter or `INSTINCT.friendlyFire` for the reset default.
- Register the aligned Zentian rig with the character loader and `CHARACTER_ROLES` in `src/character-state.js`. Point the unit’s `visual` to that entry. Set `clips.attack` to its attack clip. For a separate weapon, replace the appropriate `EQUIPMENT` drawing hook in `src/infantry-visuals.js` with the rig’s socket or weapon mesh. The stand-ins use the live right hand. Authored Almar clips are unchanged.
- `INSTINCT` controls perception cadence, search radius, grid size, probe steps, event lifetime, fear thresholds and stagger resistance. `SPACE` controls spacing and lane prediction. The default 0.12 s decision interval is offset per soldier. Each actor can override `thinkInterval` and `sight`. Movement, contacts and attack clocks continue between decisions.
- Individuals remember nearby visible casualties, Discharges and Collapse. Courage, isolation, nearby officers and visible openings affect local fear. Fear changes decisions only. Optional `order.target`, `order.intent` and `order.point` supply local intent. Formation, command, morale and routing belong to Cohesion.

Run `node --test tests/instinct.test.js` for the Instinct checks and `npm test` for the full suite.
