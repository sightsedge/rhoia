// Almar-specific weapon geometry and resource configuration. Enemy sword specs
// are intentionally unchanged. Costs are expressed in the existing 25-unit
// base scale so the live 100-unit player round pays exactly 3 / 5 / 8.
import {ATTACKS} from './skills.js';
import {smooth} from './martial-motion.js';
import {FLOW,REAVE_ARC,IMPALE_ARC,bapProgress,strikeSample,rotateDirection,THROW,fanProgress} from './flow.js';
export const ALMAR_BA_RADIUS=3.2;
export const WEAPON_RELEASE_HEIGHT=1.18;
export const ALMAR_ATTACKS=[
 {label:'Pierce',manifestation:'spear',radius:.14,strain:.75},
 {label:'Reave',manifestation:'glaive',shape:'cone',angle:REAVE_ARC,hitstop:0,strain:1.25},
 {label:'Impale',manifestation:'projectile',shape:'cone',angle:IMPALE_ARC,hitstop:.045,strain:2}
].map((attack,i)=>{
 const timing=FLOW[i];
 return {...ATTACKS[i],...attack,...timing,range:ALMAR_BA_RADIUS,color:'#efc77c',
   impactTime:timing.bap,duration:timing.windup+timing.bap};
});
export const almarAttackSpec=stage=>ALMAR_ATTACKS[Math.max(0,Math.min(2,stage-1))];
// Exact first contact against a circular actor/prop along a short swept segment.
export function segmentCircle(x,z,dx,dz,cx,cz,r){
 const ax=x-cx,az=z-cz,a=dx*dx+dz*dz,c=ax*ax+az*az-r*r;
 if(c<=0)return 0;if(a<1e-12)return null;
 const b=ax*dx+az*dz,d=b*b-a*c;if(d<0)return null;
 const t=(-b-Math.sqrt(d))/a;return t>=0&&t<=1?t:null;
}
// A prop absorbs only the part of the fan that it intercepted. Keep the
// contact position even when the hit breaks or pushes the prop away.
export function fanOccluded(a,origin,x,z){
 return a.cover?.some(p=>segmentCircle(origin.x,origin.z,x-origin.x,z-origin.z,p.x,p.z,p.radius)!==null)??false;
}
export function manifestationMeshHidden(role,model,name){
 if(role!=='almar')return false;
 const n=name.split('|').at(-1).toLowerCase();
 return model==='Almar'?/^weapon(?:_skinned)?(?:[._-].*)?$/.test(n):/^1h_sword(?:[._-].*)?$/.test(n);
}
// Physical weapon size is independent of hit geometry and targeting reach.
export const WEAPON_DIMENSIONS={
 spear:{rear:.45,front:1.75,shaft:.029,blade:.29,width:.065},
 glaive:{rear:.45,front:1.55,shaft:.029,blade:.33,width:.095},
 projectile:{rear:.18,front:.26,shaft:.024,blade:.32,width:.047},
 javelin:{rear:.77,front:1.43,shaft:.026,blade:.30,width:.050},
 sabre:{rear:.26,front:1.48,shaft:.032,blade:1.43,width:.14},
 montante:{rear:.36,front:1.29,shaft:.033,blade:1.12,width:.043}
};
const clamp=t=>Math.max(0,Math.min(1,t));
const lerp=(a,b,f)=>a+(b-a)*f;
const blend=(a,b,f)=>a.map((v,i)=>lerp(v,b[i],f));
const turn=rotateDirection;
function forming(t,windup){
 const u=clamp(t/Math.max(.001,windup));
 return {scale:.45+.55*smooth(u/.55),alpha:.55+.45*smooth(u/.75),formation:1-smooth(u/.85),ready:smooth((u-.80)/.20)};
}
// Body, weapon, and hit test all sample the same BAP clock. Project the
// physical shaft from the free hand into the strike, fading in place at exit.
function weaponPhase(a,u){
 if(a.t<a.windup){
  const form=forming(a.t,a.windup);
  // Leave the outgoing silhouette clear while the next hand shape forms.
  if(a.linked)form.alpha*=smooth((a.t/a.windup-.10)/.32);
  return form;
 }
 const fade=smooth((u-.91)/.09);
 return {scale:1,alpha:1-fade,formation:fade,ready:0};
}
// The grip follows the animated palm. A detached fan and the primitive
// renderer can also be sampled without a live glTF skeleton.
function grip(player,a){
 const rig=player.rigPose;
 const hand=player.manifestationHand||rig?.points?.handL;
 if(hand){
  const dx=player.manifestationHand?0:player.x-(rig?.x??player.x);
  const dz=player.manifestationHand?0:player.z-(rig?.z??player.z);
  if(Math.hypot(hand[0]+dx-player.x,hand[2]+dz-player.z)<1.45)
   return [hand[0]+dx,hand[1],hand[2]+dz];
 }
 const d=a.dir;
 return [player.x+d.z*.30+d.x*.24,WEAPON_RELEASE_HEIGHT,player.z-d.x*.30+d.z*.24];
}

export function strikePoint(s,lane=0){
 const d=lane?rotateDirection(s.dir,lane*s.half):s.dir;
 return [s.x+d.x*s.reach,s.y+lane*.126,s.z+d.z*s.reach];
}
export function manifestationPose(player,a){
 if(a?.id!=='attack'||a.phase==='recovery'||!a.spec?.manifestation||a.spec.manifestation==='projectile')return null;
 const kind=a.spec.manifestation,w=WEAPON_DIMENSIONS[kind],u=bapProgress(a);
 const base=grip(player,a),prep=clamp(a.t/a.windup),sweep=kind==='glaive';
 const phase=weaponPhase(a,u),load=smooth((prep-.58)/.42);
 const sample=strikeSample(a,player,u);
 // Keep the head on the exact simulated arc. Lengthen only the luminous
 // shaft, so perspective and a lowered wrist never detach the blade.
 const yaw=(sweep?173-61*smooth(prep):26-31*smooth(prep))*Math.PI/180;
 const wind=rotateDirection(a.dir,yaw);
 const raised=sweep?.35:-.56+.65*smooth(prep);
 const ready=[base[0]+w.front*wind.x,base[1]+raised,base[2]+w.front*wind.z];
 const tip=blend(ready,strikePoint(sample),load);
 const dx=tip[0]-base[0],dz=tip[2]-base[2],height=tip[1]-base[1];
 const reach=Math.hypot(dx,dz);
 const dir=reach>.0001?{x:dx/reach,z:dz/reach}:sample.dir;
 return {base,dir,kind,reach,front:Math.hypot(reach,height),
  pitch:Math.atan2(height,reach),roll:sweep?-.68-.18*Math.sin(5*u):1.0,
  ...phase,trail:u>0?.75:0};
}
export function manifestationVisuals(player,a){
 if(a?.id!=='attack'||a.phase==='recovery'||!a.spec?.manifestation)return [];
 if(a.spec.manifestation!=='projectile'){const p=manifestationPose(player,a);return p?[p]:[];}
 const u=bapProgress(a),phase=weaponPhase(a,u),s=strikeSample(a,player,u);
 const d=a.dir,palm=grip(player,a),prep=clamp(a.t/a.windup);
 const launch=smooth(u/THROW),flight=fanProgress(u);
 return [-1,0,1].map(i=>{
  // Three successive sparks rise above the left shoulder, turn down into
  // the throw and separate along the same expanding fan as the damage.
  const gather=smooth((prep-.20-(i+1)*.065)/.57);
  const lateral=i*(.036+.406*gather);
  const depth=.08-gather*(.19+.11*Math.abs(i)+.09*i);
  const held=[palm[0]+d.z*lateral+d.x*depth,
   palm[1]+.04+gather*(.39-.168*Math.abs(i)+.049*i),
   palm[2]-d.x*lateral+d.z*depth];
  const edge=strikePoint(s,i),dir=rotateDirection(d,i*lerp(.59,s.half,launch));
  const pitch=lerp(1.11-.25*Math.abs(i),-.16,smooth((prep-.73+.34*launch)/.61));
  const covered=s.active&&fanOccluded(a,player,edge[0],edge[2]);
  return {base:blend(held,edge,launch),dir,kind:'projectile',
   reach:WEAPON_DIMENSIONS.projectile.front,pitch,roll:i*.56+.21+flight*.75,
   ...phase,scale:phase.scale*(.18+.82*gather),
   alpha:covered?0:phase.alpha*(.1+.9*gather),trail:launch*.8,lane:i};
 });
}

 // Cosmetic dropped weapons: no gameplay damage, cost or collision response
 // on actors. Fixed substeps, a pitched rod floor support and swept samples
 // against arena walls/props keep the visible shaft out of solid geometry.
 export const DROP_LIFETIME=1.15;
 export function newWeaponDrop(poses,dir){
  return {life:DROP_LIFETIME,max:DROP_LIFETIME,poses:poses.map((p,i)=>({...p,base:p.base.slice(),dir:{...p.dir},pitch:0,vx:-dir.x*(1.85+i*.12),vy:.65,vz:-dir.z*(1.85+i*.12),spin:(i%2?-1:1)*3.2,tumble:-2.8,grounded:false}))};
 }
 const dropSupport=(p,pitch)=>{const w=WEAPON_DIMENSIONS[p.kind];return .105+p.scale*(Math.max(w.rear*Math.sin(pitch),-(p.front??w.front)*Math.sin(pitch),0)+w.width);};
 function dropClear(p,x,z,d,pitch,valid){
  const w=WEAPON_DIMENSIONS[p.kind],k=p.scale*Math.cos(pitch),length=w.rear+(p.front??w.front),n=Math.max(2,Math.ceil(length*Math.abs(k)/.10));
  for(let i=0;i<=n;i++){const a=(-w.rear+length*i/n)*k;if(!valid(x+d.x*a,z+d.z*a,.055))return false;}return true;
 }
 export function advanceWeaponDrop(drop,dt,valid){
  const used=Math.min(drop.life,Math.max(0,dt));drop.life=Math.max(0,drop.life-used);
  for(const p of drop.poses){
   let remaining=used;
   while(remaining>1e-8){
    const h=Math.min(1/120,remaining);remaining-=h;
    if(p.grounded)continue;
    p.vy-=9.81*h;
    let pitch=p.pitch+p.tumble*h,d=turn(p.dir,p.spin*h),x=p.base[0]+p.vx*h,z=p.base[2]+p.vz*h;
    if(!dropClear(p,x,z,d,pitch,valid)){
     p.vx*= -.18;p.vz*= -.18;p.spin*=.3;p.tumble*=.5;x=p.base[0];z=p.base[2];d=p.dir;pitch=p.pitch;
    }
    let y=p.base[1]+p.vy*h,support=dropSupport(p,pitch);
    if(y<=support){
     // Settle flat on the floor, without rotating through a nearby wall.
     const flat=dropClear(p,x,z,d,0,valid);if(flat){pitch=0;support=dropSupport(p,0);}
     y=support;p.vx=p.vz=p.vy=p.spin=p.tumble=0;p.grounded=true;
    }
    p.base=[x,y,z];p.dir=d;p.pitch=pitch;p.ready=0;p.trail=0;
   }
  }
  return drop.life>1e-8;
 }
 