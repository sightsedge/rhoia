# Spatial Awareness — 0.0.10c

Almar has a 3.15m character-specific BA radius (baRadius). Acquisition, retention, auto-facing and drag highlighting use it. LOS, living targets and standing target validity still apply. The actual sword hit geometry and short engagement footwork are unchanged. A lost target cannot redirect an existing committed attack. An unlocked tap either acquires a valid opponent or attacks along the character's facing.

Normal camera has fixed 1.0 zoom and follows only the PC, independently of target selection, BA gestures and nearby enemies. Manual pan and the Reflex/Discharge cinematics remain.

The director assigns role-dependent tactical destinations with reserved personal space, obstacle/LOS checks, motion prediction and attack-lane penalties, refreshed at 0.24s or on meaningful player movement or attack-slot change. Steering anticipates allies and evaluates alternate directions while retaining momentum and hard collision. Attack opportunities pass from recovering/retreating actors to eligible allies; one attacker normally, two on Collapse. Committed windups retain their authored trajectories. Forced physics may temporarily compress spacing; actors can move out of an already crowded state. All spacing and timing values remain provisional pending mobile playtesting.
