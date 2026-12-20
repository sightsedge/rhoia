import { world, drawWorld } from './world.js';
import { player, updatePlayer, drawAlmar } from './player.js';
import { keys, release, readInput, resetAnchor } from './input.js';
import { Renderer, SoftwareRenderer } from './legacy-renderer.js';
import { BabylonRenderer, loadBabylon, BABYLON_VERSION } from './babylon-renderer.js';
let renderer,visited=new Set(),cam={x:0,z:0},last=0,elapsed=0,paused=false,frames=0,fpsTime=0,dtSum=0;
const $=s=>document.querySelector(s);let currentStatus='Walk to all three beacons.';
function reset(){keys.clear();resetAnchor();Object.assign(player,{x:0,z:0,yaw:0,vx:0,vz:0,phase:0,distance:0});Object.assign(cam,{x:0,z:0});visited.clear();currentStatus='Walk to all three beacons.';updateHUD();}
function updateHUD(){ $('#progress').textContent=visited.size+' / 3'; $('#mission').textContent=currentStatus;$('#distance').textContent=Math.floor(player.distance)+' m';document.querySelectorAll('.pip').forEach((p,i)=>p.classList.toggle('done',visited.has(i)));}
$('#reset').addEventListener('click',reset);$('#pause').addEventListener('click',()=>{paused=!paused;$('#pause').textContent=paused?'RESUME':'PAUSE';$('#pauseCover').hidden=!paused;keys.clear();release()});$('#resume').addEventListener('click',()=>$('#pause').click());$('#full').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else throw Error('Fullscreen not supported');}catch(e){$('#notice').textContent='Use your browser’s fullscreen or rotate your device.';}});
function frame(ms){let raw=last?(ms-last)/1000:0,dt=Math.min(.05,raw);last=ms;if(!paused){elapsed+=dt;updatePlayer(dt,readInput());for(let i=0;i<world.markers.length;i++){let m=world.markers[i];if(!visited.has(i)&&Math.hypot(player.x-m.x,player.z-m.z)<.75){visited.add(i);currentStatus=visited.size===3?'Movement test complete. Explore or reset.':'Beacon reached. Find the others.';if(navigator.vibrate)try{navigator.vibrate(35)}catch(e){}}}let a=1-Math.exp(-dt*7);cam.x+=(player.x-cam.x)*a;cam.z+=(player.z-cam.z)*a;updateHUD();}renderer.begin(cam);drawWorld(renderer,elapsed,visited);drawAlmar(renderer,elapsed);renderer.end?.();frames++;dtSum+=raw;if(ms-fpsTime>700){$('#fps').textContent=Math.round(frames/Math.max(.001,dtSum))+' FPS';fpsTime=ms;frames=0;dtSum=0;}requestAnimationFrame(frame);}
function freshCanvas(){const old=$('#scene'),fresh=old.cloneNode();old.replaceWith(fresh);return fresh;}
function setRenderer(name){$('#rendererName').textContent=name;$('#fps').title=name;}
async function boot(){
  $('#notice').textContent='Loading Babylon.js…';
  try{
    try{
      const B=await loadBabylon();
      renderer=new BabylonRenderer($('#scene'),B);
      // Verify that the initial scene can be submitted before starting the game loop.
      renderer.begin(cam);drawWorld(renderer,elapsed,visited);drawAlmar(renderer,elapsed);renderer.end();
      setRenderer('BABYLON '+BABYLON_VERSION);
    }catch(error){
      console.warn('Babylon startup failed; using the original renderer.',error);
      renderer?.dispose?.();
      try{renderer=new Renderer(freshCanvas());setRenderer('LEGACY WEBGL');}
      catch(error){renderer=new SoftwareRenderer(freshCanvas());setRenderer('LEGACY CANVAS');}
    }
    $('#notice').textContent='';updateHUD();requestAnimationFrame(frame);
  }catch(error){$('#notice').textContent='Unable to start 3D: '+error.message;$('#notice').classList.add('error');}
}
boot();
