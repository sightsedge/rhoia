import { player, updatePlayer } from './player.js';
import { valid, obj } from './world.js';
import { SKILLS } from './skills.js';
import { screenDirection,facing,shapeHit,sweptMove,newVitals,addStrain,takeDamage,recover,tickVitals,canStart,skillTarget,strainLevel,arnagaPower } from './combat-math.js';
import { REFLEX,enemyAttack,directHP,reflexEligible,clockStep } from './instinct-math.js';
import { LEVELS } from './strain-config.js';
import { preferredDistance,selectAttackers } from './enemy-tactics.js';
export const combat={v:newVitals(),cooldowns:{},action:null,enemies:[],effects:[],texts:[],kills:0,cleared:false,discharges:[],speech:null,speechSeq:0,voiceDelay:0,flash:0,refocusInterrupt:0,combo:0,comboTimer:0,hitstop:0,message:'',messageTime:0,grace:2,reflex:null,reflexTrail:null,hpReveal:0,attackSerial:0};
const spawns=[[-6,-4],[6,4],[-5,5]];
function spawnEncounter(){
 combat.enemies=spawns.map(([x,z],i)=>({x,z,id:i,yaw:0,hp:95,maxHP:95,mode:'guard',timer:0,flash:0,stagger:0,attackCD:1.6+i*.65,wait:0,side:i%2?1:-1,orbitTime:0,walkPhase:0,walkBlend:0,speech:null,barkDelay:0,barks:0,special:false}));
 combat.grace=1.8;
}
export function resetCombat(){
 Object.assign(combat,{v:newVitals(),cooldowns:Object.fromEntries(Object.keys(SKILLS).map(k=>[k,0])),action:null,enemies:[],effects:[],texts:[],kills:0,cleared:false,discharges:[],speech:null,speechSeq:0,voiceDelay:0,flash:0,refocusInterrupt:0,combo:0,comboTimer:0,hitstop:0,message:'',messageTime:0,grace:2,reflex:null,reflexTrail:null,hpReveal:0,attackSerial:0});spawnEncounter();
}
function message(s){combat.message=s;combat.messageTime=1.7;}
function clear(x,z,tx,tz){const dx=tx-x,dz=tz-z,d=Math.hypot(dx,dz),n=Math.ceil(d/.2);for(let i=1;i<n;i++)if(!valid(x+dx*i/n,z+dz*i/n,.03))return false;return true;}
export function aimDirection(id){return skillTarget(SKILLS[id],player,combat.enemies,clear);}
export function available(id){return !combat.reflex&&canStart(combat.v,SKILLS[id],combat.cooldowns[id]||0,combat.action!==null);}
function setFacing(dir){player.yaw=Math.atan2(dir.x,dir.z);}
function effect(id,x,z,dir){combat.effects.push({id,x,z,dir,life:.27,max:.27});}
function damageEnemy(e,damage,stagger,color){
 if(e.hp<=0)return;
 e.hp=Math.max(0,e.hp-damage);e.flash=.18;e.stagger=Math.max(e.stagger,stagger);e.mode='guard';e.timer=0;e.wait=0;e.attackCD=Math.max(e.attackCD,.65);
 combat.texts.push({target:e,value:String(damage),life:.65,color});
 if(e.hp===0){combat.kills++;combat.texts.push({target:e,value:'DEFEATED',life:.75,color:'#e1d0a7'});}
}
function discharge(levels){
 if(!levels.length)return;
 for(const level of levels){
  const s=LEVELS[level-1],x=player.x,z=player.z;
  combat.discharges.push({level,x,z,life:.64,max:.64,radius:s.radius,color:s.color});
  combat.flash=Math.max(combat.flash,level===5?.55:.26);
  if(level===5){message('ARNAGA COLLAPSE');continue;}
  for(const e of combat.enemies){
   if(e.hp<=0)continue;const dx=e.x-x,dz=e.z-z,d=Math.hypot(dx,dz);
   if(d>s.radius+.3||!clear(x,z,e.x,e.z))continue;
   damageEnemy(e,s.damage,s.stagger,s.color);
   if(e.hp>0&&d>1e-5)sweptMove(e,{x:dx/d,z:dz/d},s.knockback,(nx,nz,r)=>valid(nx,nz,r)&&combat.enemies.every(o=>o===e||o.hp<=0||Math.hypot(o.x-nx,o.z-nz)>.62),.31);
  }
  message('STRAIN '+s.roman+' · DISCHARGE');
 }
 const highest=levels[levels.length-1],s=LEVELS[highest-1];
 if(combat.voiceDelay<=0||highest===5){combat.speech={target:player,id:++combat.speechSeq,text:s.lines[(combat.speechSeq-1)%s.lines.length],level:highest,life:2.3};combat.voiceDelay=2.5;}
 try{navigator.vibrate?.(highest>=4?[35,35,50]:25);}catch{}
}
function impact(a){
 const s=SKILLS[a.id],v=combat.v;
 if(a.id==='focus'){recover(v);message('REFOCUSED');effect(a.id,player.x,player.z,a.dir);return;}
 if(a.id==='dodge'||a.id==='reflex')return;
 // Indicator measures the full strike from cast origin, not from the lunge endpoint.
 const origin=a.origin;
 if(s.lunge){player.distance+=sweptMove(player,a.dir,s.lunge,valid);}
 effect(a.id,origin.x,origin.z,a.dir);
 let count=0;
 for(const e of combat.enemies){
  if(e.hp<=0||!shapeHit(s,origin.x,origin.z,a.dir,e.x,e.z,.30)||!clear(origin.x,origin.z,e.x,e.z))continue;
  let damage=Math.round(s.damage*(a.power||1)+(a.id==='attack'?([0,4,10][a.combo-1]||0):0));
  damageEnemy(e,damage,s.stagger||.13,s.color);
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
 const focusTime=v.collapsed?2:1,level=strainLevel(v),power=s.strain?arnagaPower(level):1,recovery=s.strain?[1,1.05,1.12,1.25][level-1]:1;
 combat.action={id,dir,t:0,power,duration:id==='focus'?focusTime:s.windup+(s.duration-s.windup)*recovery,windup:id==='focus'?focusTime:s.windup,hit:false,origin:{x:player.x,z:player.z},combo:combat.combo,collapsed:v.collapsed};
 combat.cooldowns[id]=s.cd;
 if(s.strain)discharge(addStrain(v,s.strain));
 if(id!=='focus'){player.vx=0;player.vz=0;}
 if(id==='dodge')effect(id,player.x,player.z,dir);
 if(v.collapsed&&s.strain)message('ARNAGA COLLAPSE');
 return true;
}
function hitPlayer(n,e){
 if(invulnerable())return;
 const v=combat.v,was=v.collapsed;const levels=takeDamage(v,n);if(was)combat.hpReveal=3;
 if(combat.action?.id==='focus'){combat.action=null;combat.refocusInterrupt=.45;message('REFOCUS INTERRUPTED');}
 discharge(levels);
 if(!was&&v.collapsed)message('ARNAGA COLLAPSE');
 combat.texts.push({target:player,value:was?'-'+n+' HP':'+'+n+' STRAIN',life:.75,color:'#f19c8b'});
 if(v.dead){combat.action=null;message('ALMAR HAS FALLEN');}
}
function invulnerable(){const a=combat.action;return !!a&&((a.id==='dodge'&&a.t<.25)||a.id==='reflex');}
function safeReflexRoutes(e){
 const attack=enemyAttack(e),shape={shape:'cone',range:attack.range,angle:attack.angle},result=[];
 for(const [name,sx,sy] of [['left',-1,0],['right',1,0],['down',0,1]]){
  const dir=screenDirection(sx,sy),p={x:player.x,z:player.z},distance=sweptMove(p,dir,REFLEX.distance,valid);
  if(distance>=REFLEX.distance-.001&&!shapeHit(shape,e.x,e.z,e.attackDir||facing(e.yaw),p.x,p.z,.18))result.push({name,dir,distance});
 }
 return result;
}
function beginReflex(e,damage){
 const routes=safeReflexRoutes(e);if(!routes.length)return false;
 const route=routes[Math.floor(Math.random()*routes.length)];
 combat.reflex={attacker:e,route,damage,lead:REFLEX.lead,remaining:REFLEX.window};
 e.timer=0;player.vx=0;player.vz=0;return true;
}
export function resolveReflex(direction){
 const q=combat.reflex;if(!q||q.lead>0)return false;
 combat.reflex=null;const e=q.attacker;
 e.mode='recovery';e.timer=.65;e.attackCD=1.75;
 const succeeded=direction===q.route.name,wasFocus=combat.action?.id==='focus';
 combat.action=null;player.vx=0;player.vz=0;
 if(succeeded){
  const {dir,distance}=q.route;setFacing(dir);
  combat.action={id:'reflex',dir,distance,t:0,duration:REFLEX.duration,windup:0,hit:true,origin:{x:player.x,z:player.z}};
  combat.reflexTrail={x:player.x,z:player.z,dir,distance,life:.48,max:.48};
  discharge(addStrain(combat.v,REFLEX.cost));message('ARNAGA REFLEX');
  combat.texts.push({target:player,value:'EVADED',life:.75,color:'#bde5db'});
  try{navigator.vibrate?.(22);}catch{}
 }else{
  if(wasFocus)combat.refocusInterrupt=.45;
  directHP(combat.v,q.damage);combat.hpReveal=3;
  combat.texts.push({target:player,value:'-'+q.damage+' HP',life:.75,color:'#f19c8b'});
  message(combat.v.dead?'ALMAR HAS FALLEN':'DIRECT HIT');
  combat.hitstop=.07;try{navigator.vibrate?.([50,25,30]);}catch{}
 }
 return succeeded;
}
export function tickReflex(realDt){const q=combat.reflex;if(q&&clockStep(q,realDt))resolveReflex(null);}
function enemyMove(e,dx,dz,dt,speed=1.7){
 const d=Math.hypot(dx,dz);if(d<1e-6)return false;const step=Math.min(d,speed*dt),ux=dx/d,uz=dz/d;
 const candidates=[[ux,uz],[ux*.707-uz*.707,uz*.707+ux*.707],[ux*.707+uz*.707,uz*.707-ux*.707],[-uz,ux],[uz,-ux]];
 for(const [x,z] of candidates){
  const nx=e.x+x*step,nz=e.z+z*step;
  if(!valid(nx,nz,.31)||Math.hypot(player.x-nx,player.z-nz)<.80||combat.enemies.some(o=>o!==e&&o.hp>0&&Math.hypot(o.x-nx,o.z-nz)<.9))continue;
  e.x=nx;e.z=nz;e.walkPhase+=step*8;e.walkBlend=1;return true;
 }
 return false;
}
function updateEnemies(dt,slowOnly=false){
 const level=strainLevel(combat.v),desired=preferredDistance(level),selected=selectAttackers(combat.enemies,player,level,clear);
 for(const e of combat.enemies){
  if(e.hp<=0||e===combat.reflex?.attacker||(slowOnly&&e.mode!=='guard'))continue;e.walkBlend=Math.max(0,e.walkBlend-dt*7);e.flash=Math.max(0,e.flash-dt);e.attackCD=Math.max(0,e.attackCD-dt);
  if(e.stagger>0){e.stagger=Math.max(0,e.stagger-dt);continue;}
  const dx=player.x-e.x,dz=player.z-e.z,d=Math.hypot(dx,dz),ux=dx/Math.max(.001,d),uz=dz/Math.max(.001,d);
  e.yaw=e.mode==='windup'&&e.attackDir?Math.atan2(e.attackDir.x,e.attackDir.z):Math.atan2(dx,dz);
  if(e.mode==='windup'){
   e.timer-=dt;
   if(e.timer<=0){
    const attack=enemyAttack(e),landed=shapeHit({shape:'cone',range:attack.range,angle:attack.angle},e.x,e.z,e.attackDir||{x:ux,z:uz},player.x,player.z,.18)&&clear(e.x,e.z,player.x,player.z);
    if(reflexEligible(strainLevel(combat.v),e.special,landed,invulnerable())&&beginReflex(e,attack.damage))return;
    e.mode='recovery';e.timer=.65;e.attackCD=level===5?1.1:1.75;
    if(landed)hitPlayer(attack.damage,e);
   }
   continue;
  }
  if(e.mode==='recovery'){e.timer-=dt;if(e.timer<=0){e.mode='retreat';e.timer=1.35;}continue;}
  if(e.mode==='retreat'){e.timer-=dt;if(d>=desired-.18||e.timer<=0){e.mode='guard';e.wait=0;}else enemyMove(e,-ux,-uz,dt,2.15);continue;}
  if(e.mode==='commit'){
   e.timer-=dt;
   if(d<=1.35&&clear(e.x,e.z,player.x,player.z)){e.mode='windup';e.special=(++combat.attackSerial%3===2);e.timer=enemyAttack(e).windup;e.attackDir={x:ux,z:uz};}
   else if(e.timer<=0||d>desired+2.8){e.mode='retreat';e.timer=.8;e.attackCD=.9;}
   else enemyMove(e,dx,dz,dt,level===5?3.2:2.65);
   continue;
  }
  e.mode='guard';e.wait+=dt;
  if(!slowOnly&&selected.has(e.id)){e.mode='commit';e.timer=level===4?2.4:2.0;e.wait=0;if(e.barkDelay<=0&&(e.barks===0||level===5)){const lines=level===5?['Now!','He is exposed!']:['Die, you dog!','On your guard!','Face me!'];e.speech={target:e,id:++combat.speechSeq,text:lines[(e.id+e.barks)%lines.length],level:1,life:1.8};e.barks++;e.barkDelay=9;}continue;}
  if(d>desired+.35)enemyMove(e,dx,dz,dt,1.65);
  else if(d<desired-.35)enemyMove(e,-ux,-uz,dt,level>=3&&level<5?2.1:1.55);
  else {e.orbitTime+=dt;if(!enemyMove(e,-uz*e.side,ux*e.side,dt,.85)){e.side*=-1;e.orbitTime=0;}if(e.orbitTime>3.1+e.id*.4){e.side*=-1;e.orbitTime=0;}}
 }
}
function tickPresentation(dt){
 combat.hpReveal=Math.max(0,combat.hpReveal-dt);if(combat.reflexTrail){combat.reflexTrail.life-=dt;if(combat.reflexTrail.life<=0)combat.reflexTrail=null;}
 if(combat.speech)combat.speech.life=Math.max(0,combat.speech.life-dt);
 for(const e of combat.enemies){e.barkDelay=Math.max(0,e.barkDelay-dt);if(e.speech)e.speech.life=Math.max(0,e.speech.life-dt);}
 for(const f of combat.discharges)f.life-=dt;combat.discharges=combat.discharges.filter(f=>f.life>0);
 for(const f of combat.effects)f.life-=dt;combat.effects=combat.effects.filter(f=>f.life>0);
 for(const t of combat.texts)t.life-=dt;combat.texts=combat.texts.filter(t=>t.life>0);
}
export function updateCombat(dt,input){
 if(combat.v.dead){tickPresentation(dt);return;}
 if(combat.reflex){tickPresentation(dt);updateEnemies(dt,true);return;}
 if(combat.hitstop>0){combat.hitstop=Math.max(0,combat.hitstop-dt);return;}
 for(const id of Object.keys(SKILLS))combat.cooldowns[id]=Math.max(0,(combat.cooldowns[id]||0)-dt);
 combat.comboTimer=Math.max(0,combat.comboTimer-dt);combat.messageTime=Math.max(0,combat.messageTime-dt);
 combat.voiceDelay=Math.max(0,combat.voiceDelay-dt);combat.flash=Math.max(0,combat.flash-dt);combat.refocusInterrupt=Math.max(0,combat.refocusInterrupt-dt);
 tickPresentation(dt);
 const a=combat.action;
 if(a){
  a.t+=dt;
  if(a.id==='dodge'||a.id==='reflex'){setFacing(a.dir);player.distance+=sweptMove(player,a.dir,(a.id==='reflex'?a.distance:SKILLS.dodge.range)*Math.min(dt,Math.max(0,a.duration-(a.t-dt)))/a.duration,valid);}
  else if(a.id==='focus'){const m=a.collapsed?.35:.5;updatePlayer(dt,{x:input.x*m,y:input.y*m});}
  else setFacing(a.dir);
  if(!a.hit&&a.t+1e-8>=a.windup){a.hit=true;impact(a);}
  if(a.t+1e-8>=a.duration)combat.action=null;
 }else {const m=combat.v.collapsed?.65:1;updatePlayer(dt,{x:input.x*m,y:input.y*m});}
 if(combat.action?.id!=='focus')tickVitals(combat.v,dt);
 if(combat.grace>0)combat.grace=Math.max(0,combat.grace-dt);else updateEnemies(dt);
 if(!combat.cleared&&combat.enemies.every(e=>e.hp<=0)){combat.cleared=true;message('ENCOUNTER CLEARED');}
}
export function drawEnemies(r,time){
 for(const e of combat.enemies){if(e.hp<=0)continue;
  const c=e.flash>0?'#f3d4b6':e.mode==='windup'?'#bd6754':e.mode==='commit'?'#946053':e.mode==='retreat'?'#665953':'#774b42',body=e.stagger>0?'#a28d70':c;
  r.draw(obj('disc',e.x,.045,e.z,.79,.022,.67,'#2b2724'));
  const stride=Math.sin(e.walkPhase)*e.walkBlend,bob=Math.abs(stride)*.055,recoil=e.flash/.18*.12,wind=e.mode==='windup'?Math.max(0,Math.min(1,1-e.timer/enemyAttack(e).windup)):0,follow=e.mode==='recovery'?e.timer/.65:0;
  r.draw(obj('taper',e.x,.65+bob,e.z,.64,.83,.48,body,e.yaw,Math.PI-recoil+wind*.12));
  r.draw(obj('sphere',e.x,1.15+bob,e.z,.40,.43,.4,'#aa8a70'));
  r.draw(obj('cube',e.x,1.29+bob,e.z,.43,.22,.42,'#55443e',e.yaw));
  for(const s of [-1,1]){const x=e.x+Math.cos(e.yaw)*s*.18+Math.sin(e.yaw)*stride*s*.16,z=e.z-Math.sin(e.yaw)*s*.18+Math.cos(e.yaw)*stride*s*.16;r.draw(obj('cube',x,.24,z,.19,.43,.22,'#443c38',e.yaw,stride*s*.32));}
  const raised=['guard','windup','commit'].includes(e.mode);r.draw(obj('cube',e.x+Math.cos(e.yaw)*.36+Math.sin(e.yaw)*.19,.82+(raised?.14:0),e.z-Math.sin(e.yaw)*.36+Math.cos(e.yaw)*.19,.09,.7,.12,'#b6ada1',e.yaw+(wind?-.9*wind:follow?1.05*follow:0),raised?.9+wind*.6:follow?1.35:.35));
 }
}
export function playerPose(){const a=combat.action;if(!a)return null;return {progress:Math.min(1,a.t/a.duration),t:a.t,windup:a.windup,duration:a.duration,id:a.id==='reflex'?'dodge':a.id,combo:a.combo};}
resetCombat();
