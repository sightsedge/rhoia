import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resetCombat,combat,playerPose,updateCombat} from '../src/combat.js';
import {player} from '../src/player.js';

class Surface extends EventTarget {
  constructor(){
    super();this.dataset={};this.hidden=true;this.style={setProperty(){}};
    this.classList={add(){},toggle(){},remove(){}};
  }
  getBoundingClientRect(){return {width:120,left:700,right:750,top:30,bottom:80};}
  hasPointerCapture(id){return this.id===id;}
  setPointerCapture(id){this.id=id;}
  releasePointerCapture(){this.id=null;}
  touch(type,id,x,y){
    const event=Object.assign(new Event('pointer'+type),{pointerId:id,pointerType:'touch',clientX:x,clientY:y});
    this.dispatchEvent(event);
  }
}
test('real pointer handlers keep joystick capture through hold, dragging over cancel, release, queue and suspension',async t=>{
  const old={window:globalThis.window,document:globalThis.document};
  t.after(()=>Object.assign(globalThis,old));
  const surfaces=new Map(),attack=new Surface();
  attack.dataset.skill='attack';
  globalThis.window=new Surface();globalThis.document=new Surface();
  document.querySelectorAll=()=>[attack];
  document.querySelector=id=>{
    if(!surfaces.has(id))surfaces.set(id,new Surface());
    return surfaces.get(id);
  };
  const input=await import('../src/input.js'),skills=await import('../src/skill-input.js');
  const step=n=>{for(let i=0;i<n;i++)updateCombat(1/60,input.readInput());};
  resetCombat();combat.grace=100;combat.enemies=[];
  input.enableMovement(true);skills.enableSkills(true);
  const zone=document.querySelector('#moveZone');
  zone.touch('down',1,100,180);zone.touch('move',1,100,130);
  attack.touch('down',2,800,300);
  attack.touch('move',2,732,55);assert.equal(skills.aiming,null);assert.ok(combat.attackHeld);
  step(20);assert.equal(player.distance,0);assert.equal(combat.action.phase,'windup');
  step(10);assert.ok(player.x<0&&player.z<0);
  zone.touch('move',1,50,180);
  step(130);assert.equal(combat.action.combo,1);assert.equal(combat.v.strain,16);
  attack.touch('up',2,800,300);step(35);
  assert.equal(playerPose().phase,'recovery');
  assert.equal(combat.v.strain,19);
  assert.deepEqual(input.readInput(),{x:-1,y:0});
  for(const id of [3,4]){
    attack.touch('down',id,800,300);attack.touch('up',id,800,300);
  }
  assert.equal(combat.action.combo,2);assert.equal(combat.buffer.id,'attack');
  step(52);assert.equal(combat.action.combo,3);assert.equal(combat.buffer,null);
  assert.ok(zone.hasPointerCapture(1));assert.deepEqual(input.readInput(),{x:-1,y:0});
  step(85);assert.equal(combat.action,null);assert.equal(combat.v.strain,32);
  attack.touch('down',5,800,300);step(5);
  attack.touch('move',5,732,55);attack.touch('up',5,732,55);
  assert.equal(combat.action.combo,1);assert.equal(combat.attackHeld,false);
  assert.equal(skills.aiming,null);assert.equal(document.querySelector('#cancelAim').hidden,true);
  step(67);assert.equal(combat.v.strain,35);
  attack.touch('down',6,800,300);step(4);attack.touch('cancel',6,800,300);
  assert.equal(combat.attackHeld,false);assert.ok(zone.hasPointerCapture(1));
  attack.touch('down',7,800,300);skills.enableSkills(false);
  assert.equal(combat.attackHeld,false);assert.equal(combat.buffer,null);
  assert.ok(!attack.hasPointerCapture(7));assert.ok(zone.hasPointerCapture(1));
});
