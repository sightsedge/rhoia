import { player, updatePlayer } from './player.js';
import { valid, obj } from './world.js';
import { SKILLS } from './skills.js';
import { screenDirection,facing,shapeHit,sweptMove,newVitals,addStrain,takeDamage,recover,tickVitals,canStart,skillTarget } from './combat-math.js';
export const combat={v:newVitals(),cooldowns:{},action:null,enemies:[],effects:[],texts:[],wave:1,kills:0,nextWave:0,combo:0,comboTimer:0,hitstop:0,message:'',messageTime:0,grace:2};
const spawns=[[-6,-4],[6,4],[-5,5],[7,-5],[0,-6],[0,6]];
function spawnWave(){
 combat.enemies=spawns.slice(0,Math.min(6,combat.wave+2)).map(([x,z],i)=>({x,z,id:i,yaw:0,hp:70+10*(combat.wave-1),maxHP:70+10*(combat.wave-1),mode:'chase',timer:0,flash:0,stagger:0,attackCD:.5+i*.2}));
 combat.nextWave=0;combat.grace=1.8;
}
export function resetCombat(){
 Object.assign(combat,{v:newVitals(),cooldowns:Object.fromEntries(Object.keys(SKILLS).map(k=>[k,0])),action:null,enemies:[],effects:[],texts:[],wave:1,kills:0,nextWave:0,combo:0,comboTimer:0,hitstop:0,message:'',messageTime:0,grace:2});spawnWave();
}
function message(s){combat.message=s;combat.messageTime=1.7;}
function clear(x,z,tx,tz){const dx=tx-x,dz=tz-z,d=Math.hypot(dx,dz),n=Math.ceil(d/.2);for(let i=1;i<n;i++)if(!valid(x+dx*i/n,z+dz*i/n,.03))return false;return true;}
export function aimDirection(id){return skillTarget(SKILLS[id],player,combat.enemies,clear);}
export function available(id){return canStart(combat.v,SKILLS[id],combat.cooldowns[id]||0,combat.action!==null);}
function setFacing(dir){player.yaw=Math.atan2(dir.x,dir.z);}
function effect(id,x,z,dir){combat.effects.push({id,x,z,dir,life:.27,max:.27});}
function impact(a){
 const s=SKILLS[a.id],v=combat.v;
 if(a.id==='focus'){recover(v);message('REFOCUSED');effect(a.id,player.x,player.z,a.dir);return;}
 if(a.id==='dodge')return;
 // Indicator measures the full strike from cast origin, not from the lunge endpoint.
 const origin=a.origin;
 if(s.lunge){player.distance+=sweptMove(player,a.dir,s.lunge,valid);}
 effect(a.id,origin.x,origin.z,a.dir);
 let count=0;
 for(const e of combat.enemies){
  if(e.hp<=0||!shapeHit(s,origin.x,origin.z,a.dir,e.x,e.z,.30)||!clear(origin.x,origin.z,e.x,e.z))continue;
  let damage=s.damage+(a.id==='attack'?([0,4,10][a.combo-1]||0):0);
  e.hp=Math.max(0,e.hp-damage);e.flash=.18;e.stagger=Math.max(e.stagger,s.stagger||.13);e.mode='chase';e.timer=0;e.attackCD=Math.max(e.attackCD,.4);
  combat.texts.push({x:e.x,z:e.z,value:String(damage),life:.65,color:s.color});
  if(e.hp===0){combat.kills++;combat.texts.push({x:e.x,z:e.z,value:'DEFEATED',life:.75,color:'#e1d0a7'});}
  count++;
 }
 if(count){combat.hitstop=.045;try{navigator.vibrate?.(18);}catch{}}
}
export function cast(id,dir,input={x:0,y:0}){
 if(!available(id))return false;
 const s=SKILLS[id],v=combat.v;
 if(!dir)dir=id==='dodge'?(screenDirection(input.x,input.y)||facing(player.yaw)):id==='focus'?facing(player.yaw):aimDirection(id);
 const length=Math.hypot(dir.x,dir.z);if(!length)return false;dir={x:dir.x/length,z:dir.z/length};
 if(id!=='focus')setFacing(dir);
 if(id==='attack'){combat.combo=combat.comboTimer>0?combat.combo%3+1:1;combat.comboTimer=.95;}else if(id!=='dodge'&&id!=='focus'){combat.combo=0;combat.comboTimer=0;}
 const focusTime=v.collapsed?2:1;
 combat.action={id,dir,t:0,duration:id==='focus'?focusTime:s.duration,windup:id==='focus'?focusTime:s.windup,hit:false,origin:{x:player.x,z:player.z},combo:combat.combo,collapsed:v.collapsed};
 combat.cooldowns[id]=s.cd;
 if(s.strain)addStrain(v,s.strain);
 if(id!=='focus'){player.vx=0;player.vz=0;}
 if(id==='dodge')effect(id,player.x,player.z,dir);
 if(v.collapsed&&s.strain)message('ARNAGA COLLAPSE');
 return true;
}
function hitPlayer(n,e){
 if(combat.action?.id==='dodge'&&combat.action.t<.25)return;
 const v=combat.v,was=v.collapsed;takeDamage(v,n);
 if(combat.action?.id==='focus'){combat.action=null;message('REFOCUS INTERRUPTED');}
 if(!was&&v.collapsed)message('ARNAGA COLLAPSE');
 combat.texts.push({x:player.x,z:player.z,value:'+'+n+(was?' HP DMG':' STRAIN'),life:.75,color:'#f19c8b'});
 if(v.dead){combat.action=null;message('ALMAR HAS FALLEN');}
}
function enemyMove(e,dx,dz,dt){
 const d=Math.hypot(dx,dz);if(d<1e-6)return;const step=1.8*dt,ux=dx/d,uz=dz/d;
 const candidates=[[ux,uz],[ux*.7-uz*.7,uz*.7+ux*.7],[ux*.7+uz*.7,uz*.7-ux*.7],[-uz,ux],[uz,-ux]];
 for(const [x,z] of candidates){const nx=e.x+x*step,nz=e.z+z*step;if(!valid(nx,nz,.31)||combat.enemies.some(o=>o!==e&&o.hp>0&&Math.hypot(o.x-nx,o.z-nz)<.65))continue;e.x=nx;e.z=nz;break;}
}
function updateEnemies(dt){
 for(const e of combat.enemies){if(e.hp<=0)continue;e.flash=Math.max(0,e.flash-dt);e.attackCD=Math.max(0,e.attackCD-dt);
 if(e.stagger>0){e.stagger=Math.max(0,e.stagger-dt);continue;}
 const dx=player.x-e.x,dz=player.z-e.z,d=Math.hypot(dx,dz);
 if(e.mode==='windup'){e.timer-=dt;if(e.timer<=0){if(d<=1.65&&clear(e.x,e.z,player.x,player.z))hitPlayer(18,e);e.mode='recovery';e.timer=.65;e.attackCD=1.1;}continue;}
 if(e.mode==='recovery'){e.timer-=dt;if(e.timer<=0)e.mode='chase';continue;}
 e.yaw=Math.atan2(dx,dz);
 if(d<=1.45&&e.attackCD===0&&clear(e.x,e.z,player.x,player.z)){e.mode='windup';e.timer=.72;}
 else if(d>1.15)enemyMove(e,dx,dz,dt);
 }
}
export function updateCombat(dt,input){
 if(combat.v.dead)return;
 if(combat.hitstop>0){combat.hitstop=Math.max(0,combat.hitstop-dt);return;}
 for(const id of Object.keys(SKILLS))combat.cooldowns[id]=Math.max(0,(combat.cooldowns[id]||0)-dt);
 combat.comboTimer=Math.max(0,combat.comboTimer-dt);combat.messageTime=Math.max(0,combat.messageTime-dt);
 for(const f of combat.effects)f.life-=dt;combat.effects=combat.effects.filter(f=>f.life>0);
 for(const t of combat.texts)t.life-=dt;combat.texts=combat.texts.filter(t=>t.life>0);
 const a=combat.action;
 if(a){
  a.t+=dt;
  if(a.id==='dodge'){setFacing(a.dir);player.distance+=sweptMove(player,a.dir,SKILLS.dodge.range*Math.min(dt,Math.max(0,a.duration-(a.t-dt)))/a.duration,valid);}
  else if(a.id==='focus'){const m=a.collapsed?.35:.5;updatePlayer(dt,{x:input.x*m,y:input.y*m});}
  else setFacing(a.dir);
  if(!a.hit&&a.t+1e-8>=a.windup){a.hit=true;impact(a);}
  if(a.t+1e-8>=a.duration)combat.action=null;
 }else updatePlayer(dt,input);
 if(combat.action?.id!=='focus')tickVitals(combat.v,dt);
 if(combat.grace>0)combat.grace=Math.max(0,combat.grace-dt);else updateEnemies(dt);
 if(combat.enemies.every(e=>e.hp<=0)){combat.nextWave+=dt;if(combat.nextWave>=2){combat.wave++;spawnWave();message('WAVE '+combat.wave);}}
}
export function drawEnemies(r,time){
 for(const e of combat.enemies){if(e.hp<=0)continue;
  const c=e.flash>0?'#f3d4b6':e.mode==='windup'?'#bd6754':'#774b42',body=e.stagger>0?'#a28d70':c;
  r.draw(obj('disc',e.x,.045,e.z,.79,.022,.67,'#2b2724'));
  r.draw(obj('taper',e.x,.65,e.z,.64,.83,.48,body,e.yaw,Math.PI));
  r.draw(obj('sphere',e.x,1.15,e.z,.40,.43,.4,'#aa8a70'));
  r.draw(obj('cube',e.x,1.29,e.z,.43,.22,.42,'#55443e',e.yaw));
  for(const s of [-1,1]){const x=e.x+Math.cos(e.yaw)*s*.18,z=e.z-Math.sin(e.yaw)*s*.18;r.draw(obj('cube',x,.24,z,.19,.43,.22,'#443c38',e.yaw));}
  r.draw(obj('cube',e.x+Math.cos(e.yaw)*.36,.82,e.z-Math.sin(e.yaw)*.36,.09,.7,.12,'#b6ada1',e.yaw,.35));
 }
}
export function playerPose(){const a=combat.action;if(!a||a.id==='focus'||a.id==='dodge')return null;return {progress:Math.min(1,a.t/a.duration),id:a.id,combo:a.combo};}
resetCombat();
