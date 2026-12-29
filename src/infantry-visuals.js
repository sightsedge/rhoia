// Fallback equipment for legacy rendering and rigs without baked weapons.
import {M} from './geometry.js';
import {obj} from './world.js';
import {hostileToPlayer} from './combatants.js';
import {loadout} from './enemy-types.js';
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{const u=clamp(x);return u*u*(3-2*u);};
export const EQUIPMENT={
 heavy:{replaceWeapon:true,clip:'2H_Melee_Attack_Chop',draw(r,root){
  r.draw(obj('cube',0,0,.13,.32,.045,.06,'#d8b56f'),root);
  r.draw(obj('taper',0,0,.65,.078,1.04,.038,'#dce1df',0,Math.PI/2),root);
 }},
 halberd:{replaceWeapon:true,clip:'2H_Melee_Attack_Slice',draw(r,root){
  r.draw(obj('cyl',0,0,.33,.056,2.06,.056,'#916139',0,Math.PI/2),root);
  r.draw(obj('taper',.12,0,1.23,.27,.30,.065,'#aebbc2',0,Math.PI/2),root);
  r.draw(obj('cone',0,0,1.49,.105,.36,.08,'#e2e7dc',0,Math.PI/2),root);
 }},
 sabrePistol:{replaceWeapon:true,clip:'1H_Melee_Attack_Slice_Diagonal',draw(r,root,e){
  r.draw(obj('cube',0,0,.1,.22,.052,.055,'#d8b56f'),root);
  r.draw(obj('cube',0,0,.45,.068,.044,.74,'#dce1df'),root);
  r.draw(obj('cone',.025,0,.89,.088,.23,.047,'#dce1df',.24,Math.PI/2),root);
  const firing=e.committedAttack?.shot;
  const [x,y,z]=e.rigPose?.points.handL||[e.x-Math.cos(e.yaw)*.32,.96,e.z+Math.sin(e.yaw)*.32];
  const left=M.trs(x,y,z,1,1,1,e.yaw,firing?0:.8);
  r.draw(obj('cube',0,0,0,.065,.18,.074,'#83563a'),left);
  r.draw(obj('cyl',0,.08,.14,.071,.38,.071,'#d2aa67',0,Math.PI/2),left);
 }},
 pike:{replaceWeapon:true,clip:'1H_Melee_Attack_Stab',draw(r,root){
  const part=(...args)=>r.draw(obj(...args),root);
  part('cyl',0,0,.75,.061,2.93,.061,'#976439',0,Math.PI/2);
  part('cyl',0,0,2.13,.085,.24,.085,'#dac490',0,Math.PI/2);
  part('cone',0,0,2.43,.155,.46,.09,'#e2e7dc',0,Math.PI/2);
  part('cyl',0,0,-.68,.082,.16,.082,'#625442',0,Math.PI/2);
 }},
 gun:{replaceWeapon:true,clip:'Block_Attack',draw(r,root){
  const part=(...args)=>r.draw(obj(...args),root);
  part('cube',0,-.04,-.19,.125,.17,.55,'#76452c',0,-.14);
  part('cube',0,.01,.36,.106,.1,.75,'#a46739');
  part('cyl',0,.088,.55,.087,1.16,.087,'#475052',0,Math.PI/2);
  for(const z of [.08,.58,1.08])part('cyl',0,.088,z,.11,.067,.11,'#d8b56f',0,Math.PI/2);
 }}
};
export function drawEquipment(r,e,integrated=false){
 if(e.hp<=0||e.physics?.points)return;
 if(!hostileToPlayer(e))r.draw(obj('disc',e.x,.066,e.z,.98,.016,.83,'#448e92',e.yaw));
 if(integrated)return;
 const kit=EQUIPMENT[e.weaponVisual],yaw=e.yaw;
 if(kit){
  const attack=e.committedAttack??loadout(e).regular,gun=e.weaponVisual==='gun';
  const aim=e.mode==='windup'?smooth((1-e.timer/attack.windup)*1.45):
   e.mode==='execution'?1:e.mode==='recovery'?smooth(e.timer/(attack.recovery??loadout(e).recovery)):0;
  const reload=e.mode==='reload'?Math.sin(Math.PI*e.reload/loadout(e).reload):0;
  const pitch=-(gun?.54:1.03)*(1-aim)-.58*reload;
  const hand=e.rigPose?.points.handR;
  const [x,y,z]=hand||[e.x+Math.cos(yaw)*.32,.88,e.z-Math.sin(yaw)*.32];
  const thrust=gun?0:aim*.24;
  kit.draw(r,M.trs(x+Math.sin(yaw)*thrust,y,z+Math.cos(yaw)*thrust,1,1,1,yaw,pitch),e);
 }
 for(const attachment of e.attachments||[]){
  if(attachment.kind!=='standard')continue;
  const root=M.trs(e.x,0,e.z,1,1,1,yaw);
  r.draw(obj('cyl',0,2.68,-.3,.045,3.42,.045,'#916739'),root);
  r.draw(obj('cone',0,4.39,-.3,.12,.18,.12,'#c89650'),root);
  r.draw(obj('cube',.46,4.22,-.3,1.15,.038,.038,'#916739'),root);
  r.draw(obj('cube',.52,3.01,-.3,.865,2.31,.022,attachment.field||attachment.color||'#cdbb9b'),root);
 }
}
