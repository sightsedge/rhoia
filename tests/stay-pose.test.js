import {test} from 'node:test';
import assert from 'node:assert/strict';
import {anatomicalPose,BODY_HEIGHT} from '../src/anatomy.js';
import {restrainedPoints} from '../src/rig-physics.js';
const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i])),near=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e,a+' != '+b);
test('all four restraint poses kneel with finite joint positions, exact limb lengths and grounded feet',()=>{
 for(const role of ['swordsman','vanguard','skirmisher','practitioner'])for(const yaw of [0,.8,2.4,-1.7]){
  const h=BODY_HEIGHT[role],rest=anatomicalPose({x:2,z:3,yaw},role),snapshot=JSON.stringify(rest),p=restrainedPoints(rest,yaw,h,1,2);
  assert.ok(p.pelvis[1]<rest.pelvis[1]-.12*h);assert.ok(p.kneeR[1]<p.kneeL[1]-.05*h);assert.ok(p.kneeR[1]>=Math.min(rest.toeR[1],rest.toeL[1])-1e-8);
  for(const side of ['L','R']){near(dist(p['hip'+side],p['knee'+side]),dist(rest['hip'+side],rest['knee'+side]));near(dist(p['ankle'+side],p['knee'+side]),dist(rest['ankle'+side],rest['knee'+side]));near(p['toe'+side][1],rest['toe'+side][1]);near(dist(p['toe'+side],p['ankle'+side]),dist(rest['toe'+side],rest['ankle'+side]));}
  assert.ok(Object.values(p).flat().every(Number.isFinite));assert.equal(JSON.stringify(rest),snapshot);assert.deepEqual(restrainedPoints(rest,yaw,h,2,2),rest);assert.deepEqual(restrainedPoints(rest,yaw,h,0,2),rest);
 }
});
