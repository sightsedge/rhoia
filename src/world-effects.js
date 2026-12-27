// All spatial effects are expressed in world metres. The same geometry is
// used by the Babylon depth-tested batch and the legacy 2D fallback.
import {cinemaSample,burstSample} from './fluidity.js';
import {enemyAttack} from './instinct-math.js';
import {almarAttackSpec as attackSpec,manifestationVisuals,fanOccluded,strikePoint,WEAPON_DIMENSIONS} from './manifestation.js';
import {SKILLS} from './skills.js';
import {witnessVisuals,montantePoint,witnessCollapseProgress,dominanceCutEnd,witnessGlow,witnessLift} from './witness.js';
import {makeWayFrame,makeWayVisuals} from './make-way.js';
import {stayWindupVisual,javelinVisual,pinnedVisual} from './stay.js';
import {baRadius,lockRadius,targetAlive,canLock} from './engagement.js';
import {bapProgress,strikeSample} from './flow.js';
import {LEVELS} from './strain-config.js';
import {facing,screenDirection,strainLevel,levelProgress} from './combat-math.js';
export const GROUND_Y=.122;
export function ringPoints(x,z,r,y=GROUND_Y){return Array.from({length:40},(_,i)=>{const a=i*Math.PI/20;return [x+Math.cos(a)*r,y,z+Math.sin(a)*r];});}
export function shapePoints(s,x,z,d,y=GROUND_Y+.003){
 if(!s||!d||![x,z,d.x,d.z,y].every(Number.isFinite))return [];
 if(s.shape==='corridor'){
  const l=Math.max(.001,s.range),a=Math.min(s.radius,l*.999),px=d.z*a,pz=-d.x*a,pts=[[x+px,y,z+pz],[x+d.x*Math.sqrt(l*l-a*a)+px,y,z+d.z*Math.sqrt(l*l-a*a)+pz]];
  const angle=Math.atan2(d.z,d.x),edge=Math.asin(a/l);
  for(let i=0;i<=12;i++){const q=angle-edge+2*edge*i/12;pts.push([x+l*Math.cos(q),y,z+l*Math.sin(q)]);}
  pts.push([x-px,y,z-pz]);return pts;
 }
 if(s.shape==='line'){const a=s.width/2,l=s.range,px=d.z*a,pz=-d.x*a;return [[x+px,y,z+pz],[x+d.x*l+px,y,z+d.z*l+pz],[x+d.x*l-px,y,z+d.z*l-pz],[x-px,y,z-pz]];}
 if(s.shape==='circle')return ringPoints(x,z,s.range,y);
 if(s.shape==='cone'){const a=Math.atan2(d.z,d.x),pts=[[x,y,z]];for(let i=0;i<=28;i++){const q=a-s.angle/2+s.angle*i/28;pts.push([x+Math.cos(q)*s.range,y,z+Math.sin(q)*s.range]);}return pts;}
 return ringPoints(x,z,1.15,y);
}
export function emitWorldEffects(sink,{combat,player,aiming,elapsed=0,readInput,attackPreview,stayPreview,aimDirection,enemyStrikeOrigin}){
 const polygon=(points,fill,stroke,alpha=1,dash=false)=>sink.polygon(points,fill,stroke,alpha,dash);
 const ring=(x,z,r,fill,stroke,alpha=1,dash=false)=>polygon(ringPoints(x,z,r),fill,stroke,alpha,dash);
 const shape=(s,x,z,d,fill,stroke,alpha=1)=>polygon(shapePoints(s,x,z,d),fill,stroke,alpha);
 const line=(a,b,color,alpha=1,width=.025)=>sink.line(a,b,color,alpha,width);
 const spark=(x,y,z,a,color,alpha,span=.12,width=.025)=>line([x,y,z],[x+Math.cos(a)*span,y+span*.85,z+Math.sin(a)*span],color,alpha,width);
 for(const e of combat.enemies){if(e.hp<=0)continue;if(e.mode==='windup'&&!(e.attackLock>0)&&!e.physics){const a=enemyAttack(e);const s={...a,shape:a.shape||'cone'},d=e.attackDir||facing(e.yaw),fill=e.special?'#e9b66535':'#dc695b36',stroke=e.special?'#f0c581':'#ec8b78',o=enemyStrikeOrigin(e);shape(s,o.x,o.z,d,fill,stroke);shape({...s,range:Math.max(s.shape==='corridor'?s.radius+.01:.05,a.range*Math.max(.05,1-e.timer/a.windup))},o.x,o.z,d,e.special?'#f2c27465':'#e36d5750',null);}}
 function aura(actor,level,playerAura=false){if(level<=1||level>=5)return;const style=LEVELS[level-1];ring(actor.x,actor.z,.64+level*.12,style.color+'15',style.color+'80');const count=level*5;
  for(let i=0;i<count;i++){const a=i*Math.PI*2/count+elapsed*(.5+level*.19),r=.52+.14*level+(playerAura?.09*Math.sin(elapsed*(2+level)+i):0),y=.25+(i%4)*.32+(playerAura?.13*Math.sin(elapsed*4+i):0);spark(actor.x+Math.cos(a)*r,y,actor.z+Math.sin(a)*r,a,style.color,playerAura?.38+level*.10:.55,.10+level*.012,level===4?.035:.024);}
 }
 for(const e of combat.enemies){if(!e.v||e.hp<=0)continue;aura(e,strainLevel(e.v));if(e.mode==='focus'){ring(e.x,e.z,1,null,'#a8dbb9');ring(e.x,e.z,Math.max(.05,1-e.timer/e.focusDuration),'#a8dbb94a',null);}}
 if(!combat.v.dead&&!combat.witness)aura(player,strainLevel(combat.v),true);
 // Soft translucent ellipsoidal shell; shared by both render paths, depth tested in Babylon.
 const glow=witnessGlow(combat);
 if(glow>0){
  const centerY=witnessLift(combat)+.94;
  for(let layer=0;layer<3;layer++){
   const radius=.43+layer*.095,halfHeight=.94+layer*.08,alpha=glow*(.035-layer*.008);
   for(let j=0;j<10;j++){
    const p0=-Math.PI/2+j*Math.PI/10,p1=p0+Math.PI/10;
    for(let i=0;i<16;i++){
     const a0=i*2*Math.PI/16,a1=(i+1)*2*Math.PI/16;
     const point=(p,a)=>[player.x+Math.cos(p)*radius*Math.cos(a),centerY+Math.sin(p)*halfHeight,player.z+Math.cos(p)*radius*Math.sin(a)];
     polygon([point(p0,a0),point(p0,a1),point(p1,a1),point(p1,a0)],'#f1cd83',null,alpha);
    }
   }
  }
 }
 if(combat.witness){const w=combat.witness;if(w.phase==='activation'){const u=w.activation;ring(player.x,player.z,.55+1.4*u,null,'#fff0bd',.65*Math.sin(Math.PI*u));}ring(player.x,player.z,.86,null,'#e8c57a',.42);for(let i=0;i<12;i++){const a=i*Math.PI/6+elapsed*.6,r=.75+.12*Math.sin(elapsed*2+i);spark(player.x+Math.cos(a)*r,.48+(i%4)*.48,player.z+Math.sin(a)*r,a,'#efcf8b',.5,.09,.017);}}
 const draggingBA=aiming?.id==='attack'&&aiming.dragged;
 const target=draggingBA?attackPreview(aiming.dir).target:combat.selectedTarget;
 if(aiming?.id==='attack'&&(draggingBA||aiming.started===combat.action&&!combat.action?.hit||!aiming.started&&!combat.action)){
  const radius=baRadius(player),lock=lockRadius(player),d=aiming.dir||facing(player.yaw),c=aiming.cancel?'#fa8174':'#e5c784';
  ring(player.x,player.z,radius,null,c,draggingBA?.38:.16,true);
  if(draggingBA){
   ring(player.x,player.z,lock,null,c,.32,true);
   const end=target||{x:player.x+d.x*lock,z:player.z+d.z*lock},y=GROUND_Y+.025,r=target?.hp>0?.66:.26;
   line([player.x,y,player.z],[end.x,y,end.z],c,.48,.025);
   // Four bracket corners: a ground-space reticle even with no target.
   for(const sx of [-1,1])for(const sz of [-1,1]){const x=end.x+sx*r,z=end.z+sz*r;line([x,y,z-sz*r*.45],[x,y,z],c,.95,.036);line([x,y,z],[x-sx*r*.45,y,z],c,.95,.036);}
  }
 }
 if(canLock(target)&&targetAlive(target)&&Math.hypot(target.x-player.x,target.z-player.z)<=lockRadius(player)+1e-8){
  const r=.55,y=(target.type==='vanguard'?2.15:1.95)+.14;
  ring(target.x,target.z,r,null,'#f5dba0');ring(target.x,target.z,r+.09,null,'#e5c78480',.8);line([target.x-.12,y+.12,target.z],[target.x,y,target.z],'#ffe5a0',1,.04);line([target.x+.12,y+.12,target.z],[target.x,y,target.z],'#ffe5a0',1,.04);
 }
 for(const f of combat.contacts||[]){const p=1-f.life/f.max,alpha=1-p;for(let i=0;i<9;i++){const a=i*Math.PI*2/9,r=.12+.48*p;line([f.x,f.y,f.z],[f.x+Math.cos(a)*r,f.y+.16+Math.sin(a*2)*.22,f.z+Math.sin(a)*r],'#ffe5a0',alpha,.025);}}
 for(const e of combat.enemies)if(e.hp>0&&e.mode==='parry')ring(e.x,e.z,.44,null,'#e6d4a0',.85);

 for(const f of combat.discharges){if(f.cinematic)continue;const p=1-f.life/f.max,rad=f.radius*(f.level===5?1-.85*p:.2+.8*p),c=f.color,alpha=Math.max(0,1-p);ring(f.x,f.z,rad,f.level===5?null:c+'30',c,alpha);ring(f.x,f.z,Math.max(.1,rad-.3),null,c+'90',alpha);if(f.level!==5)for(let i=0;i<12;i++){const a=i*Math.PI/6;line([f.x,.85,f.z],[f.x+Math.cos(a)*rad,.25+(1-p)*1.1,f.z+Math.sin(a)*rad],c,alpha,.025);}}
 const cinematic=combat.dischargeCinema;
 if(cinematic&&!combat.reflex)for(const b of cinematic.bursts){const q=burstSample(b,cinematic.elapsed);if(!q.active)continue;const loc=b.origin||b.source||player,style=b.dispel?{...LEVELS[b.level-1],radius:b.radius,color:'#efcf8b'}:LEVELS[b.level-1],collapse=b.level===5&&!b.dispel,color=style.color,pre=q.phase==='contract'||q.phase==='suspend',r=collapse?style.radius*(1-q.contract)*.85+.22:pre?style.radius*(1-q.contract)*.72+.28:.28+style.radius*q.eruption,alpha=q.fade*(pre?.8:1);
  ring(loc.x,loc.z,r,pre||collapse?null:color+'38',color,alpha);ring(loc.x,loc.z,Math.max(.06,r*.72),null,color+'a0',alpha);
  const count=12+b.level*6;for(let i=0;i<count;i++){const a=i*Math.PI*2/count+q.p*.65,dist=pre?r*(.85+(i%3)*.10):r*(.8+(i%4)*.1),y=.25+(i%5)*.24;spark(loc.x+Math.cos(a)*dist,y,loc.z+Math.sin(a)*dist,pre?a+Math.PI:a,color,alpha,pre?.12:.28*q.fade+.02,pre?.025:.043);}
 }
 for(const e of combat.enemies)if(e.mode==='dodge'&&e.attackDir)line([e.x-e.attackDir.x*.65,.65,e.z-e.attackDir.z*.65],[e.x,.65,e.z],'#b9eee0',.6,.05);
 if(aiming?.id==='stay'){
  const t=stayPreview?.(aiming.dragged?aiming.dir:null)?.target,c=aiming.cancel?'#fa8174':'#e5c784';ring(player.x,player.z,SKILLS.stay.range,null,c,.44,true);
  if(t){const y=GROUND_Y+.025,r=.58;line([player.x,y,player.z],[t.x,y,t.z],c,.45,.025);for(const sx of [-1,1])for(const sz of [-1,1]){const x=t.x+sx*r,z=t.z+sz*r;line([x,y,z-sz*r*.45],[x,y,z],c,.95,.036);line([x,y,z],[x-sx*r*.45,y,z],c,.95,.036);}}
 }
 if(aiming?.id==='makeWay')ring(player.x,player.z,SKILLS.makeWay.range,null,aiming.cancel?'#fa8174':'#e5c784',.42,true);
 if(aiming?.id==='dominance')ring(player.x,player.z,SKILLS.dominance.range,null,aiming.cancel?'#fa8174':'#e5c784',.42,true);
 if(aiming&&aiming.id!=='attack'&&aiming.id!=='stay'&&aiming.id!=='makeWay'&&aiming.id!=='dominance'&&aiming.id!=='witness'){const a=aiming,s=SKILLS[a.id],input=readInput(),d=a.dir||(a.id==='dodge'?screenDirection(input.x,input.y):aimDirection(a.id))||facing(player.yaw),c=a.cancel?'#fa8174':'#a8e1e8';if(s&&Number.isFinite(s.range)){ring(player.x,player.z,s.range,null,c+'80',1,true);shape(s,player.x,player.z,d,c+'30',c);}}
 // Physical proportions, brightening formation, and a restrained motion trail.
 function weapon(p,fade=1){
  const [x,y,z]=p.base,d=p.dir,px=d.z,pz=-d.x,w=WEAPON_DIMENSIONS[p.kind],k=p.scale,alpha=p.alpha*fade,c='#efc77c',edge='#fff0c1';
  if(alpha<=.001)return;
  const pitch=p.pitch||0,cp=Math.cos(pitch),sp=Math.sin(pitch);
  const cr=Math.cos(p.roll||0),sr=Math.sin(p.roll||0);
  const point=(forward,lateral=0,vertical=0)=>{
   const side=lateral*cr-vertical*sr,up=lateral*sr+vertical*cr;
   return [x+(d.x*(forward*cp-up*sp)+px*side)*k,y+(forward*sp+up*cp)*k,z+(d.z*(forward*cp-up*sp)+pz*side)*k];
  };
  const b=p.front??w.front,a=b-w.blade;
  const flow=p.front!=null||p.lane!=null;
  if(flow){
   line(point(-w.rear),point(b),'#ffad46',alpha*.14,.10*k);
   line(point(-w.rear),point(b),'#ffcc74',alpha*.34,.052*k);
  }
  if(w.shaft){
   line(point(-w.rear),point(a+.06),c,alpha,w.shaft*k);
   line(point(-w.rear),point(-w.rear+.10),edge,alpha,.038*k);
   line(point(a-.06),point(a+.02),edge,alpha,.042*k);
  }
  if(p.kind==='projectile'){
   // Short double-edged dagger with a defined crossguard and hilt.
   line(point(a,-.074),point(a,.074),edge,alpha,.023*k);
   line(point(-w.rear,-.024),point(-w.rear,.024),edge,alpha,.026*k);
  }
  if(p.kind==='montante'){
   const ricasso=.17,guard=0,heel=a+ricasso;
   polygon([point(heel,-w.width),point(b-.22,-w.width*.68),point(b,0),point(b-.22,w.width*.68),point(heel,w.width)],c+'c8',edge,alpha);
   polygon([point(heel,0,.026),point(b,0),point(heel,0,-.026)],c+'90',edge,alpha);
   polygon([point(a,-.027),point(heel,-.034),point(heel,.034),point(a,.027)],c+'a0',edge,alpha);
   line(point(heel,0,.026),point(b),edge,alpha,.010*k);
   for(const side of [-1,1]){line(point(guard),point(guard+.015,side*.12),c,alpha,.034*k);line(point(guard+.015,side*.12),point(guard+.055,side*.19),edge,alpha,.026*k);line(point(guard+.055,side*.19),point(guard+.09,side*.21),edge,alpha,.018*k);line(point(heel,side*.032),point(heel+.035,side*.083),edge,alpha,.022*k);line(point(guard+.03,side*.08),point(guard+.13,side*.06),c,alpha,.016*k);line(point(guard+.13,side*.06),point(guard+.03,0),c,alpha,.016*k);}
   for(let j=0;j<7;j++){const h=-.30+j*.044;line(point(h,-.021),point(h+.019,.021),edge,alpha*.65,.011*k);}
   polygon([point(-w.rear-.0,0),point(-w.rear+.035,-.047),point(-w.rear+.07,0),point(-w.rear+.035,.047)],c+'c8',edge,alpha);
  }else if(p.kind==='sabre'){
   // Curved edge and short crossguard, not a spear with a long head.
   polygon([point(a,-.045),point(a+.38,.055),point(a+.88,w.width),point(b,0),point(a+.85,-.03),point(a+.32,-.075)],c+'c8',edge,alpha);
   line(point(a,-.13),point(a,.13),edge,alpha,.035*k);
   line(point(a+.38,.055),point(a+.88,w.width),edge,alpha,.020*k);
  }else if(p.kind==='glaive'){
   const heel=point(a-.04),ridge=point(a+.14,-.012,.027),tip=point(b);
   const upper=point(a+.09,w.width*.84),lower=point(a+.135,-w.width*.92);
   polygon([heel,upper,point(b-.085,w.width*.62),tip,ridge],'#ffe19d',null,alpha);
   polygon([heel,ridge,tip,lower],'#dd8936',null,alpha);
   line(heel,lower,edge,alpha,.021*k);line(lower,tip,edge,alpha,.019*k);
   line(heel,ridge,edge,alpha,.014*k);line(ridge,tip,edge,alpha,.012*k);
   line(point(a+.04),point(a-.075,-.092),edge,alpha,.02*k);
  }else{
   const mid=a+(b-a)*.30;
   polygon([point(a,0),point(mid,w.width),point(b,0),point(mid,-w.width)],c+'c8',edge,alpha);
   polygon([point(a,0),point(mid,0,w.width*.55),point(b,0),point(mid,0,-w.width*.55)],c+'a0',edge,alpha);
   line(point(a),point(b),edge,alpha,.012*k);
  }
  if(flow){
   line(point(-w.rear),point(a),'#fff5cf',alpha,.011*k);
   for(const along of [a-.04,a])line(point(along,-.037),point(along,.037),edge,alpha,.016*k);
   // A tapered glint along the blade leaves its point sharp in profile.
   const glint=(p.trail>0?.045:.024)*k;
   line(point(b-.074),point(b-.014),'#fff8df',alpha*.44,glint);
   line(point(b-.039),point(b),edge,alpha,.010*k);
   line(point(-.06),point(.06),'#ffbd5a',alpha*.22,.17*k);
  }
  if(p.ready>0)line(point(a),point(b),'#fff4d5',alpha*p.ready,.038*k);
  if(p.trail>0)line(point(b-.55),point(b),c,alpha*p.trail,.045*k);
  // Deterministic converging/dispersing flecks: no per-frame random flicker.
  const f=p.formation||0;
  if(f>0)for(let i=0;i<5;i++){
   const h=i/4,along=lerp(-w.rear,b,h),q=(i%2?1:-1)*(.08+.18*f);
   line(point(along,q,.06*f),point(along+.045,q*.72,.025*f),edge,alpha*f*.8,.016);
  }
 }
 const lerp=(a,b,f)=>a+(b-a)*f;
 // The swept edge follows saved world-space tips, including vertical
 // follow-through. Subdivide the glow into an edge and a thin inner veil.
 function sweepTrail(attack,s,alpha){
  let outer=strikePoint(s),inner=null,thread=null;
  const inset=(p,d,r)=>[p[0]-d.x*r,p[1]+r*.12,p[2]-d.z*r];
  inner=inset(outer,s.dir,.78);thread=inset(outer,s.dir,.18);
  for(let i=attack.trail.length-1;i>=0;i--){
   const past=attack.trail[i],strength=1-(s.u-past.u)/.38;
   if(strength<=0)break;
   const tip=strikePoint(past);
   if(Math.hypot(tip[0]-outer[0],tip[2]-outer[2])<.003)continue;
   const heel=inset(tip,past.dir,.78*strength),rim=inset(tip,past.dir,.18*strength);
   const glow=alpha*strength;
   polygon([outer,tip,rim,thread],'#ffc364',null,.32*glow);
   polygon([thread,rim,heel,inner],'#efb15a',null,.145*glow);
   line(outer,tip,'#fff2cf',.94*glow,.026);
   line(thread,rim,'#ffdd96',.68*glow,.012);
   line(inner,heel,'#f9c470',.38*glow,.012);
   outer=tip;inner=heel;thread=rim;
  }
 }
 function drawAttack(attack,origin){
  const blades=manifestationVisuals(origin,attack);
  for(const p of blades)weapon(p);
  if(!blades.length)return;
  const u=bapProgress(attack),s=strikeSample(attack,origin,u);
  const alpha=Math.max(...blades.map(b=>b.alpha));
  if(!attack.hit||!s.active){
   // Draw the charge in towards the hand. The deterministic clock freezes
   // on hitstop, including in the software renderer.
   const [x,y,z]=blades[0].base;
   for(let i=0;i<8;i++){
    const t=(i*.618+attack.t*2.4)%1,r=.30*(1-t),angle=i*2.4+t*1.3;
    const dx=Math.cos(angle)*r,dz=Math.sin(angle)*r,dy=Math.sin(2*angle)*r;
    line([x+dx,y+dy,z+dz],[x+dx*.73,y+dy*.73,z+dz*.73],'#ffd587',alpha*Math.sin(t*Math.PI),.016);
   }
   return;
  }
  if(s.half){
   for(const p of blades){
    if(!p.alpha)continue;
    let last=p.base;
    const trail=attack.trail||[];
    for(let j=trail.length-1;j>=0;j--){
     const prev=trail[j],power=1-(u-prev.u)/.26;
     if(power<=0)break;
     const q=strikePoint(prev,p.lane);
     line(last,q,'#ffc46a',p.alpha*power*.32,.092*power);
     line(last,q,'#fff4d0',p.alpha*power,.023*power);
     last=q;
    }
   }
   // A fine pressure front marks the damaging gaps between the blades.
   let last=strikePoint(s,-1);
   for(let i=1;i<=8;i++){
    const point=strikePoint(s,i/4-1);
    if(!fanOccluded(attack,origin,point[0],point[2])&&!fanOccluded(attack,origin,last[0],last[2]))
     line(last,point,'#ffe5a0',.48*alpha,.019);
    last=point;
   }
  }else if(attack.trail)sweepTrail(attack,s,alpha);
  else{
   const tip=strikePoint(s),flash=Math.sin(Math.PI*u);
   for(let i=0;i<5;i++){
    const r=.065+.024*(i%3),side=r*Math.cos(i*2.4),h=r*Math.sin(i*2.4);
    const at=d=>[tip[0]+s.dir.z*side-s.dir.x*d,tip[1]+h,tip[2]-s.dir.x*side-s.dir.z*d];
    line(at(.20+.11*i),at(.79+.23*i),'#ffe5aa',.75*flash*alpha,.013);
   }
  }
 }
 drawAttack(combat.action,player);
 if(combat.fan&&combat.fan!==combat.action)drawAttack(combat.fan,combat.fan.origin);
 const fade=combat.manifestationFade;
 if(fade){const alpha=Math.min(1,fade.life/.65);for(const p of fade.poses)weapon({...p,formation:Math.max(p.formation,1-alpha)},alpha);}
 for(const p of stayWindupVisual(player,combat.action))weapon(p);
 for(const p of combat.javelins||[])weapon(javelinVisual(p));
 for(const e of combat.enemies){const p=pinnedVisual(e);if(p){weapon(p);ring(e.pin.x,e.pin.z,.62,null,'#efc77c',Math.min(1,e.pin.remaining/.22),true);}}
 const mw=combat.action;if(mw?.id==='makeWay'){
  const f=makeWayFrame(mw),o=f.origin;ring(o.x,o.z,f.radius,null,'#efc77c',.32*f.fade,true);
  for(const p of makeWayVisuals(mw))weapon(p);
  if(mw.t>=mw.windup&&mw.t<=mw.windup+mw.spec.sweep){for(const angle of f.angles){
   // Tapered annular slash ribbons, never a polygon or line from the center.
   const tail=Math.min(1.65,f.phase*Math.PI*2*(mw.spec.turns??2));
   if(tail<.001)continue;
   const point=(a,r)=>[o.x+Math.sin(a)*r,1.14,o.z+Math.cos(a)*r];
   for(let i=0;i<20;i++){const u=i/20,v=(i+1)/20,a=angle-tail+tail*u,b=angle-tail+tail*v,inner=u=>f.radius*(1-(.015+.475*Math.sin(u*Math.PI/2)));
    polygon([point(a,f.radius),point(b,f.radius),point(b,inner(v)),point(a,inner(u))],'#efc77c',null,.30*u);
    line(point(a,f.radius),point(b,f.radius),'#fff0c1',.78*u,.042);
   }
  }}
 }
 if(combat.witness){
  const a=combat.action;
  for(const p of witnessVisuals(player,combat.witness,a))weapon(p);
  if(a?.id==='dominance'&&a.t>0&&a.t<=dominanceCutEnd(a)+.08){
   // A narrow curved ribbon follows the actual blade along the 3D path,
   // including its vertical descent from the rear formation. No spokes.
   const cutEnd=dominanceCutEnd(a),end=Math.min(a.t,cutEnd),start=Math.max(0,end-.10),w=WEAPON_DIMENSIONS.montante,fade=1-Math.max(0,a.t-cutEnd)/.08;
   const frames=a.trail?.length?a.trail.filter(p=>p.t>=start-1e-8):Array.from({length:13},(_,j)=>({t:start+(end-start)*j/12,poses:witnessVisuals(player,combat.witness,a,start+(end-start)*j/12)}));
   for(let j=1;j<frames.length;j++){const p=frames[j-1],q=frames[j],u=Math.max(0,Math.min(1,(q.t-start)/Math.max(.001,end-start))),inner=w.front-.65*u;
    for(let i=0;i<4;i++){const old=p.poses[i],next=q.poses[i],tip=montantePoint(next,w.front),prior=montantePoint(old,w.front);polygon([prior,tip,montantePoint(next,inner),montantePoint(old,inner)],'#efcf8b',null,.25*u*fade);line(prior,tip,'#fff0bd',.65*u*fade,.025);}
   }
  }
 }
 if(combat.witnessEnd){const q=witnessCollapseProgress(combat);if(q<1){for(const [i,p] of combat.witnessEnd.poses.entries()){if(q<=0)weapon(p);else for(let j=0;j<8;j++){const a=i*1.57+j*.7,dist=q*(.6+j*.13),y=p.base[1]+q*(1.2-j*.08)-q*q*1.6;line([p.base[0]+Math.sin(a)*dist,y,p.base[2]+Math.cos(a)*dist],[p.base[0]+Math.sin(a)*dist+.12*Math.cos(a),y+.16,p.base[2]+Math.cos(a)*dist+.12*Math.sin(a)],'#f4d18c',(1-q)*.9,.035);}}}}
 const strike=combat.action;if(strike?.id==='attack'&&strike.riposte&&!strike.hit&&!(player.attackLock>0)){ring(player.x,player.z,.45,null,'#f5dba0',.8);}
 for(const f of combat.effects){const s=f.spec||(f.id==='attack'?attackSpec(f.stage):SKILLS[f.id]);shape(s,f.x,f.z,f.dir,s.color+'60',s.color,Math.max(0,f.life/f.max));}
 if(combat.action?.id==='focus'){const a=combat.action;ring(player.x,player.z,1,null,'#a8dbb9');ring(player.x,player.z,Math.max(.005,Math.min(1,(a.held||0)/a.duration)),'#a8dbb94a',null);}
 const trail=combat.reflexTrail;if(trail){const alpha=Math.max(0,trail.life/trail.max),end=[combat.action?.id==='reflex'?player.x:trail.x+trail.dir.x*trail.distance,.6,combat.action?.id==='reflex'?player.z:trail.z+trail.dir.z*trail.distance];for(let i=0;i<4;i++)line([trail.x,.35+i*.18,trail.z],end,'#b9eee0',alpha*(.35+i*.12),.03+i*.008);}
}
