// Almar-specific weapon geometry and resource configuration. Enemy sword specs
// are intentionally unchanged. Costs are expressed in the existing 25-unit
// base scale so the live 100-unit player round pays exactly 3 / 5 / 8.
import {ATTACKS} from './skills.js';
import {smooth} from './martial-motion.js';
export const ALMAR_BA_RADIUS=4.5;
export const ALMAR_ATTACKS=[
 {...ATTACKS[0],label:'Pierce',manifestation:'spear',range:3.2,strain:.75,single:true,stop:2.8,color:'#efc77c'},
 {...ATTACKS[1],label:'Reave',manifestation:'glaive',shape:'cone',angle:Math.PI*2/3,range:3.2,strain:1.25,stop:2.8,color:'#efc77c'},
 {...ATTACKS[2],label:'Impale',manifestation:'projectile',shape:'cone',angle:Math.PI/5,range:4.5,strain:2,stop:4.5,color:'#efc77c'}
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
 projectile:{rear:.22,front:.22,shaft:0,blade:.44,width:.055}
};
const clamp=t=>Math.max(0,Math.min(1,t));
const lerp=(a,b,f)=>a+(b-a)*f;
const blend=(a,b,f)=>a.map((v,i)=>lerp(v,b[i],f));
const turn=(d,a)=>({x:d.x*Math.cos(a)+d.z*Math.sin(a),z:d.z*Math.cos(a)-d.x*Math.sin(a)});
function forming(t,windup){
 const u=clamp(t/Math.max(.001,windup));
 return {scale:.22+.78*smooth(u/.65),alpha:.28+.72*smooth(u/.80),formation:1-smooth(u/.85),ready:smooth((u-.80)/.20)};
}
// The short spear is held during preparation and projected outward at impact.
// Its tip reaches the existing hit boundary without stretching the weapon.
export function manifestationPose(player,action){
 if(action?.id!=='attack'||!action.spec?.manifestation||action.spec.manifestation==='projectile')return null;
 const s=action.spec,kind=s.manifestation,w=WEAPON_DIMENSIONS[kind],hit=action.windup,end=action.duration,t=Math.max(0,action.t),active=t<=hit,follow=Math.max(.001,s.impactTime||.12);
 const wind=clamp(t/Math.max(.001,hit)),post=clamp((t-hit)/follow);
 const returning=smooth((t-hit-follow)/Math.max(.001,end-hit-follow));
 const angle=kind==='glaive'?(active?lerp(-Math.PI/3,0,smooth((wind-.65)/.35)):lerp(0,Math.PI/3,smooth(post))*(1-returning)):0;
 const d=turn(action.dir,angle),rig=player.rigPose,hand=player.manifestationHand||rig?.points?.handR;
 const anchored=hand&&Math.hypot(hand[0]-player.x,hand[2]-player.z)<1.25?[hand[0],hand[1],hand[2]]:[player.x+action.dir.z*.30+action.dir.x*.24,1.08,player.z-action.dir.x*.30+action.dir.z*.24];
 const origin=action.hit?(action.origin||player):player;
 const reach=s.range-w.front;
 const extended=[origin.x+d.x*reach,1.06,origin.z+d.z*reach];
 const thrust=active?smooth((wind-.65)/.35):1-returning;
 const base=blend(anchored,extended,thrust);
 const phase=active?forming(t,hit):{scale:1,alpha:1-returning,formation:returning,ready:0};
 return {base,dir:d,kind,reach:w.front,...phase,trail:active?0:(1-post)*.65};
}
// Launch collision remains on the original rays from cast origin. Render the
// small heads ahead of their collision centres at first, decaying the offset
// to zero within the first metre. Windup and flight share this exact sampler.
export const PROJECTILE_DISPLAY_LEAD=.48;
export function projectilePresentation(p){
 const traveled=Math.max(0,p.volley.spec.range-p.remaining);
 const lead=Math.max(0,PROJECTILE_DISPLAY_LEAD-traveled*.5);
 return {base:[p.x+p.dir.x*lead,1.06,p.z+p.dir.z*lead],dir:p.dir,kind:'projectile',reach:WEAPON_DIMENSIONS.projectile.front,scale:1,alpha:1,formation:0,ready:0,trail:Math.min(1,traveled/.25)*.6};
}
export function manifestationVisuals(player,action){
 if(action?.id!=='attack'||!action.spec?.manifestation)return [];
 if(action.spec.manifestation!=='projectile'){const p=manifestationPose(player,action);return p?[p]:[];}
 if(action.hit)return [];
 const phase=forming(action.t,action.windup);
 return newSpearheads(player,action.dir,action.spec).map(p=>({...projectilePresentation(p),...phase,trail:0}));
}
