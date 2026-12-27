const rad=d=>d*Math.PI/180;
export const ENEMY_TYPES={
 swordsman:{rank:'infantry',label:'Swordsman',hp:95,radius:.31,head:1.48,locomotion:{maxSpeed:3.4,accel:6.8,brake:12,turn:1},distance:[1.48,1.52,1.65,1.78,1.42],approach:1.65,orbit:1.1,retreat:2.2,faceRate:7,recovery:.82,cooldown:1.75,collapseCD:1.1,retreatTime:1.35,stagger:1,knockback:1,regular:{windup:.60,range:1.65,angle:Math.PI*.66,damage:18,reach:1.35},special:{windup:.70,range:2.4,angle:rad(120),damage:18,tracking:.36,turnRate:Math.PI,lunge:.6,reach:1.9}},
 vanguard:{rank:'elite',label:'Vanguard',hp:160,radius:.43,head:1.95,locomotion:{maxSpeed:2.4,accel:4.2,brake:9,turn:.60},distance:[1.8,1.8,1.75,1.7,1.6],approach:1.45,orbit:.65,retreat:1.45,faceRate:3.6,recovery:1.40,cooldown:2.1,collapseCD:1.5,retreatTime:.7,stagger:.55,knockback:.55,regular:{windup:1.02,range:2.05,angle:rad(140),damage:24,reach:1.65},special:{windup:1.22,range:2.55,angle:rad(260),damage:30,tracking:.42,turnRate:rad(75),lunge:.15,reach:2.0}},
 skirmisher:{rank:'infantry',label:'Skirmisher',hp:65,radius:.27,head:1.40,locomotion:{maxSpeed:4.2,accel:9,brake:14,turn:1.28},distance:[2.6,3.3,4.15,4.7,1.65],approach:2.35,orbit:2.0,retreat:3.2,faceRate:9,recovery:.50,cooldown:1.25,collapseCD:.8,retreatTime:.90,stagger:1.25,knockback:1.15,regular:{windup:.42,range:1.5,angle:rad(65),damage:12,reach:1.12},special:{windup:.54,range:2.0,angle:rad(75),damage:16,tracking:.23,turnRate:rad(220),lunge:.8,reach:1.6}},
 practitioner:{rank:'elite',label:'Practitioner',hp:100,radius:.33,head:1.75,locomotion:{maxSpeed:3.6,accel:6.8,brake:12,turn:1},distance:[1.65,1.75,1.9,2.0,1.6],approach:1.8,orbit:1.25,retreat:2.5,faceRate:7,recovery:.82,cooldown:1.55,collapseCD:1.1,retreatTime:1.15,stagger:1,knockback:1,regular:{windup:.60,range:1.85,angle:rad(100),damage:18,reach:1.5},special:{windup:.76,range:2.5,angle:rad(120),damage:24,strain:12,tracking:.32,turnRate:Math.PI,lunge:.5,reach:2.0},arc:{windup:.94,range:3.2,angle:rad(150),damage:32,strain:28,tracking:.34,turnRate:rad(120),lunge:.35,reach:2.6}}
};
export function enemyType(e){return ENEMY_TYPES[e?.type]||ENEMY_TYPES.swordsman;}
export function nextEnemySpecial(e,serial){return enemyType(e)===ENEMY_TYPES.swordsman?(serial+1)%3===2:((e.attackCount||0)+1)%3===2;}
// Damage always interrupts; the archetype stagger multiplier supplies resilience.
export function resistsInterrupt(){return false;}
export const ENCOUNTERS={
 baseline:{label:'Original Arena',description:'3 Swordsmen',types:['swordsman','swordsman','swordsman']},
 duel:{label:'The Duel',description:'1 Swordsman',types:['swordsman']},
 wall:{label:'Against the Wall',description:'1 Vanguard',types:['vanguard']},
 opportunist:{label:'The Opportunist',description:'1 Skirmisher',types:['skirmisher']},
 crossed:{label:'Crossed Blades',description:'2 Swordsmen · 1 Skirmisher',types:['swordsman','swordsman','skirmisher']},
 hunt:{label:'The Hunting Party',description:'1 Vanguard · 1 Swordsman · 1 Skirmisher',types:['vanguard','swordsman','skirmisher']},
 practitioner:{label:'Duel of Composure',description:'1 Arnaga Practitioner',types:['practitioner']},
 proving:{label:'The Proving Grounds',description:'4 archetypes · reactive props',types:['swordsman','vanguard','skirmisher','practitioner']}
};
