import {drawLogistics} from './logistics-overlay.js';
import {hostileToPlayer} from './combatants.js';
import {witnessLift} from './witness.js';
import {enemyType} from './enemy-types.js';
import {practitionerIndicator} from './practitioner.js';
import {cinemaSample} from './fluidity.js';
import { projectPoint,textAnchor } from './presentation-math.js';
import { M } from './geometry.js';
import { cameraFrame,perspectiveMatrix } from './control-math.js';
import { player } from './player.js';
import { combat,aimDirection,enemyStrikeOrigin,stayPreview } from './combat.js';
import { aiming } from './skill-input.js';
import { LEVELS } from './strain-config.js';
import { readInput } from './input.js';
import {pickEnemy} from './target-input.js';
import {emitWorldEffects} from './world-effects.js';
const canvas=document.querySelector('#combatOverlay'),ctx=canvas.getContext('2d');
let w=0,h=0,vp,headHeight;
function project(x,y,z){return projectPoint(vp,x,y,z,w,h);}
export function battlefieldTarget(clientX,clientY){
 if(!vp||!w||!h)return null;
 const rect=canvas.getBoundingClientRect();
 if(!rect.width||!rect.height)return null;
 return pickEnemy((clientX-rect.left)*w/rect.width,(clientY-rect.top)*h/rect.height,
   combat.enemies,project,headHeight,h);
}
const overlaySink={
 polygon(points,fill,stroke,alpha=1,dash=false){const pp=points.map(p=>project(...p));if(pp.some(p=>!p))return;ctx.globalAlpha=alpha;ctx.beginPath();ctx.moveTo(...pp[0]);for(let i=1;i<pp.length;i++)ctx.lineTo(...pp[i]);ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.setLineDash(dash?[4,5]:[]);ctx.strokeStyle=stroke;ctx.lineWidth=1.5;ctx.stroke();ctx.setLineDash([]);}ctx.globalAlpha=1;},
 line(a,b,color,alpha=1,width=.025){const p=project(...a),q=project(...b);if(!p||!q)return;ctx.globalAlpha=alpha;ctx.strokeStyle=color;ctx.lineWidth=Math.max(1,width*h/12);ctx.beginPath();ctx.moveTo(...p);ctx.lineTo(...q);ctx.stroke();ctx.globalAlpha=1;}
};
export function drawWorldEffects(sink,elapsed){emitWorldEffects(sink,{combat,player,aiming,elapsed,readInput,stayPreview,aimDirection,enemyStrikeOrigin});}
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
// Gold chevrons hug the existing bar or diamond, above the weapon trails.
function drawLock(x,y,diamond){
 const r=diamond?Math.max(12,Math.min(18,h*.046)):19;
 const cy=Math.max(9,y-(diamond?r+3:5));
 ctx.save();ctx.lineJoin='round';ctx.lineCap='round';ctx.beginPath();
 for(const side of [-1,1]){
  const edge=x+side*(r+4);
  ctx.moveTo(edge+side*5,cy-5);ctx.lineTo(edge,cy);ctx.lineTo(edge+side*5,cy+5);
 }
 ctx.lineWidth=4;ctx.strokeStyle='#14201bea';ctx.stroke();
 ctx.lineWidth=2;ctx.strokeStyle='#ffda82';ctx.stroke();ctx.restore();
}
function drawActorText(characterHeight=()=>undefined){
 const actors=[player,...combat.enemies];
 const size=Math.max(11,Math.min(15,h*.036)),lineHeight=size+3;
 for(const actor of actors){
  const isPlayer=actor===player,alive=isPlayer?!combat.v.dead:actor.hp>0,head=characterHeight(actor)??(isPlayer?1.62+witnessLift(combat):enemyType(actor).head);
  const anchor=project(actor.x,head,actor.z);
  const selected=!isPlayer&&alive&&actor===combat.selectedTarget;
  if(!onScreen(anchor)){
   // The body can still be visible with its nameplate above the viewport.
   if(selected&&anchor?.[1]<0&&onScreen(project(actor.x,0,actor.z)))drawLock(anchor[0],0,!!actor.v);
   continue;
  }
  const [x,y]=anchor,diamond=!isPlayer&&alive&&!!actor.v,bar=(!isPlayer&&alive&&!diamond);let gap=bar?(actor.type==='swordsman'?17:29):7;
  if(diamond){
   gap=drawPractitionerDiamond(actor,x,y);
   if(!hostileToPlayer(actor)){
    writeText('ALLY',x,y-gap,'#91d8de','600 8px system-ui');
    gap+=12;
   }
  }
  if(bar){
   const friendly=!hostileToPlayer(actor),color=friendly?'#91d8de':'#c7bca4';
   ctx.fillStyle='#191715';ctx.fillRect(x-19,y-7,38,5);
   ctx.fillStyle=friendly?'#67bcbe':actor.stagger>0?'#d9c6a1':'#cb796a';
   ctx.fillRect(x-18,y-6,36*actor.hp/actor.maxHP,3);
   const label=friendly?'ALLY':actor.mode==='reload'?'RELOADING':actor.intent==='ready'?'AIMING':
    actor.type!=='swordsman'?enemyType(actor).label.toUpperCase():'';
   if(label){writeText(label,x,y-12,color,'600 8px system-ui');gap=29;}
  }
  if(selected)drawLock(x,y,diamond);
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
export function drawOverlay(cam,software=false,elapsed=0,characterHeight=()=>undefined,worldSpace=false){
 headHeight=characterHeight;
 const dpr=Math.min(window.devicePixelRatio||1,1.5),nw=canvas.clientWidth,nh=canvas.clientHeight;
 if(w!==nw||h!==nh||canvas.width!==Math.round(nw*dpr)){w=nw;h=nh;canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
 const f=cameraFrame(cam,w/Math.max(1,h));vp=M.mul(software?M.ortho(f.halfHeight*f.aspect,f.halfHeight):perspectiveMatrix(f.fov,f.aspect),M.view(f.eye,f.target));
 if(!worldSpace)drawWorldEffects(overlaySink,elapsed);
 const cinematic=combat.dischargeCinema;
 if(cinematic&&!combat.reflex){
  const s=cinemaSample(cinematic),source=cinematic.source||player,center=project(source.x,.7,source.z);
  if(center){
   const vignette=ctx.createRadialGradient(center[0],center[1],Math.max(10,h*.13),center[0],center[1],Math.max(w,h)*.70);vignette.addColorStop(0,'transparent');vignette.addColorStop(1,cinematic.level===5?'#070a08ef':'#101710d0');ctx.globalAlpha=s.energy*.85;ctx.fillStyle=vignette;ctx.fillRect(0,0,w,h);ctx.globalAlpha=1;
  }
  const bar=Math.min(h*.085,34)*s.energy;ctx.fillStyle='#0a100dee';ctx.fillRect(0,0,w,bar);ctx.fillRect(0,h-bar,w,bar);
  const title=cinematic.bursts.findLast(b=>b.start<=cinematic.elapsed);
  if(title&&bar>10){ctx.fillStyle=LEVELS[title.level-1].color;ctx.font='600 '+Math.max(9,Math.min(12,h*.03))+'px Georgia';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(title.level===5?'ARNAGA COLLAPSE':'STRAIN '+LEVELS[title.level-1].roman+' · DISCHARGE',w/2,h-bar/2);}
 }
 if(!combat.logistics||cam.survey<=.55)drawActorText(characterHeight);
 if(combat.logistics&&(combat.logistics.result||combat.v.dead||!combat.reflex&&!combat.recovery&&!cinematic))
  drawLogistics(ctx,combat,player,project,w,h,cam.survey);
}
