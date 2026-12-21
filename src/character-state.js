// Presentation only. Combat positions, actions, windups and collisions remain
// authoritative; imported clips are sampled by simulation progress, never root motion.
import {enemyType} from './enemy-types.js';
import {enemyAttack} from './instinct-math.js';
const clamp=n=>Math.max(0,Math.min(1,n));
export const CHARACTER_ROLES={
 almar:{model:'Almar',fallback:'Knight',height:1.74,helmet:false,cape:true,tint:[1,1,1]},
 swordsman:{model:'Knight',height:1.80,helmet:true,cape:false,tint:[.90,.73,.68]},
 vanguard:{model:'Barbarian',height:2.00,helmet:true,cape:true,tint:[.87,.85,.77]},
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
 return t<=windup?c*clamp(t/Math.max(.001,windup)):c+(1-c)*clamp((t-windup)/Math.max(.001,duration-windup));
}
function locomotion(actor,phase,speed,time,collapsed){
 if(speed<.08)return {clip:'Idle',loop:true,idle:true,progress:(time/1.0666667)%1,lean:collapsed?.13:0,collapsed};
 const forward=(actor.vx*Math.sin(actor.yaw)+actor.vz*Math.cos(actor.yaw))/Math.max(.001,speed);
 const lateral=(actor.vx*Math.cos(actor.yaw)-actor.vz*Math.sin(actor.yaw))/Math.max(.001,speed);
 const clip=forward<-.45?'Walking_Backwards':Math.abs(lateral)>.65?(lateral>0?'Running_Strafe_Right':'Running_Strafe_Left'):speed>2.1?'Running_A':'Walking_A';
 // Gameplay stride phase advances eight radians per metre. Sample one cycle per
 // physical stride rather than one cycle per arbitrary phase revolution.
 const stride=clip==='Running_A'?1.65:clip.startsWith('Running_Strafe')?1.35:clip==='Walking_Backwards'?.90:1.10;
 return {clip,loop:true,progress:((phase/(8*stride))%1+1)%1,lean:collapsed?.13:0,collapsed};
}
export function playerCharacterState(actor,pose,condition,time){
 if(condition.dead)return {clip:'Death_A',key:'death',oneShot:true};
 if(condition.stagger>0)return {clip:'Hit_A',key:'stagger',oneShot:true};
 if(pose){
  const clip=actionClip(pose.id,pose.combo),progress=pose.id==='focus'||pose.id==='dodge'?clamp(pose.progress):strikeProgress(clip,pose.t,pose.windup,pose.duration);
  return {clip,progress,lean:condition.level===5?.12:0};
 }
 return locomotion(actor,actor.phase,Math.hypot(actor.vx,actor.vz),time,condition.level===5);
}
export function enemyCharacterState(e,time){
 if(e.hp<=0)return {clip:'Death_A',key:'death',oneShot:true};
 if(e.stagger>0)return {clip:'Hit_A',key:'stagger',oneShot:true};
 if(e.mode==='focus')return {clip:'Spellcast_Long',progress:clamp(1-e.timer/Math.max(.001,e.focusDuration)),lean:e.v?.collapsed?.12:0};
 if(e.mode==='dodge')return {clip:'Dodge_Forward',progress:clamp(1-e.timer/.25)};
 if(e.mode==='windup'||e.mode==='recovery'){
  const a=enemyAttack(e),clip=actionClip(a.id||'attack',a.stage||1,e.type==='vanguard',e.special),recovery=a.recovery||enemyType(e).recovery;
  const t=e.mode==='windup'?a.windup-e.timer:a.windup+recovery-e.timer;
  return {clip,progress:strikeProgress(clip,t,a.windup,a.windup+recovery),lean:e.v?.collapsed?.12:0};
 }
 return locomotion(e,e.walkPhase,Math.hypot(e.vx,e.vz),time,!!e.v?.collapsed);
}
