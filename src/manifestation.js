// Almar-specific weapon geometry and resource configuration. Enemy sword specs
// are intentionally unchanged. Costs are expressed in the existing 25-unit
// base scale so the live 100-unit player round pays exactly 3 / 5 / 8.
import {ATTACKS} from './skills.js';
import {smooth,meleeForm} from './martial-motion.js';
export const ALMAR_BA_RADIUS=3.2;
export const WEAPON_RELEASE_HEIGHT=1.18;
export const ALMAR_ATTACKS=[
 {...ATTACKS[0],label:'Pierce',manifestation:'spear',range:ALMAR_BA_RADIUS,strain:.75,single:true,stop:2.8,color:'#efc77c'},
 {...ATTACKS[1],label:'Reave',manifestation:'glaive',shape:'cone',angle:Math.PI*2/3,range:ALMAR_BA_RADIUS,hitstop:0,strain:1.25,stop:2.8,color:'#efc77c'},
 {...ATTACKS[2],label:'Impale',manifestation:'projectile',shape:'cone',angle:Math.PI/5,range:ALMAR_BA_RADIUS,strain:2,stop:ALMAR_BA_RADIUS,color:'#efc77c'}
];
export const almarAttackSpec=stage=>ALMAR_ATTACKS[Math.max(0,Math.min(2,stage-1))];
export const SPEARHEAD_SPEED=14;
export const SPEARHEAD_RADIUS=.12;
export const SPREAD_ANGLES=[-Math.PI/10,0,Math.PI/10];
export function newSpearheads(origin,dir,spec){
 const volley={hit:new Set(),spec};
 return SPREAD_ANGLES.map(angle=>{
  const c=Math.cos(angle),s=Math.sin(angle),d={x:dir.x*c+dir.z*s,z:dir.z*c-dir.x*s};
  return {x:origin.x,z:origin.z,dir:d,remaining:spec.range,volley};
 });
}
// Exact first contact against a circular actor/prop along a short swept segment.
export function segmentCircle(x,z,dx,dz,cx,cz,r){
 const ax=x-cx,az=z-cz,a=dx*dx+dz*dz,c=ax*ax+az*az-r*r;
 if(c<=0)return 0;if(a<1e-12)return null;
 const b=ax*dx+az*dz,d=b*b-a*c;if(d<0)return null;
 const t=(-b-Math.sqrt(d))/a;return t>=0&&t<=1?t:null;
}
// Fixed maximum substep plus swept circle intersections avoid frame-rate
// tunnelling. Static geometry is tested before advancing each segment.
export function advanceSpearhead(p,dt,valid,candidates,onHit){
 let distance=Math.min(p.remaining,Math.max(0,dt)*SPEARHEAD_SPEED);
 while(distance>1e-8){
  const step=Math.min(.06,distance),dx=p.dir.x*step,dz=p.dir.z*step;
  let first=null,t=1;
  for(const entry of candidates()){
   const q=segmentCircle(p.x,p.z,dx,dz,entry.target.x,entry.target.z,entry.radius+SPEARHEAD_RADIUS);
   if(q!==null&&(first===null||q<t)){first=entry;t=q;}
  }
  // Conservative wall priority if contact lies in an obstructed substep.
  if(!valid(p.x+dx*t,p.z+dz*t,SPEARHEAD_RADIUS))return false;
  p.x+=dx*t;p.z+=dz*t;p.remaining-=step*t;
  if(first){if(!p.volley.hit.has(first.target)){p.volley.hit.add(first.target);onHit(p,first);}return false;}
  distance-=step;
 }
 return p.remaining>1e-8;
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
 montante:{rear:.48,front:2.12,shaft:.042,blade:2.06,width:.105}
};
const clamp=t=>Math.max(0,Math.min(1,t));
const lerp=(a,b,f)=>a+(b-a)*f;
const blend=(a,b,f)=>a.map((v,i)=>lerp(v,b[i],f));
const turn=(d,a)=>({x:d.x*Math.cos(a)+d.z*Math.sin(a),z:d.z*Math.cos(a)-d.x*Math.sin(a)});
function forming(t,windup){
 const u=clamp(t/Math.max(.001,windup));
 return {scale:.45+.55*smooth(u/.55),alpha:.55+.45*smooth(u/.75),formation:1-smooth(u/.85),ready:smooth((u-.80)/.20)};
}
// The short spear is held during preparation and projected outward at impact.
// Its tip reaches the existing hit boundary without stretching the weapon.
export function manifestationPose(player,action){
 if(action?.id!=='attack'||!action.spec?.manifestation||action.spec.manifestation==='projectile')return null;
 const s=action.spec,kind=s.manifestation,w=WEAPON_DIMENSIONS[kind],hit=action.windup,end=action.duration,t=Math.max(0,action.t),active=t<=hit,follow=Math.max(.001,s.impactTime||.12);
 const stage=kind==='glaive'?2:1,form=meleeForm(stage,t,hit,end,follow),returning=form.recover;
 const d=turn(action.dir,form.angle*Math.PI/180),rig=player.rigPose,hand=player.manifestationHand||rig?.points?.handL;
 const delta=player.manifestationHand?{x:0,z:0}:{x:player.x-(rig?.x??player.x),z:player.z-(rig?.z??player.z)};
 const anchored=hand&&Math.hypot(hand[0]+delta.x-player.x,hand[2]+delta.z-player.z)<1.25?[hand[0]+delta.x,hand[1],hand[2]+delta.z]:[player.x-action.dir.z*.30+action.dir.x*.24,1.08,player.z+action.dir.x*.30+action.dir.z*.24];
 const origin=action.lungeAnchor|| (action.hit?(action.origin||player):player);
 const reach=s.range-w.front,extended=[origin.x+d.x*reach,1.06,origin.z+d.z*reach];
 // Keep the grip anchored throughout preparation; then project the weapon
 // along the authored thrust or exact circular sweep, not the wrist's noise.
 const thrust=kind==='glaive'?form.extension*(1-returning):active?form.launch:1-returning;
 const base=blend(anchored,extended,thrust);
 // Height is settled during preparation, then held in world space across the
 // entire attack/release, independently of body crouch, step or jump.
 base[1]=lerp(anchored[1],WEAPON_RELEASE_HEIGHT,smooth(t/Math.max(.001,hit*.48)));
 const post=form.post;
 const phase=active?forming(t,hit):{scale:1,alpha:1-returning,formation:returning,ready:0};
 return {base,dir:d,kind,reach:w.front,...phase,trail:kind==='glaive'&&t>=form.sweepStart&&t<=form.sweepEnd?.65:active?0:(1-post)*.65};
}
// Launch collision remains on the original rays from cast origin. Render the
// small heads ahead of their collision centres at first, decaying the offset
// to zero within the first metre. Windup and flight share this exact sampler.
export const PROJECTILE_DISPLAY_LEAD=.48;
export function projectilePresentation(p){
 const traveled=Math.max(0,p.volley.spec.range-p.remaining);
 const lead=Math.max(0,PROJECTILE_DISPLAY_LEAD-traveled*.5);
 return {base:[p.x+p.dir.x*lead,WEAPON_RELEASE_HEIGHT,p.z+p.dir.z*lead],dir:p.dir,kind:'projectile',reach:WEAPON_DIMENSIONS.projectile.front,scale:1,alpha:1,formation:0,ready:0,trail:Math.min(1,traveled/.25)*.6};
}
export function manifestationVisuals(player,action){
 if(action?.id!=='attack'||!action.spec?.manifestation)return [];
 if(action.spec.manifestation!=='projectile'){const p=manifestationPose(player,action);return p?[p]:[];}
 if(action.hit)return [];
 const phase=forming(action.t,action.windup);
 const settle=smooth(action.t/Math.max(.001,action.windup*.78)),d=action.dir;
 // The three daggers gather between both hands, then fan to their original
 // launch rays. Their y coordinate never follows the jumping actor.
 return newSpearheads(player,d,action.spec).map((p,i)=>{
  const v=projectilePresentation(p),side=(i-1)*.11,center=[player.x+d.x*.36+d.z*side,WEAPON_RELEASE_HEIGHT,player.z+d.z*.36-d.x*side];
  return {...v,...phase,base:blend(center,v.base,settle),trail:0};
 });
}

 // Cosmetic dropped weapons: no gameplay damage, cost or collision response
 // on actors. Fixed substeps, a pitched rod floor support and swept samples
 // against arena walls/props keep the visible shaft out of solid geometry.
 export const DROP_LIFETIME=1.15;
 export function newWeaponDrop(poses,dir){
  return {life:DROP_LIFETIME,max:DROP_LIFETIME,poses:poses.map((p,i)=>({...p,base:p.base.slice(),dir:{...p.dir},pitch:0,vx:-dir.x*(1.85+i*.12),vy:.65,vz:-dir.z*(1.85+i*.12),spin:(i%2?-1:1)*3.2,tumble:-2.8,grounded:false}))};
 }
 const dropSupport=(p,pitch)=>{const w=WEAPON_DIMENSIONS[p.kind];return .105+p.scale*(Math.max(w.rear*Math.sin(pitch),-w.front*Math.sin(pitch),0)+w.width);};
 function dropClear(p,x,z,d,pitch,valid){
  const w=WEAPON_DIMENSIONS[p.kind],k=p.scale*Math.cos(pitch),n=Math.max(2,Math.ceil((w.rear+w.front)*Math.abs(k)/.10));
  for(let i=0;i<=n;i++){const a=(-w.rear+(w.rear+w.front)*i/n)*k;if(!valid(x+d.x*a,z+d.z*a,.055))return false;}return true;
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
 