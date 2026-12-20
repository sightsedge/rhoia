import { drawWorld } from './world.js';
import { player,drawAlmar } from './player.js';
import { keys,release,readInput,resetAnchor } from './input.js';
import { Renderer,SoftwareRenderer } from './legacy-renderer.js';
import { BabylonRenderer,loadBabylon,BABYLON_VERSION } from './babylon-renderer.js';
import { combat,resetCombat,updateCombat,drawEnemies,playerPose,available } from './combat.js';
import { strainLevel,levelProgress } from './combat-math.js';
import { LEVELS } from './strain-config.js';
import { speakLine,stopVoice } from './voice.js';
import { enableSkills,cancelAim,aiming } from './skill-input.js';
import { drawOverlay } from './combat-overlay.js';
let lastSpeech=null;
let renderer,cam={x:0,z:0},last=0,elapsed=0,paused=false,ready=false,frames=0,fpsTime=0,dtSum=0;
const $=s=>document.querySelector(s),buttons=[...document.querySelectorAll('[data-skill]')],empty=new Set();
function reset(){stopVoice();lastSpeech=null;keys.clear();resetAnchor();cancelAim();Object.assign(player,{x:0,z:0,yaw:0,vx:0,vz:0,phase:0,distance:0});Object.assign(cam,{x:0,z:0});resetCombat();elapsed=0;paused=false;$('#pauseCover').hidden=true;$('#pause').textContent='PAUSE';enableSkills(ready);updateHUD();}
function updateHUD(){
 const v=combat.v,level=strainLevel(v),style=LEVELS[level-1],diamond=$('#strainDiamond'),focus=combat.action?.id==='focus'?combat.action:null;
 diamond.dataset.level=String(level);diamond.style.setProperty('--strain-color',style.color);diamond.setAttribute('aria-label','Refocus, Strain '+style.name+' '+style.roman);
 $('#diamondRoman').textContent=style.roman;$('#diamondProgress').setAttribute('stroke-dasharray',(levelProgress(v)*100).toFixed(2)+' 100');$('#diamondChannel').setAttribute('stroke-dasharray',(focus?100*focus.t/focus.duration:0).toFixed(2)+' 100');
 diamond.classList.toggle('refocusing',!!focus);diamond.classList.toggle('flashing',combat.flash>0);diamond.classList.toggle('interrupted',combat.refocusInterrupt>0);
 $('#strainText').textContent=style.name;$('#strainText').style.color=style.color;
 $('#hpRow').hidden=!v.collapsed;$('#hpText').textContent='HP '+v.hp+' / 100';$('#hpFill').style.width=v.hp+'%';
 $('#mission').textContent=combat.kills+' / 3 defeated';$('#progress').textContent=v.dead?'FALLEN — press RESET':combat.cleared?'ENCOUNTER CLEARED — RESET':combat.grace>0?'Prepare yourself':focus?'Refocusing…':'Drag skills to aim';
 $('#combatMessage').textContent=v.dead?'ALMAR HAS FALLEN':combat.messageTime>0?combat.message:'';
 const speech=combat.speech;$('#almarLine').textContent=speech&&speech.life>0?'“'+speech.text+'”':'';
 if(speech&&speech.life>0&&speech!==lastSpeech&&!paused){lastSpeech=speech;speakLine(speech.text,speech.level);}
 for(const b of buttons){const id=b.dataset.skill,cd=combat.cooldowns[id]||0;b.classList.toggle('unavailable',!available(id));b.querySelector('.cooldown').textContent=cd>.1?cd<1?cd.toFixed(1):String(Math.ceil(cd)):'';}
}
$('#reset').addEventListener('click',reset);
$('#pause').addEventListener('click',()=>{if(!ready)return;paused=!paused;$('#pause').textContent=paused?'RESUME':'PAUSE';$('#pauseCover').hidden=!paused;keys.clear();release();if(paused)stopVoice();enableSkills(!paused&&!combat.v.dead);});
$('#resume').addEventListener('click',()=>$('#pause').click());
$('#full').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();}catch(e){$('#notice').textContent='Use your browser’s fullscreen or rotate your device.';}});
function render(){renderer.begin(cam);drawWorld(renderer,elapsed,empty,false);drawEnemies(renderer,elapsed);drawAlmar(renderer,elapsed,playerPose(),{level:strainLevel(combat.v),flash:combat.flash});renderer.end?.();drawOverlay(cam,!!renderer.software);}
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
