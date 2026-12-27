import {hostileToPlayer} from './combatants.js';
// Stay: non-homing shallow ballistic arc, no displacement, independent pin.
import {segmentCircle,WEAPON_DIMENSIONS} from './manifestation.js';
import {smooth,stayForm} from './martial-motion.js';
export const STAY_SPEED=16,STAY_RADIUS=.085,STAY_ARC=.22,STAY_RELEASE_Y=1.61,STAY_HIT_Y=.88,STAY_IMPACT_CAMERA=.18;
const clamp=t=>Math.max(0,Math.min(1,t));
export function stayEligible(player,e,range,clear){return hostileToPlayer(e)&&e.hp>0&&!e.physics?.points&&Math.hypot(e.x-player.x,e.z-player.z)<=range+1e-8&&clear(player.x,player.z,e.x,e.z);}
export function stayTarget(player,enemies,dir,current,range,clear){
 const targets=enemies.filter(e=>stayEligible(player,e,range,clear));
 if(!dir&&targets.includes(current))return current;
 return targets.map(e=>{const x=e.x-player.x,z=e.z-player.z,d=Math.hypot(x,z),dot=dir?(x*dir.x+z*dir.z)/Math.max(.001,d):1;return {e,d,dot};}).filter(v=>v.dot>=.72).sort((a,b)=>(dir?.35*(a.d-b.d)+4*(b.dot-a.dot):a.d-b.d)||a.e.id-b.e.id)[0]?.e||null;
}
export function newJavelin(origin,target,dir,spec,power=1){
 const distance=Math.max(.08,Math.hypot(target.x-origin.x,target.z-origin.z));
 return {x:origin.x,z:origin.z,origin:{x:origin.x,z:origin.z},dir:{...dir},distance,travel:0,launchLead:Math.min(1.65,Math.max(0,distance-.12)),spec,power,target};
}
export function javelinSample(p,travel=p.travel){
 const u=clamp(travel/p.distance),y=STAY_RELEASE_Y+(STAY_HIT_Y-STAY_RELEASE_Y)*u+4*STAY_ARC*u*(1-u),slope=(STAY_HIT_Y-STAY_RELEASE_Y+4*STAY_ARC*(1-2*u))/p.distance;
 return {x:p.origin.x+p.dir.x*travel,z:p.origin.z+p.dir.z*travel,y,pitch:Math.atan(slope)};
}
export function advanceJavelin(p,dt,valid,candidates,onEnd){
 // The front of the held javelin is already forward of the caster at
 // release. Sweep that initial extension as well, so no near-wall or
 // near-enemy collision is skipped. Subsequent travel is ordinary flight.
 let left=Math.min(p.distance-p.travel,(p.launchLead||0)+Math.max(0,dt)*STAY_SPEED);p.launchLead=0;
 while(left>1e-8){
  const step=Math.min(.045,left),dx=p.dir.x*step,dz=p.dir.z*step;
  let first=null,t=1;
  for(const entry of candidates()){
   const q=segmentCircle(p.x,p.z,dx,dz,entry.target.x,entry.target.z,entry.radius+STAY_RADIUS);
   if(q!==null&&(first===null||q<t)){
    const y=javelinSample(p,p.travel+step*q).y;
    if(y>=.10&&y<=entry.height+.12){first=entry;t=q;}
   }
  }
  const next=p.travel+step*t,pos=javelinSample(p,next);
  if(!valid(pos.x,pos.z,STAY_RADIUS)){onEnd(p,null,'wall');return false;}
  p.travel=next;p.x=pos.x;p.z=pos.z;left-=step;
  if(first){onEnd(p,first,'contact');return false;}
 }
 if(p.travel>=p.distance-1e-8){onEnd(p,null,'miss');return false;}
 return true;
}
export function javelinVisual(p){
 const pos=javelinSample(p,p.travel+(p.launchLead||0)),w=WEAPON_DIMENSIONS.javelin,front=w.front,cp=Math.cos(pos.pitch);
 return {kind:'javelin',base:[pos.x-p.dir.x*front*cp,pos.y-front*Math.sin(pos.pitch),pos.z-p.dir.z*front*cp],dir:p.dir,pitch:pos.pitch,scale:1,alpha:1,formation:0,ready:0,trail:.5};
}
export function stayWindupVisual(player,a){
 if(a?.id!=='stay'||a.hit)return [];
 const f=stayForm(a.t,a.windup,a.duration),d=a.dir,w=WEAPON_DIMENSIONS.javelin,u=clamp(a.t/a.windup),release=smooth((u-.65)/.35),scale=.45+.55*smooth(u/.6);
 const hand=player.manifestationHand||player.rigPose?.points?.handL;
 const delta=player.manifestationHand?{x:0,z:0}:{x:player.x-(player.rigPose?.x??player.x),z:player.z-(player.rigPose?.z??player.z)};
 const base=hand&&Math.hypot(hand[0]+delta.x-player.x,hand[2]+delta.z-player.z)<1.25?[hand[0]+delta.x,hand[1],hand[2]+delta.z]:[player.x-d.z*.22-d.x*.15,1.48,player.z+d.x*.22-d.z*.15];
 const preview=newJavelin(player,a.target||{x:player.x+d.x*6,z:player.z+d.z*6},d,a.spec),launch=javelinVisual(preview);
 return [{...launch,base:base.map((v,i)=>v+(launch.base[i]-v)*release),pitch:f.pitch+(launch.pitch-f.pitch)*release,scale,alpha:.55+.45*smooth(u/.7),formation:1-smooth(u/.85),ready:smooth((u-.8)/.2),trail:0}];
}
export function pinnedVisual(e){
 const p=e.pin;if(!p)return null;
 const w=WEAPON_DIMENSIONS.javelin,pitch=-1.05,cp=Math.cos(pitch),sp=Math.sin(pitch),d=p.dir;
 // Keep the tip in the floor slightly behind the victim; the shaft crosses
 // their lowered torso. The visual never moves or pushes the actor.
 const tip={x:p.x+d.x*.24,z:p.z+d.z*.24,y:.08};
 return {kind:'javelin',base:[tip.x-d.x*w.front*cp,tip.y-w.front*sp,tip.z-d.z*w.front*cp],dir:d,pitch,scale:1,alpha:Math.min(1,p.remaining/.22),formation:1-Math.min(1,p.remaining/.22),ready:0,trail:0};
}
export function makePin(e,dir,duration){return {x:e.x,z:e.z,dir:{...dir},remaining:duration,duration};}
// Camera-only sample; no time dilation or control lock. Stronger cinematics
// take priority in camera-control. Zoom out enough to keep long throws visible.
export function stayCamera(player,combat){
 if(combat.v?.dead||combat.reflex||combat.recovery||combat.dischargeCinema)return null;
 const a=combat.action,shot=combat.javelins?.at(-1),impact=combat.stayImpact;
 if(shot){const p=javelinSample(shot),d=Math.hypot(p.x-player.x,p.z-player.z);return {x:player.x*.38+p.x*.62,z:player.z*.38+p.z*.62,zoom:Math.min(1.12,.86+d*.042)};}
 if(impact?.remaining>0)return {x:player.x*.36+impact.x*.64,z:player.z*.36+impact.z*.64,zoom:Math.min(1.1,.84+Math.hypot(impact.x-player.x,impact.z-player.z)*.042)};
 if(a?.id==='stay'&&!a.hit)return {x:player.x,z:player.z,zoom:.90};
 return null;
}
