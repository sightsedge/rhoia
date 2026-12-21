# Composure — 0.0.10d

Almar's roundCapacity is 100 (four rounds, 400 total). Default NPC capacity is 25 per round. Technique costs are scaled for the paying actor: Edge 40, Arc 80, Reflex 32 for Almar; NPC practitioners retain 10/20. Damage packets remain absolute. Passive recovery is 20/s after two quiet seconds, bounded by the current round floor. Holding Refocus drains 100/s across thresholds; Collapse requires two uninterrupted seconds to return to 300. Release, damage, forced interruption, blur, pause or orientation change cancels; no automatic restart until a new press.

A living enemy or intact finite-durability prop may be selected within the character's BA radius. Automatic selection prefers enemies, retained explicit selections remain stable, directional drags evaluate alignment and distance. Empty taps use current joystick input at attack commitment, including buffered attacks. Hit geometry is unchanged. BA drag shows the BA radius and a faint selection line, without a sword cone or camera changes.

Normal HP/Strain damage interrupts the recipient; Vanguard resilience shortens stagger rather than granting immunity. Mutual sword clashes and invulnerability remain damage-free. Deferred Discharge remains attached to paid actions until completion or interruption.

Group AI uses 1.50m personal-space padding (extra .20m for Vanguard pairs) and separate standby distances. Active attackers retain existing reach and timing. Spacing values are provisional, and forced movement can temporarily compress formations. Floating numbers are floored only for display.
