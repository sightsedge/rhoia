import {martialPose,stayPose,makeWayPose,witnessPose} from './martial-motion.js';
import {ALMAR_BA_RADIUS} from './manifestation.js';
import {ALMAR_LOCK_RADIUS} from './engagement.js';
import {playerCharacterState} from './character-state.js';
import {drawPhysicsProxy} from './physics-proxy.js';
import {witnessMotion} from './witness.js';
import { motionStep,PLAYER_MAX_SPEED } from './instinct-math.js';
import { M } from './geometry.js';
import { obj, valid } from './world.js';
// Character-specific targeting range, independent of hit geometry.
const player={x:0,z:0,yaw:0,vx:0,vz:0,phase:0,distance:0,baRadius:ALMAR_BA_RADIUS,lockRadius:ALMAR_LOCK_RADIUS};
function updatePlayer(dt,input,options={}){
 const scale=options.speedScale??1,locked=options.lockYaw;
 const next=options.witness?witnessMotion(player,input,dt,PLAYER_MAX_SPEED*scale):motionStep(player,{x:input.x*scale,y:input.y*scale},dt);
 const speed=Math.hypot(next.vx,next.vz),cap=PLAYER_MAX_SPEED*scale;
 if(speed>cap&&speed>0){next.vx*=cap/speed;next.vz*=cap/speed;}
 if(locked!==undefined)next.yaw=locked;
 Object.assign(player,next);
 const ox=player.x,oz=player.z,nx=ox+player.vx*dt,nz=oz+player.vz*dt;
 const pass=options.valid||valid;
 if(options.witness){const count=Math.max(1,Math.ceil(Math.hypot(nx-ox,nz-oz)/.045));for(let i=1;i<=count;i++){const x=ox+(nx-ox)*i/count,z=oz+(nz-oz)*i/count;if(!pass(x,z)){player.vx=player.vz=0;break;}player.x=x;player.z=z;}}
 else {if(pass(nx,oz))player.x=nx;else player.vx=0;if(pass(player.x,nz))player.z=nz;else player.vz=0;}
 const moved=Math.hypot(player.x-ox,player.z-oz);player.distance+=moved;player.phase+=moved*8;return moved;
}
function drawAlmar(r,t,pose=null,condition={level:1,flash:0},actor=player){
 const player=actor;
 player.manifestationHand=null;
 if(r.drawCharacter?.(player,'almar',playerCharacterState(player,pose,condition,t),t)){r.draw(obj('disc',player.x,.025,player.z,.91,.018,.67,'#242e28',player.yaw));return;}
 if(player.physics?.points){drawPhysicsProxy(r,player,'almar');return;}
 player.rigPose=null;player.manifestationHand=null;
 const martial=condition.witness?witnessPose(pose):pose?.id==='makeWay'?makeWayPose(pose.t,pose.windup,pose.duration,pose.key?.spec?.sweep):pose?.id==='stay'?stayPose(pose.t,pose.windup,pose.duration):pose?.id==='attack'?martialPose(pose.combo,pose.t,pose.windup,pose.duration,pose.key?.spec?.impactTime,pose.key?.travelActual):null;
 let pace=condition.witness?0:Math.min(1,Math.hypot(player.vx,player.vz)/PLAYER_MAX_SPEED),s=Math.sin(player.phase)*pace,bob=Math.abs(Math.sin(player.phase))*pace*.055;const collapsed=condition.level===5,unstable=condition.witness?0:condition.level===4?.055*Math.sin(t*18):condition.level===3?.025*Math.sin(t*12):0;const focus=pose?.id==='focus',dodge=pose?.id==='dodge',guard=pose?.id==='guard',attack=pose&&!focus&&!dodge&&!guard,breath=focus?Math.sin(pose.progress*Math.PI)*.035:0,lean=attack?.035*Math.sin(pose.progress*Math.PI):dodge?.28*Math.sin(pose.progress*Math.PI):0;let root=M.trs(player.x,bob+breath+(martial?.rootLift||0)+(condition.witnessLift||0),player.z,1,1,1,player.yaw,collapsed?.22:unstable+lean,unstable);const d=(...args)=>r.draw(obj(...args),root);r.draw(obj('disc',player.x,.025,player.z,.91,.018,.67,'#242e28',player.yaw));
// Boots and articulated legs.
const limbLocal=(a,b,width,color)=>{const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];d('cyl',(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,width,Math.hypot(dx,dy,dz),width,color,Math.atan2(dx,dz),Math.atan2(Math.hypot(dx,dz),dy));};
for(const side of [-1,1]){
 let k=s*side*.19;
 if(martial?.legs){const leg=martial.legs[side===-1?'L':'R'],w=martial.weight,hip=[side*.145,.57-(martial.pelvisDrop||0)*.64*w,0],knee=leg.knee.map((v,i)=>hip[i]+v*.64),ankle=leg.foot.map((v,i)=>hip[i]+v*.64);limbLocal(hip,knee,.17,'#444948');limbLocal(knee,ankle,.16,'#444948');d('cube',ankle[0],Math.max(.085,ankle[1]),ankle[2]+.07,.205,.17,.32,'#303735');continue;}
 if(pose?.id==='attack'&&pace>.001){
  const n=Math.max(.001,Math.hypot(player.vx,player.vz)),forward=(player.vx*Math.sin(player.yaw)+player.vz*Math.cos(player.yaw))/n,lateral=(player.vx*Math.cos(player.yaw)-player.vz*Math.sin(player.yaw))/n;
  d('cube',side*.145+k*lateral,.28+Math.max(0,k)*.15,k*forward,.17,.48,.19,'#444948',0,-k*2*forward,k*2*lateral);
  d('cube',side*.145+k*lateral,.105+Math.max(0,k)*.22,k*forward+.075,.205,.19,.32,'#303735');
 }else{d('cube',side*.145,.28,-k,.17,.48,.19,'#444948',0,k*2);d('cube',side*.145,.105,k*.85+.075,.205,.19,.32,'#303735');}
}
const torsoYaw=(martial?.form?.yaw||0)*Math.PI/180*(martial?.weight||0),upper=M.mul(root,M.trs(0,.61-(martial?.pelvisDrop||0)*.64*(martial?.weight||0),0,1,1,1,torsoYaw)),trunk=M.mul(upper,M.trs(0,-.61,0));const u=(...args)=>r.draw(obj(...args),trunk);
u('taper',0,.77,0,.59,.73,.4,'#545c51',0,Math.PI);u('cube',0,.59,0,.60,.105,.42,'#827152');u('cube',0,.59,.23,.14,.13,.06,'#c2a26a');
// Cloak, shoulder mantle, collar, hair, face.
u('taper',0,.64,-.18,.71,.88,.29,'#7b453e',0,.16+pace*.12);u('cube',0,1.035,-.025,.68,.22,.42,condition.flash>0&&condition.level!==5?'#f0c68c':'#858579');u('cyl',0,1.15,0,.23,.16,.23,'#444b43');u('sphere',0,1.34,.02,.39,.43,.38,'#ba9471');u('sphere',0,1.445,-.045,.43,.27,.42,'#3e3b32');u('cube',0,1.32,-.16,.37,.25,.09,'#3e3b32');
for(const side of [-1,1]){
 let k=s*side;u('sphere',side*.35,1.01,0,.29,.27,.30,'#9b9987');
 if(martial?.hands){
  const a=[trunk[12]+trunk[0]*side*.35+trunk[4]*1.01,trunk[13]+trunk[1]*side*.35+trunk[5]*1.01,trunk[14]+trunk[2]*side*.35+trunk[6]*1.01];
  const [hx,hy,hz]=martial.hands[side===-1?'L':'R'],c=Math.cos(player.yaw),v=Math.sin(player.yaw),weight=martial.weight;
  const hand=[a[0]+(hx*c+hz*v)*weight+side*.03*(1-weight),a[1]+hy*weight-.43*(1-weight),a[2]+(-hx*v+hz*c)*weight+k*.14*(1-weight)];
  const elbow=[(a[0]+hand[0])*.5-.07*c,(a[1]+hand[1])*.5-.09,(a[2]+hand[2])*.5+.07*v];
  const limb=(from,to,width)=>{const dx=to[0]-from[0],dy=to[1]-from[1],dz=to[2]-from[2];r.draw(obj('cyl',(from[0]+to[0])*.5,(from[1]+to[1])*.5,(from[2]+to[2])*.5,width,Math.hypot(dx,dy,dz),width,'#4f574f',Math.atan2(dx,dz),Math.atan2(Math.hypot(dx,dz),dy)));};
  limb(a,elbow,.18);limb(elbow,hand,.16);r.draw(obj('sphere',...hand,.15,.15,.15,'#b99476'));if(side===-1)player.manifestationHand=hand;
 }else if(martial&&!martial.form&&side===1){
  const a=martial.rotations.shoulderR,b=martial.rotations.elbowR,w=martial.weight,rad=Math.PI/180;
  const shoulder=M.mul(root,M.trs(side*.35,1.01,0,1,1,1,a[1]*rad*w,a[0]*rad*w,a[2]*rad*w));
  r.draw(obj('cube',0,-.16,0,.18,.32,.19,'#4f574f'),shoulder);
  const elbow=M.mul(shoulder,M.trs(0,-.31,0,1,1,1,b[1]*rad*w,b[0]*rad*w,b[2]*rad*w));
  r.draw(obj('cube',0,-.12,0,.16,.25,.17,'#4f574f'),elbow);r.draw(obj('cube',0,-.26,0,.19,.15,.19,'#b99476'),elbow);
  const hand=M.mul(elbow,M.trs(0,-.26,0));player.manifestationHand=[hand[12],hand[13],hand[14]];
 }else{u('cube',side*.37,.78,k*.08,.18,.37,.19,'#4f574f',0,k*.4);u('cube',side*.37,.58,k*.14,.19,.15,.19,'#b99476');}
}
// Almar is empty-handed; manifested weapons use the shared world-effects layer.
}


export { player, updatePlayer, drawAlmar };
