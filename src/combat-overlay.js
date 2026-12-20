import { M } from './geometry.js';
import { cameraFrame,perspectiveMatrix } from './control-math.js';
import { player } from './player.js';
import { SKILLS } from './skills.js';
import { combat,aimDirection } from './combat.js';
import { aiming } from './skill-input.js';
import { facing,screenDirection } from './combat-math.js';
import { readInput } from './input.js';
const canvas=document.querySelector('#combatOverlay'),ctx=canvas.getContext('2d');
let w=0,h=0,vp;
function project(x,y,z){
 const m=vp,xx=m[0]*x+m[4]*y+m[8]*z+m[12],yy=m[1]*x+m[5]*y+m[9]*z+m[13],ww=m[3]*x+m[7]*y+m[11]*z+m[15];
 return ww>0?[(1+xx/ww)*w/2,(1-yy/ww)*h/2]:null;
}
function polygon(points,fill,stroke,dash=[]){
 const pp=points.map(p=>project(...p));if(pp.some(p=>!p))return;
 ctx.beginPath();ctx.moveTo(...pp[0]);for(let i=1;i<pp.length;i++)ctx.lineTo(...pp[i]);ctx.closePath();
 if(fill){ctx.fillStyle=fill;ctx.fill();}
 if(stroke){ctx.setLineDash(dash);ctx.strokeStyle=stroke;ctx.lineWidth=1.5;ctx.stroke();ctx.setLineDash([]);}
}
function ring(x,z,r,fill,stroke,dash=[]){const pts=[];for(let i=0;i<40;i++){const a=i*Math.PI/20;pts.push([x+Math.cos(a)*r,.075,z+Math.sin(a)*r]);}polygon(pts,fill,stroke,dash);}
function shape(s,x,z,d,fill,stroke){
 const y=.09;
 if(s.shape==='line'){const a=s.width/2,l=s.range,px=d.z*a,pz=-d.x*a;polygon([[x+px,y,z+pz],[x+d.x*l+px,y,z+d.z*l+pz],[x+d.x*l-px,y,z+d.z*l-pz],[x-px,y,z-pz]],fill,stroke);}
 else if(s.shape==='cone'){const a=Math.atan2(d.z,d.x),pts=[[x,y,z]];for(let i=0;i<=28;i++){const q=a-s.angle/2+s.angle*i/28;pts.push([x+Math.cos(q)*s.range,y,z+Math.sin(q)*s.range]);}polygon(pts,fill,stroke);}
 else ring(x,z,1.15,fill,stroke);
}
export function drawOverlay(cam,software=false){
 const dpr=Math.min(window.devicePixelRatio||1,1.5),nw=canvas.clientWidth,nh=canvas.clientHeight;
 if(w!==nw||h!==nh||canvas.width!==Math.round(nw*dpr)){w=nw;h=nh;canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
 const f=cameraFrame(cam,w/Math.max(1,h));vp=M.mul(software?M.ortho(f.halfHeight*f.aspect,f.halfHeight):perspectiveMatrix(f.fov,f.aspect),M.view(f.eye,f.target));
 for(const e of combat.enemies){if(e.hp<=0)continue;if(e.mode==='windup'){ring(e.x,e.z,1.65,'#dc695b36','#ec8b78');ring(e.x,e.z,1.65*Math.max(.05,1-e.timer/.72),'#e36d5750',null);}}
 if(aiming){const a=aiming,s=SKILLS[a.id],d=a.dir||(a.id==='dodge'?screenDirection(readInput().x,readInput().y)||facing(player.yaw):aimDirection(a.id));const c=a.cancel?'#fa8174':'#a8e1e8';
 ring(player.x,player.z,s.range,null,c+'80',[4,5]);shape(s,player.x,player.z,d,c+'30',c);}
 for(const f of combat.effects){ctx.globalAlpha=Math.max(0,f.life/f.max);const s=SKILLS[f.id];shape(s,f.x,f.z,f.dir,s.color+'60',s.color);ctx.globalAlpha=1;}
 if(combat.action?.id==='focus'){const a=combat.action;ring(player.x,player.z,1.0,null,'#a8dbb9');ring(player.x,player.z,1.0*Math.min(1,a.t/a.duration),'#a8dbb94a',null);}
 for(const e of combat.enemies){if(e.hp<=0)continue;const p=project(e.x,1.7,e.z);if(!p)continue;const [x,y]=p;ctx.fillStyle='#191715';ctx.fillRect(x-19,y,38,5);ctx.fillStyle=e.stagger>0?'#d9c6a1':'#cb796a';ctx.fillRect(x-18,y+1,36*e.hp/e.maxHP,3);}
 for(const t of combat.texts){const p=project(t.x,1.8+(1-t.life/.75)*.65,t.z);if(!p)continue;ctx.globalAlpha=Math.min(1,t.life/.2);ctx.font='bold 14px system-ui';ctx.textAlign='center';ctx.strokeStyle='#191715';ctx.lineWidth=3;ctx.strokeText(t.value,...p);ctx.fillStyle=t.color;ctx.fillText(t.value,...p);ctx.globalAlpha=1;}
}
