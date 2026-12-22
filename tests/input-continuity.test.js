import {test} from 'node:test';
import assert from 'node:assert/strict';
import {movementTrackingAllowed} from '../src/control-math.js';
test('QTE mode changes preserve movement tracking, actual suspension releases it',()=>{for(const m of ['play','reflex','recovery'])assert.equal(movementTrackingAllowed(m),true);for(const m of ['paused','dead','loading'])assert.equal(movementTrackingAllowed(m),false);});
test('actual input module preserves pointer capture and live direction across both QTEs',async()=>{
 class Node{constructor(){this.handlers={};this.captured=new Set();this.style={setProperty(){}};this.classList={add(){},remove(){}};}addEventListener(n,f){(this.handlers[n]??=[]).push(f);}emit(n,e){for(const f of this.handlers[n]||[])f(e);}setPointerCapture(id){this.captured.add(id);}hasPointerCapture(id){return this.captured.has(id);}releasePointerCapture(id){this.captured.delete(id);}getBoundingClientRect(){return {width:150};}}
 const zone=new Node(),stick=new Node(),knob=new Node(),doc=new Node(),win=new Node();doc.querySelector=s=>({'#moveZone':zone,'#stick':stick,'#knob':knob}[s]);doc.hidden=false;
 const oldDoc=globalThis.document,oldWin=globalThis.window;
 try{globalThis.document=doc;globalThis.window=win;const input=await import('../src/input.js');const event=(id,x,y)=>({pointerId:id,clientX:x,clientY:y,pointerType:'touch',preventDefault(){}});
 input.enableMovement(movementTrackingAllowed('play'));zone.emit('pointerdown',event(11,100,100));zone.emit('pointermove',event(11,150,100));assert.equal(input.readInput().x,1);assert.ok(zone.hasPointerCapture(11));
 for(const mode of ['recovery','reflex','play']){input.enableMovement(movementTrackingAllowed(mode));assert.ok(zone.hasPointerCapture(11));zone.emit('pointermove',event(22,0,0));assert.equal(input.readInput().x,1);}
 zone.emit('pointermove',event(11,100,150));assert.equal(input.readInput().y,1);assert.equal(input.readInput().x,0);
 input.enableMovement(movementTrackingAllowed('paused'));assert.ok(!zone.hasPointerCapture(11));assert.deepEqual(input.readInput(),{x:0,y:0});
 }finally{globalThis.document=oldDoc;globalThis.window=oldWin;}
});
