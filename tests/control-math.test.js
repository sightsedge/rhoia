import { test } from 'node:test';
import assert from 'node:assert/strict';
import { joystickVector,cameraFrame,perspectiveMatrix } from '../src/control-math.js';
test('floating joystick begins neutral and retains analog response',()=>{
  assert.deepEqual(joystickVector(0,0,50),{x:0,y:0});
  assert.deepEqual(joystickVector(4,-5,50),{x:0,y:0});
  assert.deepEqual(joystickVector(7.5,0,50),{x:0,y:0});
  const a=joystickVector(15,-20,50);assert.ok(Math.abs(a.x-.6*(.5-.15)/.85)<1e-12);assert.ok(Math.abs(a.y+.8*(.5-.15)/.85)<1e-12);
  const p=joystickVector(100,100,50);assert.ok(Math.abs(Math.hypot(p.x,p.y)-1)<1e-12);
});
test('camera preserves heading and target framing at 50 degree pitch',()=>{
  const f=cameraFrame({x:4,z:-3},2),d=f.eye.map((x,i)=>x-f.target[i]),dist=Math.hypot(...d);
  assert.ok(Math.abs(Math.atan2(d[1],Math.hypot(d[0],d[2]))*180/Math.PI-50)<1e-10);
  assert.ok(Math.abs(d[0]-d[2])<1e-10);
  assert.ok(Math.abs(dist*Math.tan(f.fov/2)-f.halfHeight)<1e-10);
  assert.ok(Math.abs(perspectiveMatrix(f.fov,2)[5]*f.halfHeight/dist-1)<1e-6);
});
