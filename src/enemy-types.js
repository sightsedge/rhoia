import {laboratory} from './logistics-lab.js';
import {ASYMMETRY} from './asymmetry.js';
import {drill} from './cohesion.js';
import {CLASS,endowedClass} from './combatants.js';
const rad=d=>d*Math.PI/180;
export const ENEMY_TYPES={
 swordsman:{classification:CLASS.infantry,weapon:'sword',label:'Swordsman',hp:14,radius:.31,head:1.48,locomotion:{maxSpeed:3.4,accel:6.8,brake:12,turn:1},retreat:2.2,faceRate:7,recovery:.82,cooldown:1.75,stagger:1,knockback:1,regular:{windup:.60,range:1.65,angle:Math.PI*.66,damage:18,reach:1.35},special:{windup:.70,range:2.4,angle:rad(120),damage:18,tracking:.36,turnRate:Math.PI,lunge:.6,reach:1.9}},
 vanguard:{classification:CLASS.officer,faction:'Zentian',weapon:'heavy',label:'Vanguard',spacing:.20,hp:108,radius:.43,head:1.95,locomotion:{maxSpeed:2.4,accel:4.2,brake:9,turn:.60},retreat:1.45,faceRate:3.6,recovery:1.40,cooldown:2.1,stagger:.55,knockback:.55,regular:{windup:1.02,range:2.05,angle:rad(140),damage:24,reach:1.65},special:{windup:1.22,range:2.55,angle:rad(260),damage:30,tracking:.42,turnRate:rad(75),lunge:.15,reach:2.0}},
 skirmisher:{classification:CLASS.infantry,weapon:'skirmish',label:'Skirmisher',hp:14,radius:.27,head:1.40,locomotion:{maxSpeed:4.2,accel:9,brake:14,turn:1.28},retreat:3.2,faceRate:9,recovery:.50,cooldown:1.25,stagger:1.25,knockback:1.15,regular:{windup:.42,range:1.5,angle:rad(65),damage:12,reach:1.12},special:{windup:.54,range:2.0,angle:rad(75),damage:16,tracking:.23,turnRate:rad(220),lunge:.8,reach:1.6}},
 practitioner:{classification:CLASS.endowed,weapon:'sword',label:'Practitioner',hp:100,radius:.33,head:1.75,locomotion:{maxSpeed:3.6,accel:6.8,brake:12,turn:1},retreat:2.5,faceRate:7,recovery:.82,cooldown:1.55,stagger:1,knockback:1,regular:{windup:.60,range:1.85,angle:rad(100),damage:18,reach:1.5},special:{windup:.76,range:2.5,angle:rad(120),damage:24,strain:12,tracking:.32,turnRate:Math.PI,lunge:.5,reach:2.0},arc:{windup:.94,range:3.2,angle:rad(150),damage:32,strain:28,tracking:.34,turnRate:rad(120),lunge:.35,reach:2.6}}
};
// Distances are metres and all durations are simulation seconds.
const foot=ENEMY_TYPES.swordsman;
ENEMY_TYPES.pikeman={...foot,label:'Pikeman',weapon:'pike',hp:15,
 locomotion:{...foot.locomotion,maxSpeed:3.1},
 regular:{windup:.69,reach:3,range:3.28,shape:'line',width:.34,damage:17,stagger:.23},recovery:.94};
ENEMY_TYPES.gunner={...foot,label:'Gunner',weapon:'gun',hp:12,
 locomotion:{...foot.locomotion,maxSpeed:3.05},
 regular:{windup:.85,reach:9.2,range:10,shape:'line',width:.12,damage:22,stagger:.24},recovery:.33};
// The three command kits share a frame. Reach follows the point or
// cutting edge at contact, without counting the crest as a hit target.
const officer=ENEMY_TYPES.vanguard;
ENEMY_TYPES.halberdier={...officer,hp:86,label:'Halberdier',weapon:'halberd',
 regular:{windup:1.02,reach:1.90,range:2.08,angle:rad(70),damage:25},
 special:{windup:1.22,reach:2.4,range:2.76,angle:rad(195),damage:28,tracking:.42,turnRate:rad(75)},
 point:{windup:1.02,reach:2.08,range:2.22,shape:'line',width:.44,damage:22}};
ENEMY_TYPES.fusilier={...officer,hp:68,label:'Fusilier',weapon:'sabrePistol',
 regular:{windup:1.02,reach:1.55,range:1.78,angle:rad(105),damage:21},
 special:{windup:1.22,reach:1.66,range:1.86,angle:rad(185),damage:25,tracking:.42,turnRate:rad(105)},
 sidearm:{windup:1.02,min:2.75,reach:6.5,range:7,shape:'line',width:.12,damage:20,tracking:.61,shot:true,consumesRound:true}};
foot.point={windup:.70,shape:'line',width:.36,reach:1.6,range:1.9,damage:18};
officer.point={windup:1.02,shape:'line',width:.45,reach:1.9,range:2.2,damage:24};
const weapon=(profile,options)=>({
 min:0,preferred:profile.regular.reach-.12,execution:.12,tracking:.55,
 recovery:profile.recovery,cooldown:profile.cooldown,regular:profile.regular,...options
});
export const WEAPONS={
 sword:weapon(foot,{special:foot.special,point:foot.point}),
 heavy:weapon(officer,{special:officer.special,point:officer.point}),
 halberd:weapon(ENEMY_TYPES.halberdier,{special:ENEMY_TYPES.halberdier.special,point:ENEMY_TYPES.halberdier.point}),
 sabrePistol:weapon(ENEMY_TYPES.fusilier,{special:ENEMY_TYPES.fusilier.special,sidearm:ENEMY_TYPES.fusilier.sidearm,rounds:1}),
 skirmish:weapon(ENEMY_TYPES.skirmisher,{special:ENEMY_TYPES.skirmisher.special}),
 pike:weapon(ENEMY_TYPES.pikeman,{min:1.45,preferred:2.56,execution:.16}),
 gun:weapon(ENEMY_TYPES.gunner,{min:3.25,preferred:7,ready:.42,execution:.09,reload:3.6})
};
export function enemyType(e){return ENEMY_TYPES[e?.type]||foot;}
export function loadout(e){return e.loadout||WEAPONS[e.weapon||enemyType(e).weapon];}
const armed={sword:'swordsman',pike:'pikeman',gun:'gunner',
 heavy:'vanguard',halberd:'halberdier',sabrePistol:'fusilier'};
export function unitConfig(type,overrides={}){
 const spec=enemyType({type}),classification=overrides.classification??spec.classification;
 const weapon=overrides.weapon??spec.weapon,defaults=WEAPONS[weapon],tune=overrides.tuning;
 const kit=tune?{...defaults,...tune}:defaults;
 if(tune)for(const key of ['regular','special','point','sidearm']){
  if(tune[key])kit[key]={...defaults[key],...tune[key]};
 }
 // The field kits carry their weapons. An explicit visual override
 // still selects another body, independently of loadout and permissions.
 const fieldKit=armed[spec.weapon]===type;
 const visual=fieldKit?armed[overrides.weaponVisual??weapon]:spec.visual;
 return {type,faction:spec.faction??'unassigned',allegiance:'opposition',attachments:[],permissions:{},
  visual:visual||type,weaponVisual:weapon,classification,weapon,courage:.5,
  ...overrides,loadout:kit,arnaga:endowedClass(classification)};
}
// Both planning and commitment resolve the same weapon at the current distance.
// Do not consume a round until the shot actually leaves the barrel.
export function weaponAction(e,distance=0){
 const kit=loadout(e),step=e.attackCount%3;
 if(kit.sidearm&&e.rounds>0&&distance>=kit.sidearm.min)return kit.sidearm;
 if(step===1&&kit.special)return kit.special;
 if(step===2&&kit.point)return kit.point;
 return kit.regular;
}
export function conventionalAttack(e,distance){
 const kit=loadout(e),a=weaponAction(e,distance),power=a===kit.special;
 return {...a,id:'attack',shape:a.shape||'cone',execution:kit.execution,recovery:kit.recovery,
  tracking:a.tracking??a.windup*kit.tracking,turnRate:a.turnRate??Math.PI,
  shot:!!a.shot||!!kit.reload,reflex:false,power,stagger:a.stagger??(e.classification===CLASS.officer ? .23 : 0)};
}
export const ENCOUNTERS={
 baseline:{label:'Original Arena',description:'3 Swordsmen',types:['swordsman','swordsman','swordsman']},
 duel:{label:'The Duel',description:'1 Swordsman',types:['swordsman']},
 wall:{label:'Against the Wall',description:'1 Vanguard',types:['vanguard'],positions:[[.36,4]]},
 opportunist:{label:'The Opportunist',description:'1 Skirmisher',types:['skirmisher']},
 crossed:{label:'Crossed Blades',description:'2 Swordsmen · 1 Skirmisher',types:['swordsman','swordsman','skirmisher']},
 hunt:{label:'The Hunting Party',description:'1 Vanguard · 1 Swordsman · 1 Skirmisher',types:['vanguard','swordsman','skirmisher']},
 practitioner:{label:'Duel of Composure',description:'1 Arnaga Practitioner',types:['practitioner']},
 proving:{label:'The Proving Grounds',description:'4 archetypes · reactive props',types:['swordsman','vanguard','skirmisher','practitioner']},
 pike:{label:'Pike Drill',description:'1 Pikeman',types:['pikeman'],positions:[[0,5]]},
 gun:{label:'Firing Drill',description:'1 Gunner',types:['gunner'],positions:[[0,7]]},
 infantry:{label:'Infantry Drill',description:'2 Swordsmen · Pikeman · Gunner · 1 standard',
  units:{0:{attachments:[{kind:'standard'}]}},
  types:['swordsman','swordsman','pikeman','gunner'],positions:[[-2,4.8],[2,4.8],[0,5.7],[3.4,7]]},
 instinct:{label:'Instinct · Test',description:'Three infantry · Vanguard · Practitioner · 1 ally',
  types:['swordsman','pikeman','gunner','vanguard','practitioner','swordsman'],
  positions:[[-2.6,4.4],[.6,4.8],[2.6,7],[5.6,3.8],[-5.6,5],[2,-1]],
  units:{5:{allegiance:'player',tint:[.43,.96,.85]}}},
 halberd:{label:'Halberd Drill',description:'1 Halberdier',types:['halberdier'],positions:[[-2.5,4.1]]},
 fusilier:{label:'Fusilier Drill',description:'1 Fusilier',types:['fusilier'],positions:[[-5.4,2.45]]},
 officers:{label:'Officer Drill',description:'Halberdier · Vanguard · Fusilier',
  types:['halberdier','vanguard','fusilier'],positions:[[.8,3.6],[-2.45,3.15],[-5.1,1.3]]},
 cohesion:drill(),
 ...ASYMMETRY,
 logistics:laboratory()
};
