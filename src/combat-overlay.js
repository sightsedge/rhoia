import { enemyAttack } from './instinct-math.js';
import {enemyType} from './enemy-types.js';
import {practitionerIndicator} from './practitioner.js';
import {cinemaSample,burstSample} from './fluidity.js';
import { projectPoint,textAnchor } from './presentation-math.js';
import { M } from './geometry.js';
import { cameraFrame,perspectiveMatrix } from './control-math.js';
import { player } from './player.js';
import { attackSpec } from './swordsmanship.js';
import { SKILLS } from './skills.js';
import { combat,aimDirection,enemyStrikeOrigin,attackPreview } from './combat.js';
import { aiming } from './skill-input.js';
import { LEVELS } from './strain-config.js';
import { facing,screenDirection,strainLevel } from './combat-math.js';
import { readInput } from './input.js';
const canvas=document.querySelector('#combatOverlay'),ctx=canvas.getContext('2d');
let w=0,h=0,vp;
function project(x,y,z){return projectPoint(vp,x,y,z,w,h);}
function polygon(points,fill,stroke,dash=[]){
 const pp=points.map(p=>project(...p));if(pp.some(p=>!p))return;
 ctx.beginPath();ctx.moveTo(...pp[0]);for(let i=1;i<pp.length;i++)ctx.lineTo(...pp[i]);ctx.closePath();
 if(fill){ctx.fillStyle=fill;ctx.fill();}
 if(stroke){ctx.setLineDash(dash);ctx.strokeStyle=stroke;ctx.lineWidth=1.5;ctx.stroke();ctx.setLineDash([]);}
}
function ring(x,z,r,fill,stroke,dash=[]){const pts=[];for(let i=0;i<40;i++){const a=i*Math.PI/20;pts.push([x+Math.cos(a)*r,.075,z+Math.sin(a)*r]);}polygon(pts,fill,stroke,dash);}
function shape(s,x,z,d,fill,stroke){
 const y=.09;
 if(s.shape==='corridor'){
  const a=s.radius,l=s.range,px=d.z*a,pz=-d.x*a,pts=[[x+px,y,z+pz],[x+d.x*Math.sqrt(l*l-a*a)+px,y,z+d.z*Math.sqrt(l*l-a*a)+pz]];
  const angle=Math.atan2(d.z,d.x),edge=Math.asin(a/l);
  for(let i=0;i<=12;i++){const q=angle-edge+2*edge*i/12;pts.push([x+l*Math.cos(q),y,z+l*Math.sin(q)]);}
  pts.push([x-px,y,z-pz]);polygon(pts,fill,stroke);
 }else if(s.shape==='line'){const a=s.width/2,l=s.range,px=d.z*a,pz=-d.x*a;polygon([[x+px,y,z+pz],[x+d.x*l+px,y,z+d.z*l+pz],[x+d.x*l-px,y,z+d.z*l-pz],[x-px,y,z-pz]],fill,stroke);}
 else if(s.shape==='cone'){const a=Math.atan2(d.z,d.x),pts=[[x,y,z]];for(let i=0;i<=28;i++){const q=a-s.angle/2+s.angle*i/28;pts.push([x+Math.cos(q)*s.range,y,z+Math.sin(q)*s.range]);}polygon(pts,fill,stroke);}
 else ring(x,z,1.15,fill,stroke);
}
function onScreen(p){return p&&p[0]>=0&&p[0]<=w&&p[1]>=0&&p[1]<=h;}
function writeText(s,x,y,color,font,alpha=1){
 ctx.globalAlpha=alpha;ctx.textAlign='center';ctx.textBaseline='bottom';ctx.font=font;ctx.lineJoin='round';ctx.strokeStyle='#111915';ctx.lineWidth=3;ctx.strokeText(s,x,y);ctx.fillStyle=color;ctx.fillText(s,x,y);ctx.globalAlpha=1;
}
function drawDamage(t,x,y,size){
 const alpha=Math.min(1,t.life/.2),font='bold '+size+'px system-ui',r=size*.35;
 ctx.save();ctx.globalAlpha=alpha;ctx.font=font;const width=ctx.measureText(t.value).width,ix=x-width/2-r-2,iy=y-size*.44;
 ctx.lineJoin='round';ctx.lineCap='round';ctx.beginPath();
 if(t.kind==='strain'){ctx.moveTo(ix,iy-r);ctx.lineTo(ix+r,iy);ctx.lineTo(ix,iy+r);ctx.lineTo(ix-r,iy);ctx.closePath();}
 else {ctx.moveTo(ix-r*.65,iy+r*.85);ctx.lineTo(ix+r*.85,iy-r*.90);ctx.lineTo(ix+r*.75,iy-r*.20);ctx.lineTo(ix-r*.15,iy+r*.65);ctx.moveTo(ix-r*.9,iy+r*.20);ctx.lineTo(ix+r*.25,iy+r*.95);}
 ctx.strokeStyle='#111915';ctx.lineWidth=3.5;ctx.stroke();ctx.strokeStyle=t.color;ctx.lineWidth=1.5;ctx.stroke();ctx.restore();
 writeText(t.value,x+r+1,y,t.color,font,alpha);
}
function drawPractitionerDiamond(e,x,y){
 const state=practitionerIndicator(e),style=LEVELS[state.level-1],r=Math.max(12,Math.min(18,h*.046)),cy=y-r-3,c=state.collapsed?'#d57e72':style.color;
 const path=()=>{ctx.beginPath();ctx.moveTo(x,cy-r);ctx.lineTo(x+r,cy);ctx.lineTo(x,cy+r);ctx.lineTo(x-r,cy);ctx.closePath();};
 ctx.save();ctx.globalAlpha=Math.hypot(e.x-player.x,e.z-player.z)>6?.58:1;
 path();ctx.fillStyle='#18221ee8';ctx.fill();ctx.strokeStyle=c;ctx.lineWidth=1.3;ctx.stroke();
 if(state.collapsed){
  ctx.save();path();ctx.clip();ctx.fillStyle='#a54f49';ctx.fillRect(x-r,cy+r-2*r*state.progress,2*r,2*r*state.progress);ctx.restore();
  ctx.strokeStyle='#edb1a2';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x-3,cy-r+3);ctx.lineTo(x+2,cy-4);ctx.lineTo(x-2,cy+1);ctx.lineTo(x+4,cy+r-4);ctx.stroke();
  ctx.fillStyle='#f7ddd1';ctx.font='bold 8px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('HP',x,cy);
 }else{
  const points=[[x,cy-r],[x+r,cy],[x,cy+r],[x-r,cy],[x,cy-r]],p=state.progress*4;
  ctx.beginPath();ctx.moveTo(...points[0]);for(let i=0;i<4;i++){const f=Math.max(0,Math.min(1,p-i));if(f<=0)break;ctx.lineTo(points[i][0]+(points[i+1][0]-points[i][0])*f,points[i][1]+(points[i+1][1]-points[i][1])*f);}
  ctx.strokeStyle='#f0e2ba';ctx.lineWidth=2.5;ctx.stroke();ctx.fillStyle=c;ctx.font='bold '+Math.round(r*.86)+'px Georgia';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(style.roman,x,cy);
  if(state.level>=3){ctx.globalAlpha*=.25+.25*Math.sin((e.walkPhase+e.v.strain)*.8)**2;path();ctx.strokeStyle=c;ctx.lineWidth=4;ctx.stroke();}
 }
 ctx.restore();
 if(state.focus!==null){ctx.strokeStyle='#a8dbb9';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,cy,r+5,-Math.PI/2,-Math.PI/2+Math.PI*2*state.focus);ctx.stroke();}
 return r*2+12;
}
function drawActorText(characterHeight=()=>undefined){
 const actors=[player,...combat.enemies];
 const size=Math.max(11,Math.min(15,h*.036)),lineHeight=size+3;
 for(const actor of actors){
  const isPlayer=actor===player,alive=isPlayer?!combat.v.dead:actor.hp>0,head=characterHeight(actor)??(isPlayer?1.62:enemyType(actor).head);
  const anchor=project(actor.x,head,actor.z);if(!onScreen(anchor))continue;
  const [x,y]=anchor,diamond=!isPlayer&&alive&&!!actor.v,bar=(!isPlayer&&alive&&!diamond);let gap=bar?(actor.type==='swordsman'?17:29):7;
  if(diamond)gap=drawPractitionerDiamond(actor,x,y);
  if(bar){ctx.fillStyle='#191715';ctx.fillRect(x-19,y-7,38,5);ctx.fillStyle=actor.stagger>0?'#d9c6a1':'#cb796a';ctx.fillRect(x-18,y-6,36*actor.hp/actor.maxHP,3);if(actor.type!=='swordsman')writeText(enemyType(actor).label.toUpperCase(),x,y-12,'#c7bca4','600 8px system-ui',.85);}
  const numbers=combat.texts.filter(t=>t.target===actor).slice(-4);
  let top=gap;
  for(let i=0;i<numbers.length;i++){
   const t=numbers[i],a=textAnchor(t),p=project(a.x,head,a.z);if(!p)continue;
   const progress=1-Math.min(1,t.life/.75),rise=t.kind==='hp'?22*(1-Math.pow(1-progress,3)):t.kind==='strain'?15*progress:15*progress,dy=gap+i*lineHeight+rise;
   if(t.kind)drawDamage(t,p[0],p[1]-dy,size);else writeText(t.value,p[0],p[1]-dy,t.color,'bold '+size+'px system-ui',Math.min(1,t.life/.2));
   top=Math.max(top,dy+lineHeight);
  }
  const speech=isPlayer?combat.speech:actor.speech;
  if(alive&&speech&&speech.life>0){
   const words=('“'+speech.text+'”').split(' '),lines=[];let line='';
   ctx.font='italic '+size+'px Georgia,serif';
   const maxWidth=Math.min(180,w*.32);
   for(const word of words){const next=line?line+' '+word:word;if(line&&ctx.measureText(next).width>maxWidth){lines.push(line);line=word;}else line=next;}if(line)lines.push(line);
   const bottom=y-top-5;
   lines.forEach((line,i)=>writeText(line,x,bottom-(lines.length-1-i)*lineHeight,isPlayer?'#f1dfba':'#f2d1c5','italic '+size+'px Georgia,serif',Math.min(1,speech.life/.25)));
  }
 }
}
export function drawOverlay(cam,software=false,elapsed=0,characterHeight=()=>undefined){
 const dpr=Math.min(window.devicePixelRatio||1,1.5),nw=canvas.clientWidth,nh=canvas.clientHeight;
 if(w!==nw||h!==nh||canvas.width!==Math.round(nw*dpr)){w=nw;h=nh;canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
 const f=cameraFrame(cam,w/Math.max(1,h));vp=M.mul(software?M.ortho(f.halfHeight*f.aspect,f.halfHeight):perspectiveMatrix(f.fov,f.aspect),M.view(f.eye,f.target));
 for(const e of combat.enemies){if(e.hp<=0)continue;if(e.mode==='windup'){const a=enemyAttack(e),s={...a,shape:a.shape||'cone'},d=e.attackDir||facing(e.yaw),fill=e.special?'#e9b66535':'#dc695b36',stroke=e.special?'#f0c581':'#ec8b78';const origin=enemyStrikeOrigin(e);shape(s,origin.x,origin.z,d,fill,stroke);shape({...s,range:Math.max(s.shape==='corridor'?s.radius+.01:.05,a.range*Math.max(.05,1-e.timer/a.windup))},origin.x,origin.z,d,e.special?'#f2c27465':'#e36d5750',null);}}
 for(const e of combat.enemies){if(!e.v||e.hp<=0)continue;const l=strainLevel(e.v),style=LEVELS[l-1];if(l>1&&l<5){ring(e.x,e.z,.64+l*.12,style.color+'15',style.color+'80');for(let i=0;i<l*5;i++){const a=i*Math.PI*2/(l*5)+elapsed*(.5+l*.19),r=.52+.14*l,p=project(e.x+Math.cos(a)*r,.25+(i%4)*.32,e.z+Math.sin(a)*r);if(p){ctx.globalAlpha=.55;ctx.strokeStyle=style.color;ctx.beginPath();ctx.moveTo(p[0],p[1]);ctx.lineTo(p[0]+Math.cos(a)*5,p[1]-5);ctx.stroke();ctx.globalAlpha=1;}}}if(e.mode==='focus'){ring(e.x,e.z,1,null,'#a8dbb9');ring(e.x,e.z,Math.max(.05,1-e.timer/e.focusDuration),'#a8dbb94a',null);}}
 const level=strainLevel(combat.v),style=LEVELS[level-1],time=elapsed;
 if(level>1&&level<5){
  ring(player.x,player.z,.64+level*.12,style.color+'15',style.color+'80');
  const count=level*5;
  for(let i=0;i<count;i++){const a=i*Math.PI*2/count+time*(.5+level*.19),radius=.52+.14*level+.09*Math.sin(time*(2+level)+i),y=.25+(i%4)*.32+.13*Math.sin(time*4+i),p=project(player.x+Math.cos(a)*radius,y,player.z+Math.sin(a)*radius);if(!p)continue;ctx.strokeStyle=style.color;ctx.globalAlpha=.38+level*.10;ctx.lineWidth=level===4?1.8:1;ctx.beginPath();ctx.moveTo(p[0],p[1]);ctx.lineTo(p[0]+Math.cos(a)*(2+level),p[1]-3-level);ctx.stroke();ctx.globalAlpha=1;}
 }
 for(const f of combat.discharges){
  if(f.cinematic)continue;
  const p=1-f.life/f.max,rad=f.radius*(f.level===5?1-.85*p:.2+.8*p),c=f.color;ctx.globalAlpha=Math.max(0,1-p);
  ring(f.x,f.z,rad,f.level===5?null:c+'30',c);ring(f.x,f.z,Math.max(.1,rad-.3),null,c+'90');
  const center=project(f.x,.85,f.z);if(center&&f.level!==5){for(let i=0;i<12;i++){const a=i*Math.PI/6,tip=project(f.x+Math.cos(a)*rad,.25+(1-p)*1.1,f.z+Math.sin(a)*rad);if(!tip)continue;ctx.strokeStyle=c;ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(...center);ctx.lineTo(...tip);ctx.stroke();}}
  ctx.globalAlpha=1;
 }
 const cinematic=combat.dischargeCinema;
 if(cinematic&&!combat.reflex){
  const s=cinemaSample(cinematic),source=cinematic.source||player,center=project(source.x,.7,source.z);
  if(center){
   const vignette=ctx.createRadialGradient(center[0],center[1],Math.max(10,h*.13),center[0],center[1],Math.max(w,h)*.70);vignette.addColorStop(0,'transparent');vignette.addColorStop(1,cinematic.level===5?'#070a08ef':'#101710d0');ctx.globalAlpha=s.energy*.85;ctx.fillStyle=vignette;ctx.fillRect(0,0,w,h);ctx.globalAlpha=1;
  }
  for(const b of cinematic.bursts){
   const q=burstSample(b,cinematic.elapsed);if(!q.active)continue;
   const loc=b.origin||b.source||player,style=LEVELS[b.level-1],collapse=b.level===5,color=style.color,pre=q.phase==='contract'||q.phase==='suspend',r=collapse?style.radius*(1-q.contract)*.85+.22:pre?style.radius*(1-q.contract)*.72+.28:.28+style.radius*q.eruption;
   ctx.globalAlpha=q.fade*(pre?.8:1);
   ring(loc.x,loc.z,r,pre||collapse?null:color+'38',color);
   ring(loc.x,loc.z,Math.max(.06,r*.72),null,color+'a0');
   const point=project(loc.x,.85,loc.z);
   if(point){const count=12+b.level*6;for(let i=0;i<count;i++){const a=i*Math.PI*2/count+q.p*.65,dist=pre?r*(.85+(i%3)*.10):r*(.8+(i%4)*.1),pos=project(loc.x+Math.cos(a)*dist,.25+(i%5)*.24,loc.z+Math.sin(a)*dist);if(!pos)continue;ctx.strokeStyle=color;ctx.lineWidth=pre?1.4:2.2;ctx.beginPath();ctx.moveTo(pos[0],pos[1]);ctx.lineTo(pos[0]+Math.cos(a)*(pre?-5:13*q.fade),pos[1]+Math.sin(a)*(pre?-5:13*q.fade));ctx.stroke();}}
   ctx.globalAlpha=1;
  }
  const bar=Math.min(h*.085,34)*s.energy;ctx.fillStyle='#0a100dee';ctx.fillRect(0,0,w,bar);ctx.fillRect(0,h-bar,w,bar);
  const title=cinematic.bursts.findLast(b=>b.start<=cinematic.elapsed);
  if(title&&bar>10){ctx.fillStyle=LEVELS[title.level-1].color;ctx.font='600 '+Math.max(9,Math.min(12,h*.03))+'px Georgia';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(title.level===5?'ARNAGA COLLAPSE':'STRAIN '+LEVELS[title.level-1].roman+' · DISCHARGE',w/2,h-bar/2);}
 }
 for(const e of combat.enemies){if(e.mode==='dodge'&&e.attackDir){const p=project(e.x,.65,e.z),q=project(e.x-e.attackDir.x*.65,.65,e.z-e.attackDir.z*.65);if(p&&q){ctx.globalAlpha=.6;ctx.strokeStyle='#b9eee0';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(...q);ctx.lineTo(...p);ctx.stroke();ctx.globalAlpha=1;}}}
 if(aiming){
  const a=aiming,preview=a.id==='attack'?attackPreview(a.dragged?a.dir:null,a.stage):null,s=preview?attackSpec(a.stage):SKILLS[a.id],d=preview?preview.dir:a.dir||(a.id==='dodge'?screenDirection(readInput().x,readInput().y)||facing(player.yaw):aimDirection(a.id));const c=a.cancel?'#fa8174':preview?'#f2d4a0':'#a8e1e8';
  ring(player.x,player.z,s.range,null,c+'80',[4,5]);shape(s,player.x,player.z,d,c+'30',c);
 }
 const strike=combat.action;
 if(strike?.id==='attack'&&!strike.hit){
  const s=attackSpec(strike.combo);shape(s,strike.origin.x,strike.origin.z,strike.dir,'#f4e5c316','#e6cca1a0');
 }
 for(const f of combat.effects){ctx.globalAlpha=Math.max(0,f.life/f.max);const s=f.spec||(f.id==='attack'?attackSpec(f.stage):SKILLS[f.id]);shape(s,f.x,f.z,f.dir,s.color+'60',s.color);ctx.globalAlpha=1;}
 if(combat.action?.id==='focus'){const a=combat.action;ring(player.x,player.z,1.0,null,'#a8dbb9');ring(player.x,player.z,1.0*Math.min(1,a.t/a.duration),'#a8dbb94a',null);}
 const trail=combat.reflexTrail;if(trail){const alpha=Math.max(0,trail.life/trail.max),end=project(combat.action?.id==='reflex'?player.x:trail.x+trail.dir.x*trail.distance,.6,combat.action?.id==='reflex'?player.z:trail.z+trail.dir.z*trail.distance);if(end){for(let i=0;i<4;i++){const p=project(trail.x,.35+i*.18,trail.z);if(!p)continue;ctx.globalAlpha=alpha*(.35+i*.12);ctx.strokeStyle='#b9eee0';ctx.lineWidth=2+i*.5;ctx.beginPath();ctx.moveTo(...p);ctx.lineTo(...end);ctx.stroke();}ctx.globalAlpha=1;}}
 drawActorText(characterHeight);
}
