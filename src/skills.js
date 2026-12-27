// Provisional values. Skill behavior and tuning are intentionally separate from UI.
const rad=d=>d*Math.PI/180;
const swordBase={label:'Attack',range:1.85,strain:0,cd:0,color:'#f4e5c3'};
export const ATTACKS=[
 {...swordBase,stage:1,shape:'corridor',radius:.45,windup:.60,impactTime:.12,recovery:.28,duration:1.00,damage:18,strainDamage:6,hitstop:.045},
 {...swordBase,stage:2,shape:'corridor',radius:.45,windup:.62,impactTime:.13,recovery:.30,duration:1.05,damage:22,strainDamage:8,hitstop:.065},
 {...swordBase,stage:3,shape:'cone',angle:rad(120),windup:.76,impactTime:.17,recovery:.42,duration:1.35,damage:28,strainDamage:12,hitstop:.09}
];
export const SKILLS={
 attack:ATTACKS[0],
 stay:{label:'Stay',targeting:'auto-lock',shape:'line',width:.20,range:6,strain:6.25,cd:4,windup:.50,duration:.92,damage:24,strainDamage:24,stagger:.18,pin:2,color:'#efc77c'},
 // Inside Beat remains an NPC technique; not part of Almar's kit.
 beat:{label:'Inside Beat',shape:'cone',range:2.05,angle:rad(85),strain:0,cd:4,windup:.16,duration:.48,damage:8,strainDamage:10,stagger:1.1,color:'#b7d9dc'},
 makeWay:{label:'Make Way',targeting:'self',shape:'circle',range:3,strain:13.75,cd:7,windup:.5,sweep:.6,turns:2,duration:1.4,damage:15,strainDamage:15,stagger:.30,knockback:2,color:'#efc77c'},
 edge:{label:'Solid Edge',targeting:'free-aim',shape:'line',range:4.1,width:1.12,lunge:1.1,strain:10,cd:5,windup:.40,duration:.85,damage:24,strainDamage:24,stagger:.28,color:'#efbd6d'},
 witness:{label:'Witness',targeting:'self',shape:'self',range:0,strain:0,cd:30,windup:1,duration:1,damage:0,color:'#f4d18c'},
 dominance:{label:'Dominance',targeting:'self',shape:'circle',range:3,strain:0,cd:0,windup:0,sweep:1.15,duration:1.5,damage:14,strainDamage:14,stagger:.20,color:'#f4d18c'},
 arc:{label:'Fracture Arc',targeting:'free-aim',shape:'cone',range:4.2,angle:rad(150),strain:20,cd:8,windup:.65,duration:1.20,damage:30,strainDamage:36,stagger:.4,color:'#ffc77b'},
 dodge:{label:'Dodge',targeting:'free-aim',shape:'line',range:2.5,width:.7,strain:0,cd:2.5,windup:0,duration:.25,damage:0,color:'#b2d4d1'},
 focus:{label:'Refocus',targeting:'self',shape:'self',range:0,strain:0,cd:0,windup:1,duration:1,damage:0,color:'#a8dbb9'}
};
export const AIMABLE=['stay','dodge'];
export const PLAYER_SKILLS=Object.fromEntries(Object.entries(SKILLS).filter(([id])=>!['beat','edge','arc','dominance'].includes(id)));
export const targetingType=id=>id==='attack'?'press':SKILLS[id]?.targeting||'free-aim';

// Self-cast still uses release-to-commit; hold-to-channel Refocus is separate.
export const releaseCast=id=>AIMABLE.includes(id)||(SKILLS[id]?.targeting==='self'&&id!=='focus');
