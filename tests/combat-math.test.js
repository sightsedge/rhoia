import {test} from 'node:test';
import assert from 'node:assert/strict';
import {screenDirection,shapeHit,sweptMove,newVitals,addStrain,takeDamage,recover,tickVitals,canStart,skillTarget} from '../src/combat-math.js';
test('Collapse and Refocus preserve real HP',()=>{const v=newVitals();addStrain(v,88);addStrain(v,12);assert.equal(v.collapsed,true);assert.equal(v.hp,100);takeDamage(v,20);assert.equal(v.hp,80);recover(v);assert.equal(v.strain,65);assert.equal(v.collapsed,false);assert.equal(v.hp,80);recover(v);assert.equal(v.strain,30);tickVitals(v,3);assert.equal(v.strain,15);});
test('Collapse gates only Arnaga',()=>{const v=newVitals();addStrain(v,100);assert.equal(canStart(v,{strain:12},0,false),false);assert.equal(canStart(v,{strain:0},0,false),true);});
test('screen-space aiming matches movement',()=>{const d=screenDirection(1,0);assert.ok(Math.abs(d.x-Math.SQRT1_2)<1e-10);assert.ok(Math.abs(d.z+Math.SQRT1_2)<1e-10);});
test('cone and line hit tests',()=>{const d={x:0,z:1},s={shape:'cone',range:3,angle:Math.PI/2},l={shape:'line',range:4,width:1};assert.ok(shapeHit(s,0,0,d,0,2));assert.ok(!shapeHit(s,0,0,d,0,-2));assert.ok(shapeHit(l,0,0,d,.4,3));assert.ok(!shapeHit(l,0,0,d,.8,3));});
test('sweep prevents obstacle tunneling',()=>{const p={x:0,z:0};sweptMove(p,{x:1,z:0},3,x=>x<1);assert.ok(p.x<1&&p.x>.8);});
test('auto aim ignores dead enemies',()=>{const p=skillTarget({range:4},{x:0,z:0,yaw:0},[{x:1,z:0,hp:0},{x:0,z:2,hp:10}],()=>true);assert.deepEqual(p,{x:0,z:1});});
