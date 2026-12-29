import {BODY_HEIGHT} from './anatomy.js';
import {EQUIPMENT} from './infantry-visuals.js';
// Presentation only. Combat positions, actions, windups and collisions remain
// authoritative; imported clips are sampled by simulation progress, never root motion.
import {martialPose,stayPose,makeWayPose,witnessPose} from './martial-motion.js';
import {enemyType,loadout} from './enemy-types.js';
import {enemyAttack} from './instinct-math.js';
import {selectGait,dodgeClip,strikeEase} from './character-motion.js';
import {physicalState} from './body-physics.js';
const clamp=n=>Math.max(0,Math.min(1,n));
const officer={fallback:'Barbarian',height:BODY_HEIGHT.vanguard,helmet:true,cape:true,tint:[.87,.85,.77]};
export const CHARACTER_ROLES={
 almar:{model:'Almar',fallback:'Knight',height:1.74,helmet:false,cape:true,tint:[1,1,1]},
 swordsman:{model:'Zentian_Swordsman',weapon:'sword',fallback:'Knight',height:1.77,helmet:true,cape:false,tint:[.90,.73,.68]},
 pikeman:{model:'Zentian_Pikeman',weapon:'pike',fallback:'Knight',height:1.77,helmet:true,cape:false,tint:[.90,.73,.68]},
 gunner:{model:'Zentian_Gunner',weapon:'gun',fallback:'Knight',height:1.77,helmet:true,cape:false,tint:[.90,.73,.68]},
 vanguard:{...officer,model:'Zentian_Vanguard',weapon:'heavy'},
 halberdier:{...officer,model:'Zentian_Halberdier',weapon:'halberd'},
 fusilier:{...officer,model:'Zentian_Fusilier',weapon:'sabrePistol'},
 skirmisher:{model:'Rogue_Hooded',height:1.65,helmet:true,cape:true,tint:[.80,.91,.82]},
 practitioner:{model:'Knight',height:1.82,helmet:false,cape:true,tint:[.68,.87,1.0]}
};
export function actionClip(id,stage=1,heavy=false,special=false){
 if(id==='focus')return 'Spellcast_Long';
 if(id==='dodge'||id==='reflex')return 'Dodge_Forward';
 if(id==='beat')return 'Block_Attack';
 if(id==='edge')return '1H_Melee_Attack_Stab';
 if(id==='arc')return '1H_Melee_Attack_Slice_Horizontal';
 if(heavy)return special?'2H_Melee_Attack_Slice':'2H_Melee_Attack_Chop';
 return stage===2?'1H_Melee_Attack_Slice_Diagonal':stage===3||special?'1H_Melee_Attack_Slice_Horizontal':'1H_Melee_Attack_Chop';
}
// Keep contact at the simulation's impact boundary even if source clips have
// different lengths. A provisional common contact point is tuned per clip.
const CONTACT={
 '1H_Melee_Attack_Chop':.48,'1H_Melee_Attack_Slice_Diagonal':.50,
 '1H_Melee_Attack_Slice_Horizontal':.52,'1H_Melee_Attack_Stab':.48,
 '2H_Melee_Attack_Chop':.50,'2H_Melee_Attack_Slice':.52,'Block_Attack':.45
};
export function strikeProgress(clip,t,windup,duration){
 const c=CONTACT[clip]??.5;
 return t<=windup?c*strikeEase(t/Math.max(.001,windup)):c+(1-c)*strikeEase((t-windup)/Math.max(.001,duration-windup),true);
}
function locomotion(actor,phase,speed,time,collapsed){
 const distance=(phase||0)/8,lean=collapsed?.13:0;
 if(speed<.08)return {clip:'Idle',loop:true,idle:true,progress:(time/1.0666667)%1,distance,lean,collapsed};
 const forward=(actor.vx*Math.sin(actor.yaw)+actor.vz*Math.cos(actor.yaw))/Math.max(.001,speed);
 const lateral=(actor.vx*Math.cos(actor.yaw)-actor.vz*Math.sin(actor.yaw))/Math.max(.001,speed);
 return {clip:selectGait(speed,forward,lateral),loop:true,distance,speed,forward,lateral,lean:lean+(speed>2.3?.035:0),collapsed};
}
export function playerCharacterState(actor,pose,condition,time){
 const physical=physicalState(actor);if(physical)return physical;
 if(condition.dead)return {clip:'Death_A',key:'death',oneShot:true};
 if(condition.witness)return {clip:'Idle',loop:true,idle:false,progress:0,key:condition.witness,visualYaw:actor.yaw,lean:0,rootLift:condition.witnessLift||0,martial:witnessPose(pose),martialFallback:{clip:'Idle',loop:true,idle:false,progress:0,key:condition.witness,visualYaw:actor.yaw,rootLift:condition.witnessLift||0}};
 if(condition.stagger>0)return {clip:'Hit_A',key:'stagger',oneShot:true,staggerRemaining:condition.stagger};
 if(pose){
  const dodge=pose.id==='dodge'||pose.id==='reflex',focus=pose.id==='focus';
  const visualYaw=pose.visualYaw??actor.yaw;
  const clip=pose.id==='attack'?(pose.riposte||pose.combo===1?'1H_Melee_Attack_Stab':pose.combo===2?'1H_Melee_Attack_Slice_Horizontal':'Spellcast_Long'):dodge?dodgeClip(visualYaw,pose.dir):actionClip(pose.id,pose.combo);
  const progress=focus||dodge?clamp(pose.progress):strikeProgress(clip,pose.t,pose.windup,pose.duration);
  if(pose.id==='makeWay')return {clip:'Idle',loop:true,idle:false,progress:0,key:pose.key||'makeWay',distance:(actor.phase||0)/8,visualYaw:actor.yaw,lean:0,martial:makeWayPose(pose.t,pose.windup,pose.duration,pose.key?.spec?.sweep),martialFallback:{clip:'Spellcast_Long',progress,key:pose.key||'makeWay'}};
  if(pose.id==='stay')return {clip:'Idle',loop:true,idle:false,progress:0,key:pose.key||'stay',distance:(actor.phase||0)/8,visualYaw:actor.yaw,lean:0,martial:stayPose(pose.t,pose.windup,pose.duration),martialFallback:{clip:'Spellcast_Long',progress,key:pose.key||'stay'}};
  if(pose.id==='attack')return {clip:'Idle',loop:true,idle:false,progress:0,key:pose.key||'commitment',distance:(actor.phase||0)/8,visualYaw:actor.yaw,lean:0,martial:martialPose(pose.combo,pose.t,pose.windup,pose.duration,pose.key?.spec?.impactTime,pose.key),martialFallback:{clip,progress,key:pose.key||clip,windup:pose.windup,t:pose.t}};
  return {clip,progress,key:pose.key||clip,visualYaw:dodge?visualYaw:undefined,windup:focus||dodge?undefined:pose.windup,t:pose.t,lean:condition.level===5?.12:0};
 }
 return {...locomotion(actor,actor.phase,Math.hypot(actor.vx,actor.vz),time,condition.level===5),rootLift:condition.witnessLift||0};
}
export function enemyCharacterState(e,time){
 const physical=physicalState(e);if(physical)return physical;
 if(e.hp<=0)return {clip:'Death_A',key:'death',oneShot:true};
 if(e.pin)return {clip:'Idle',loop:true,idle:false,progress:0,key:e.pin,pinned:e.pin,visualYaw:e.yaw};
 if(e.stagger>0)return {clip:'Hit_A',key:'stagger',oneShot:true,staggerRemaining:e.stagger};
 if(e.attackLock>0)return {clip:'Idle',loop:true,idle:true};
 if(e.mode==='parry'||e.mode==='counter')return {clip:'Block_Attack',key:'parry',progress:e.mode==='counter'?.64:.40};
 if(e.mode==='focus')return {clip:'Spellcast_Long',progress:clamp(1-e.timer/Math.max(.001,e.focusDuration)),lean:e.v?.collapsed?.12:0};
 if(e.mode==='dodge'){const yaw=e.dodgeVisualYaw??e.yaw;return {clip:dodgeClip(yaw,e.attackDir),progress:clamp(1-e.timer/.25),visualYaw:yaw};}
 if(e.mode==='reload'&&Math.hypot(e.vx,e.vz)<.08){
  return {clip:'Block_Attack',key:'reload'+e.attackCount,progress:.1+.26*Math.sin(Math.PI*e.reload/loadout(e).reload)};
 }
 if(e.mode==='windup'||e.mode==='execution'||e.mode==='recovery'){
  const a=enemyAttack(e),clip=e.clips?.attack||EQUIPMENT[e.weaponVisual]?.clip||actionClip(a.id||'attack',a.stage||1,e.type==='vanguard',e.special);
  const recovery=a.recovery||enemyType(e).recovery,execution=a.execution||0;
  const t=e.mode==='windup'?a.windup-e.timer:a.windup+execution+(e.mode==='recovery'?recovery:0)-e.timer;
  return {clip,progress:strikeProgress(clip,t,a.windup,a.windup+execution+recovery),key:'strike:'+e.attackCount,windup:a.windup,t,lean:e.v?.collapsed?.12:0};
 }
 return locomotion(e,e.walkPhase,Math.hypot(e.vx,e.vz),time,!!e.v?.collapsed);
}
