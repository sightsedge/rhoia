import {drawField} from './logistics-field.js';
import { arenaPreviews, menuScene } from './frontend/preview.js';
import {withDeadline} from './frontend/loading.js';
import {identity} from './frontend/identity.js';
import { drawWorld,world } from './world.js';
import { player,drawAlmar } from './player.js';
import { keys,release,readInput,resetAnchor,enableMovement } from './input.js';
import {witnessLift,witnessCollapseProgress,witnessVignette} from './witness.js';
import {almarAttackSpec} from './manifestation.js';
import {movementTrackingAllowed} from './control-math.js';
import { Renderer,SoftwareRenderer } from './legacy-renderer.js';
import { BabylonRenderer,loadBabylon,BABYLON_VERSION } from './babylon-renderer.js';
import { combat,selectTarget,resetCombat,updateCombat,drawEnemies,playerPose,available,tickReflex,nextAttackStage,debugDischarge,canBuffer,tickRecoveryQTE,tickWitnessDispel } from './combat.js';
import { strainLevel,levelProgress,strainRound } from './combat-math.js';
import { LEVELS } from './strain-config.js';
import {bindDebug} from './frontend/debug.js';
import { speakLine,stopVoice } from './voice.js';
import { enableSkills,cancelAim,aiming } from './skill-input.js';
import { bindTargetTaps } from './target-input.js';
import { battlefieldTarget,drawOverlay,drawWorldEffects } from './combat-overlay.js';
import { enablePan,resetCamera,updateCamera } from './camera-control.js';
import { REFLEX } from './instinct-math.js';
import {simulationScale,advanceCinema,burstSample} from './fluidity.js';
import { updateReflexUI } from './reflex-input.js';
import {updateRecoveryUI} from './recovery-input.js';
import {recoveryScale} from './recovery-math.js';
import { playFlow,playSwordImpact,playDischarge,playContraction,playBladeContact,playMakeWay,playDominance,playWitnessEntry } from './sword-audio.js';
let lastSpeech=null,lastImpact=null,lastDischarge=null,lastSweep=null,lastDominance=null,lastWitness=null;
let renderer,cam={x:0,z:0,zoom:1},last=0,elapsed=0,paused=false,ready=false,frames=0,fpsTime=0,dtSum=0;
const $=s=>document.querySelector(s),buttons=[...document.querySelectorAll('[data-skill]')],empty=new Set();
const enableTargetTaps=bindTargetTaps(battlefieldTarget,selectTarget);
const portrait=matchMedia('(orientation: portrait)');
let previousMode='',startingEncounter=false,inMenu=true,menuDirty=true,pauseDirty=false;
function suspended(){return inMenu||startingEncounter||paused||portrait.matches||document.hidden;}
function syncControls(){
 const blocked=suspended()||!!combat.logistics?.result,q=!!combat.reflex,mode=blocked?'paused':q?'reflex':combat.v.dead?'dead':combat.recovery?'recovery':ready?'play':'loading';
 if(mode!==previousMode){previousMode=mode;enableMovement(movementTrackingAllowed(mode));enableSkills(mode==='play');enableTargetTaps(mode==='play');enablePan(mode==='play'||mode==='dead');if(blocked)stopVoice();}
 document.body.classList.toggle('reflexActive',q&&!blocked);updateReflexUI(!blocked&&ready);updateRecoveryUI(!blocked&&ready);
}
function orientationChanged(){last=0;menuDirty=true;pauseDirty=paused;syncControls();}
portrait.addEventListener?.('change',orientationChanged);window.addEventListener('resize',orientationChanged);document.addEventListener('visibilitychange',orientationChanged);
let encounter='baseline', arena='baseline';
function reset(){stopVoice();lastSpeech=null;lastImpact=null;lastDischarge=null;lastSweep=null;lastDominance=null;lastWitness=null;keys.clear();resetAnchor();cancelAim();Object.assign(player,{x:0,z:0,yaw:0,vx:0,vz:0,phase:0,distance:0});resetCombat(encounter,arena);
 resetCamera(!!combat.logistics);
 Object.assign(cam,{x:player.x,z:player.z,zoom:1,survey:combat.logistics?1:0});
 $('#missionBox').hidden=!!combat.logistics;
 debug.reset(encounter,arena);elapsed=0;if(paused)frontend.close();paused=false;resetClock();previousMode='';syncControls();updateHUD();}
function updateHUD(){
 const witness=combat.witness,collapse=witnessCollapseProgress(combat),preShatter=!!combat.witnessEnd&&collapse===0&&!combat.v.dead,ornate=!!witness||preShatter,remaining=witness?.remaining??0;
 $('#witnessVignette').style.opacity=String(witnessVignette(combat));
 if(witness&&witness!==lastWitness&&!suspended()){lastWitness=witness;playWitnessEntry();}
 const v=combat.v,level=strainLevel(v),style=LEVELS[level-1],diamond=$('#strainDiamond'),focus=combat.action?.id==='focus'?combat.action:null;
 diamond.dataset.level=String(level);diamond.style.setProperty('--strain-color',style.color);diamond.setAttribute('aria-label','Hold to Refocus, Strain '+style.name+' '+style.roman);
 $('#diamondRoman').textContent=style.roman;$('#diamondProgress').setAttribute('stroke-dasharray',(levelProgress(v)*100).toFixed(2)+' 100');$('#diamondChannel').setAttribute('stroke-dasharray',(focus?100*Math.min(1,(focus.held||0)/focus.duration):0).toFixed(2)+' 100');
 diamond.classList.toggle('refocusing',!!focus);diamond.classList.toggle('flashing',combat.flash>0);diamond.classList.toggle('interrupted',combat.refocusInterrupt>0);
 $('#strainText').textContent=style.name+' · '+Math.floor(v.collapsed?strainRound(v):levelProgress(v)*strainRound(v))+' / '+strainRound(v);
 $('#diamondLabel').textContent=focus?'REFOCUSING':level===1?'STABLE':'HOLD TO REFOCUS';$('#strainText').style.color=style.color;
 diamond.classList.toggle('witnessExtended',!!witness&&witness.clock-witness.extensionAt<.8);diamond.classList.toggle('witness',ornate);diamond.classList.toggle('witnessFading',ornate&&remaining<=1);diamond.classList.toggle('witnessShattering',!ornate&&collapse<1&&!v.dead);
 $('#witnessProgress').setAttribute('stroke-dasharray',(Math.min(1,remaining/10)*100).toFixed(2)+' 100');$('#witnessEye').style.opacity=preShatter?'0':String(.75+.25*Math.min(1,remaining/10));const eyeOpen=preShatter?0:witness?.phase==='activation'?Math.max(.04,witness.activation):1;$('#witnessEye').setAttribute('transform','translate(0 '+(50*(1-eyeOpen))+') scale(1 '+eyeOpen+')');$('#witnessFractures').style.opacity=ornate?String(Math.max(0,1-remaining)):0;
 for(const [i,p] of [...document.querySelectorAll('#witnessShards path')].entries()){const a=i*Math.PI/4,d=collapse*36;p.setAttribute('transform','translate('+Math.sin(a)*d+' '+(-Math.cos(a)*d)+') rotate('+(i*45+collapse*(i%2?45:-45))+' 50 50)');p.style.opacity=String(1-collapse);}
 if(ornate){diamond.style.setProperty('--strain-color','#efcf8b');diamond.setAttribute('aria-label','Witness '+remaining.toFixed(1)+' seconds remaining');$('#strainText').textContent='WITNESS · '+remaining.toFixed(1)+'s'+(witness&&witness.clock-witness.extensionAt<.8?'  +2s':'');$('#strainText').style.color='#efcf8b';}
 $('#hpRow').hidden=!witness&&!v.collapsed&&!v.dead&&combat.hpReveal<=0;$('#hpText').textContent='HP '+Math.floor(v.hp)+' / 100';$('#hpFill').style.width=v.hp+'%';
 $('#mission').textContent=combat.kills+' / '+combat.hostileCount+(combat.arena==='proving'?' · PROPS '+world.dynamic.broken+'/'+world.dynamic.props.length:'');
 const banner=v.dead?'ALMAR HAS FALLEN':combat.cleared&&combat.messageTime>0?'ENCOUNTER CLEARED':combat.grace>0?'PREPARE YOURSELF':'';$('#progress').textContent=banner;$('#progress').hidden=!banner;
 $('#combatMessage').textContent=!v.dead&&!combat.cleared&&combat.messageTime>0&&combat.message.includes('INTERRUPTED')?combat.message:'';
 const speech=combat.speech;
 if(speech&&speech.life>0&&speech!==lastSpeech&&!suspended()){lastSpeech=speech;speakLine(speech.text,speech.level);}
 const attackStage=combat.action?.id==='attack'?combat.action.combo:nextAttackStage();const attackButton=$('[data-skill=attack]');attackButton.dataset.stage=String(attackStage);$('#attackStage').textContent=['I','II','III'][attackStage-1];attackButton.querySelector('small').textContent=almarAttackSpec(attackStage).label.toUpperCase();attackButton.setAttribute('aria-label',almarAttackSpec(attackStage).label+' · '+Math.round(almarAttackSpec(attackStage).strain*strainRound(v)/25)+' Arnaga');
 if(witness){attackButton.querySelector('small').textContent='DOMINANCE';attackButton.setAttribute('aria-label','Dominance · '+remaining.toFixed(1)+' seconds remaining');$('#attackStage').textContent='∞';}
 attackButton.classList.toggle('dominance',!!witness);
 if(combat.action?.id==='dominance'&&combat.action.hit&&combat.action!==lastDominance&&!suspended()){lastDominance=combat.action;playDominance();}
 if(combat.action?.id==='makeWay'&&combat.action.manifestationCommitted&&combat.action!==lastSweep&&!suspended()){lastSweep=combat.action;playMakeWay();}
 if(combat.action?.id==='attack'&&!suspended())playFlow(combat.action);
 if(combat.swordImpact&&combat.swordImpact!==lastImpact&&!suspended()){lastImpact=combat.swordImpact;if(lastImpact.metal)playBladeContact();else playSwordImpact(lastImpact.stage,lastImpact.count,!!combat.dischargeCinema);}
 if(combat.dischargeCinema&&!combat.reflex&&!suspended())for(const b of combat.dischargeCinema.bursts){const q=burstSample(b,combat.dischargeCinema.elapsed);if(q.active&&!b.audioStart){b.audioStart=true;playContraction(b.level);}if(q.p>=.40625&&!b.audioBurst){b.audioBurst=true;playDischarge(b.level);}}
 attackButton.classList.toggle('riposte',!!combat.riposte);if(combat.riposte)$('#attackStage').textContent='↯';
 if(!v.dead&&(player.attackLock>0||player.physics))$('#combatMessage').textContent='RECOVERING';
 for(const b of buttons){const id=b.dataset.skill,cd=combat.cooldowns[id]||0;b.classList.toggle('unavailable',!(available(id)||canBuffer(id)));b.querySelector('.cooldown').textContent=cd>.1?cd<1?cd.toFixed(1):String(Math.ceil(cd)):'';}
}
function resetClock(){
 last=frames=dtSum=0;
 fpsTime=performance.now();
}
function setPaused(value){
 paused=pauseDirty=value;
 keys.clear();release();resetClock();syncControls();
}
$('#pause').addEventListener('click',()=>{
 if(!ready||paused||inMenu||portrait.matches)return;
 if(frontend.pause())setPaused(true);
});
const debug=bindDebug({
 load(id){encounter=id;arena=id==='proving'?'proving':'baseline';reset();},
 restart:reset,
 toggleColliders(){return world.dynamic.debug=!world.dynamic.debug;},
 discharge(level){
  if(paused&&debugDischarge(level)){frontend.close();setPaused(false);}
 }
});
function playerPresentation(){
 const cinema=combat.dischargeCinema;
 const burst=cinema?.bursts.findLast(b=>b.start<=cinema.elapsed);
 const local=burst?.source===player ? burstSample(burst,cinema.elapsed) : null;
 const input=readInput();
 return {
  level:strainLevel(combat.v),flash:combat.flash,dead:combat.v.dead,stagger:combat.playerStagger,
  witness:combat.witness,witnessLift:witnessLift(combat),
  landing:combat.witnessEnd?.cinema===cinema && cinema ? witnessCollapseProgress(combat) : null,
  discharge:local?.active ? local.p : null, reflex:combat.reflex,
  reaction:combat.reaction, aimingStay:aiming?.id==='stay'&&!aiming.cancel,
  aimingDodge:aiming?.id==='dodge'&&!aiming.cancel ? aiming : null,
  moveInput:Math.hypot(input.x,input.y)>.015,clock:combat.clock
 };
}
function render(){renderer.begin(cam);if(combat.logistics)drawField(renderer,combat.logistics);else drawWorld(renderer,elapsed,empty,false);drawEnemies(renderer,elapsed);drawAlmar(renderer,elapsed,playerPose(),playerPresentation());if(renderer.effects)renderer.effects.collect(sink=>drawWorldEffects(sink,elapsed));renderer.end?.();if(ready&&renderer.characterStatus)setRenderer('BABYLON '+BABYLON_VERSION+' · '+renderer.characterStatus(player));drawOverlay(cam,!!renderer.software,elapsed,a=>renderer.characterHeight?.(a),!!renderer.effects);}
function frame(ms){
 if(startingEncounter){requestAnimationFrame(frame);return;}
 const raw=last?(ms-last)/1000:0,dt=Math.min(.05,raw);last=ms;
 if(inMenu){
  const animate=menu.animated&&!reducedMotion.matches&&ms-lastPreview>=50;
  if(canvasPreview()&&(menuDirty||animate)&&!portrait.matches&&!document.hidden){renderMenu(ms);menuDirty=false;lastPreview=ms;}
  requestAnimationFrame(frame);return;
 }
 // Keep the last combat frame under every pause panel. Redraw once after
 // input cancellation, resize, fullscreen or a return to landscape.
 if(paused){
  if(pauseDirty&&!portrait.matches&&!document.hidden){
   updateHUD();render();pauseDirty=false;
  }
  requestAnimationFrame(frame);return;
 }
 if(!suspended()&&!combat.logistics?.result){
  tickRecoveryQTE(Math.max(0,raw));
  const wasReflex=!!combat.reflex,cinema=combat.dischargeCinema,simDt=combat.witness?dt:dt*recoveryScale(combat.recovery,simulationScale(cinema,wasReflex,REFLEX.slow));elapsed+=simDt;updateCombat(simDt,readInput());
  if(cinema&&combat.dischargeCinema===cinema&&!wasReflex&&!combat.reflex)combat.dischargeCinema=advanceCinema(cinema,raw);
  tickWitnessDispel();
  if(wasReflex)tickReflex(Math.max(0,raw));
  tickRecoveryQTE(0);
  if(aiming&&(combat.v.dead||!(available(aiming.id)||canBuffer(aiming.id))))cancelAim();
  syncControls();cam=updateCamera(dt,player,combat,elapsed);
 }else syncControls();
 updateHUD();if(!portrait.matches)render();frames++;dtSum+=raw;if(ms-fpsTime>700){$('#fps').textContent=Math.round(frames/Math.max(.001,dtSum))+' FPS';fpsTime=ms;frames=0;dtSum=0;}requestAnimationFrame(frame);
}
function freshCanvas(){const old=$('#scene'),fresh=old.cloneNode();old.replaceWith(fresh);return fresh;}
function setRenderer(name){if($('#rendererName').textContent!==name){$('#rendererName').textContent=name;$('#fps').title=name;}}
async function boot(){
 $('#notice').textContent='Loading Babylon.js…';
 try{
  try{const B=await loadBabylon();renderer=new BabylonRenderer($('#scene'),B);$('#notice').textContent='Loading rigged characters…';const loaded=await renderer.loadCharacters();setRenderer('BABYLON '+BABYLON_VERSION+' · '+(loaded?loaded+'/'+renderer.characters.total+' RIGS':'PRIMITIVE FALLBACK'));}
  catch(error){console.warn('Babylon startup failed',error);renderer?.dispose?.();try{renderer=new Renderer(freshCanvas());setRenderer('LEGACY WEBGL');}catch(error){renderer=new SoftwareRenderer(freshCanvas());setRenderer('LEGACY CANVAS');}}
  $('#notice').textContent='';ready=true;reset();menuDirty=true;requestAnimationFrame(frame);return true;
 }catch(error){$('#notice').textContent='Unable to start 3D: '+error.message;$('#notice').classList.add('error');return false;}
}
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
let menu=menuScene('boot'),lastPreview=0,waitingForSkins;
function renderMenu(ms=0){
 menu.draw(renderer,reducedMotion.matches?0:ms/1000);
 // Newly cloned skins may finish compiling after the first static frame.
 if(menu.animated&&reducedMotion.matches&&menu!==waitingForSkins&&renderer.scene){
  const pending=waitingForSkins=menu;
  renderer.scene.executeWhenReady(()=>{if(menu===pending)menuDirty=true;});
 }
}
function canvasPreview(){
 const screen=$('#frontend').dataset.screen;
 return screen==='review'||(screen==='select'&&$('#select').dataset.stage!=='character');
}
async function waitForScene(){
 if(renderer.scene) await withDeadline(renderer.scene.whenReadyAsync(), 8000);
}
function setMenu(open){
 inMenu=open;last=0;menuDirty=true;
 document.body.classList.toggle('front',open);
 $('#gameplay').inert=open;
}
let previews;
function releaseArena(){
 renderer?.characters?.releasePreviews();
 previews=null;
}
const engineReady=boot();
const frontend=identity({
 ready:engineReady,
 resume(){setPaused(false);},
 vitals:()=>combat.v,
 preview(screen,config){
  if(screen==='main')releaseArena();
  menu=screen==='encounter'&&previews?previews.encounter(config.encounter):menuScene(screen,config);
  menuDirty=true;
 },
 async prepareArena(){
  if(!await engineReady)return;
  try{
   previews=arenaPreviews();
   previews.warm(renderer);
   await waitForScene();
  }catch(error){
   console.warn('Arena could not be prepared',error);
  }
 },
 async start(config){
  releaseArena();
  startingEncounter=true;
  setMenu(false);
  encounter=config.encounter;arena=config.arena;
  reset();
  render();
  await waitForScene();
  render();
 },
 enterCombat(){
  startingEncounter=false;
  resetClock();
  syncControls();
 },
 exit(){
  startingEncounter=false;setMenu(true);keys.clear();release();cancelAim();stopVoice();
  paused=false;syncControls();
 }
});
