import {martialPose} from './martial-motion.js';
import {ALMAR_BA_RADIUS} from './manifestation.js';
import {playerCharacterState} from './character-state.js';
import {drawPhysicsProxy} from './physics-proxy.js';
import { motionStep } from './instinct-math.js';
import { M } from './geometry.js';
import { obj, valid } from './world.js';
// Character-specific targeting range, independent of hit geometry.
const player={x:0,z:0,yaw:0,vx:0,vz:0,phase:0,distance:0,baRadius:ALMAR_BA_RADIUS};
function updatePlayer(dt,input,options={}){
 const scale=options.speedScale??1,locked=options.lockYaw;
 const next=motionStep(player,{x:input.x*scale,y:input.y*scale},dt);
 const speed=Math.hypot(next.vx,next.vz),cap=3.6*scale;
 if(speed>cap&&speed>0){next.vx*=cap/speed;next.vz*=cap/speed;}
 if(locked!==undefined)next.yaw=locked;
 Object.assign(player,next);
 const ox=player.x,oz=player.z,nx=ox+player.vx*dt,nz=oz+player.vz*dt;
 if(valid(nx,oz))player.x=nx;else player.vx=0;
 if(valid(player.x,nz))player.z=nz;else player.vz=0;
 const moved=Math.hypot(player.x-ox,player.z-oz);player.distance+=moved;player.phase+=moved*8;return moved;
}
function drawAlmar(r,t,pose=null,condition={level:1,flash:0}){
 player.manifestationHand=null;
 if(r.drawCharacter?.(player,'almar',playerCharacterState(player,pose,condition,t),t)){r.draw(obj('disc',player.x,.025,player.z,.91,.018,.67,'#242e28',player.yaw));return;}
 if(player.physics?.points){drawPhysicsProxy(r,player,'almar');return;}
 player.rigPose=null;player.manifestationHand=null;
 let pace=Math.min(1,Math.hypot(player.vx,player.vz)/3.6),s=Math.sin(player.phase)*pace,bob=Math.abs(Math.sin(player.phase))*pace*.055;const collapsed=condition.level===5,unstable=condition.level===4?.055*Math.sin(t*18):condition.level===3?.025*Math.sin(t*12):0;const focus=pose?.id==='focus',dodge=pose?.id==='dodge',guard=pose?.id==='guard',attack=pose&&!focus&&!dodge&&!guard,breath=focus?Math.sin(pose.progress*Math.PI)*.035:0,lean=attack?.035*Math.sin(pose.progress*Math.PI):dodge?.28*Math.sin(pose.progress*Math.PI):0;let root=M.trs(player.x,bob+breath,player.z,1,1,1,player.yaw,collapsed?.22:unstable+lean,unstable);const d=(...args)=>r.draw(obj(...args),root);r.draw(obj('disc',player.x,.025,player.z,.91,.018,.67,'#242e28',player.yaw));
// Boots and articulated legs.
for(const side of [-1,1]){
 let k=s*side*.19;
 if(pose?.id==='attack'&&pace>.001){
  const n=Math.max(.001,Math.hypot(player.vx,player.vz)),forward=(player.vx*Math.sin(player.yaw)+player.vz*Math.cos(player.yaw))/n,lateral=(player.vx*Math.cos(player.yaw)-player.vz*Math.sin(player.yaw))/n;
  d('cube',side*.145+k*lateral,.28+Math.max(0,k)*.15,k*forward,.17,.48,.19,'#444948',0,-k*2*forward,k*2*lateral);
  d('cube',side*.145+k*lateral,.105+Math.max(0,k)*.22,k*forward+.075,.205,.19,.32,'#303735');
 }else{d('cube',side*.145,.28,-k,.17,.48,.19,'#444948',0,k*2);d('cube',side*.145,.105,k*.85+.075,.205,.19,.32,'#303735');}
}
d('taper',0,.77,0,.59,.73,.4,'#545c51',0,Math.PI);d('cube',0,.59,0,.60,.105,.42,'#827152');d('cube',0,.59,.23,.14,.13,.06,'#c2a26a');
// Cloak, shoulder mantle, collar, hair, face.
d('taper',0,.64,-.18,.71,.88,.29,'#7b453e',0,.16+pace*.12);d('cube',0,1.035,-.025,.68,.22,.42,condition.flash>0&&condition.level!==5?'#f0c68c':'#858579');d('cyl',0,1.15,0,.23,.16,.23,'#444b43');d('sphere',0,1.34,.02,.39,.43,.38,'#ba9471');d('sphere',0,1.445,-.045,.43,.27,.42,'#3e3b32');d('cube',0,1.32,-.16,.37,.25,.09,'#3e3b32');
const martial=pose?.id==='attack'?martialPose(pose.combo,pose.t,pose.windup,pose.duration,pose.key?.spec?.impactTime):null;
for(const side of [-1,1]){
 let k=s*side;d('sphere',side*.35,1.01,0,.29,.27,.30,'#9b9987');
 if(martial&&side===1){
  const a=martial.rotations.shoulderR,b=martial.rotations.elbowR,w=martial.weight,rad=Math.PI/180;
  const shoulder=M.mul(root,M.trs(side*.35,1.01,0,1,1,1,a[1]*rad*w,a[0]*rad*w,a[2]*rad*w));
  r.draw(obj('cube',0,-.16,0,.18,.32,.19,'#4f574f'),shoulder);
  const elbow=M.mul(shoulder,M.trs(0,-.31,0,1,1,1,b[1]*rad*w,b[0]*rad*w,b[2]*rad*w));
  r.draw(obj('cube',0,-.12,0,.16,.25,.17,'#4f574f'),elbow);r.draw(obj('cube',0,-.26,0,.19,.15,.19,'#b99476'),elbow);
  const hand=M.mul(elbow,M.trs(0,-.26,0));player.manifestationHand=[hand[12],hand[13],hand[14]];
 }else{d('cube',side*.37,.78,k*.08,.18,.37,.19,'#4f574f',0,k*.4);d('cube',side*.37,.58,k*.14,.19,.15,.19,'#b99476');}
}
// Almar is empty-handed; manifested weapons use the shared world-effects layer.
}


export { player, updatePlayer, drawAlmar };
