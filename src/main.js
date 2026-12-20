import { drawWorld } from './world.js';
import { player,drawAlmar } from './player.js';
import { keys,release,readInput,resetAnchor } from './input.js';
import { Renderer,SoftwareRenderer } from './legacy-renderer.js';
import { BabylonRenderer,loadBabylon,BABYLON_VERSION } from './babylon-renderer.js';
import { combat,resetCombat,updateCombat,drawEnemies,playerPose,available } from './combat.js';
import { SKILLS } from './skills.js';
import { enableSkills,cancelAim,aiming } from './skill-input.js';
import { drawOverlay } from './combat-overlay.js';
let renderer,cam={x:0,z:0},last=0,elapsed=0,paused=false,ready=false,frames=0,fpsTime=0,dtSum=0;
const $=s=>document.querySelector(s),buttons=[...document.querySelectorAll('[data-skill]')],empty=new Set();
function reset(){keys.clear();resetAnchor();cancelAim();Object.assign(player,{x:0,z:0,yaw:0,vx:0,vz:0,phase:0,distance:0});Object.assign(cam,{x:0,z:0});resetCombat();elapsed=0;paused=false;$('#pauseCover').hidden=true;$('#pause').textContent='PAUSE';enableSkills(ready);updateHUD();}
function updateHUD(){
 const v=combat.v,stage=v.collapsed?'COLLAPSE':v.strain>=90?'CRITICAL':v.strain>=70?'FRACTURED':v.strain>=40?'RISING':'STABLE';
 $('#strainText').textContent='STRAIN '+Math.floor(v.strain)+' · '+stage;$('#strainFill').style.width=v.strain+'%';$('#strainFill').style.background=v.collapsed?'#d86a59':v.strain>=70?'#cf8a52':'#d0ab68';
 $('#hpRow').hidden=!v.collapsed;$('#hpText').textContent='HP '+v.hp+' / 100';$('#hpFill').style.width=v.hp+'%';
 $('#mission').textContent='Wave '+combat.wave+' · '+combat.kills+' defeated';$('#progress').textContent=v.dead?'FALLEN — press RESET':combat.enemies.every(e=>e.hp<=0)?'Wave clear':combat.grace>0?'Prepare yourself':combat.action?.id==='focus'?'Refocusing…':'Drag skills to aim';
 $('#combatMessage').textContent=v.dead?'ALMAR HAS FALLEN':combat.messageTime>0?combat.message:'';
 for(const b of buttons){const id=b.dataset.skill,cd=combat.cooldowns[id]||0;b.classList.toggle('unavailable',!available(id));b.querySelector('.cooldown').textContent=cd>.1?cd<1?cd.toFixed(1):String(Math.ceil(cd)):'';}
}
$('#reset').addEventListener('click',reset);
$('#pause').addEventListener('click',()=>{if(!ready)return;paused=!paused;$('#pause').textContent=paused?'RESUME':'PAUSE';$('#pauseCover').hidden=!paused;keys.clear();release();enableSkills(!paused&&!combat.v.dead);});
$('#resume').addEventListener('click',()=>$('#pause').click());
$('#full').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();}catch(e){$('#notice').textContent='Use your browser’s fullscreen or rotate your device.';}});
function render(){renderer.begin(cam);drawWorld(renderer,elapsed,empty,false);drawEnemies(renderer,elapsed);drawAlmar(renderer,elapsed,playerPose());renderer.end?.();drawOverlay(cam,!!renderer.software);}
function frame(ms){const raw=last?(ms-last)/1000:0,dt=Math.min(.05,raw);last=ms;
 if(!paused&&!combat.v.dead){elapsed+=dt;updateCombat(dt,readInput());if(aiming&&(!available(aiming.id)||combat.v.dead))cancelAim();const a=1-Math.exp(-dt*7);cam.x+=(player.x-cam.x)*a;cam.z+=(player.z-cam.z)*a;}
 if(combat.v.dead)enableSkills(false);updateHUD();render();frames++;dtSum+=raw;if(ms-fpsTime>700){$('#fps').textContent=Math.round(frames/Math.max(.001,dtSum))+' FPS';fpsTime=ms;frames=0;dtSum=0;}requestAnimationFrame(frame);
}
function freshCanvas(){const old=$('#scene'),fresh=old.cloneNode();old.replaceWith(fresh);return fresh;}
function setRenderer(name){$('#rendererName').textContent=name;$('#fps').title=name;}
async function boot(){
 $('#notice').textContent='Loading Babylon.js…';
 try{
  try{const B=await loadBabylon();renderer=new BabylonRenderer($('#scene'),B);render();setRenderer('BABYLON '+BABYLON_VERSION);}
  catch(error){console.warn('Babylon startup failed',error);renderer?.dispose?.();try{renderer=new Renderer(freshCanvas());setRenderer('LEGACY WEBGL');}catch(error){renderer=new SoftwareRenderer(freshCanvas());setRenderer('LEGACY CANVAS');}}
  $('#notice').textContent='';ready=true;reset();requestAnimationFrame(frame);
 }catch(error){$('#notice').textContent='Unable to start 3D: '+error.message;$('#notice').classList.add('error');}
}
boot();
