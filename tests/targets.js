// Capture the full damage of each contact, including follow-up hits.
// Production infantry are deliberately too fragile for these measurements.
export function durableTargets(combat){
 for(const e of combat.enemies)if(e.type==='swordsman')e.hp=e.maxHP=95;
}
