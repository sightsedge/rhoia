import {test} from 'node:test';
import assert from 'node:assert/strict';
import {panOffset,easeToward,projectPoint,textAnchor,swingAngle} from '../src/presentation-math.js';
test('grab-style camera pan is bounded and returns smoothly',()=>{const p=panOffset(100,0,350,5.8);assert.ok(p.x<0&&p.z>0);const v=panOffset(0,100,350,5.8);assert.ok(v.x<0&&v.z<0);const r=panOffset(10000,10000,350,5.8);assert.ok(Math.abs(Math.hypot(r.x,r.z)-6.5)<1e-8);assert.ok(easeToward(5,0,1)<.001);});
test('text anchors follow moving entities and camera projection',()=>{const entity={x:1,z:2},entry={target:entity};entity.x=4;entity.z=8;assert.deepEqual(textAnchor(entry),{x:4,z:8});const m=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);assert.deepEqual(projectPoint(m,0,0,0,800,400),[400,200]);m[12]=.25;assert.deepEqual(projectPoint(m,0,0,0,800,400),[500,200]);});
test('sword animation has distinct anticipation and follow-through',()=>{assert.ok(swingAngle(.1,.1,.4)<-1);assert.ok(swingAngle(.101,.1,.4)>1);assert.ok(Math.abs(swingAngle(.4,.1,.4))<.2);});
