import { rgb } from './geometry.js';
import {newPropWorld,PROVING_LAYOUT} from './prop-definitions.js';
import {drawProps} from './prop-visuals.js';
const obj=(mesh,x,y,z,sx,sy,sz,color,ry=0,rx=0,rz=0,glow=0)=>({mesh,x,y,z,sx,sy,sz,color:typeof color==='string'?rgb(color):color,ry,rx,rz,glow});
const world={objects:[],colliders:[],bounds:{x:11.4,z:8.4},markers:[{x:-7,z:-5,name:'WEST'},{x:7,z:-5,name:'NORTH'},{x:6,z:5,name:'EAST'}]};
world.dynamic=newPropWorld();
const arena={bounds:world.bounds,colliders:world.colliders};
export function resetProps(encounter,field){
 world.bounds=field?.bounds??arena.bounds;
 world.colliders=field?[]:arena.colliders;
 world.dynamic=newPropWorld(!field&&encounter==='proving'?PROVING_LAYOUT:[]);
}
const add=(...a)=>world.objects.push(obj(...a));let seed=813;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
add('cube',0,-.24,0,28,.4,22,'#343e36');
for(let x=-11;x<=11;x+=2)for(let z=-8;z<=8;z+=2){let c=['#50564a','#555b4f','#484f43','#53584a','#5b5f50'][Math.floor(rand()*5)];add('cube',x,-.045,z,1.96,.10,1.96,c,0);if(rand()<.25){add('cube',x+.12,.011,z,1.2,.012,.045,'#363e36',rand()*3)}}
function wall(x,z,sx,sz){add('cube',x,.58,z,sx,1.16,sz,'#5b6257');add('cube',x,1.18,z,sx+.13,.15,sz+.13,'#7b8070');world.colliders.push({x,z,hx:sx/2,hz:sz/2});}
wall(0,-8.9,23.7,.55);wall(-11.9,0,.55,17.5);wall(11.9,0,.55,17.5);wall(0,8.9,23.7,.55);
for(const [x,z] of [[-11.8,-8.9],[11.8,-8.9],[-11.8,8.9],[11.8,8.9],[-3.5,-2.5],[3.7,.6],[-6.7,3.7],[6.5,-2.0]]){let inner=Math.abs(x)<10;let h=inner?1.9+rand()*1:2.5;add('cube',x,.18,z,1.3,.36,1.3,'#77786a');add('cyl',x,h/2+.24,z,.88,h,.88,'#686f62');add('cube',x,h+.31,z,1.17,.24,1.17,'#8e8e79');if(inner)world.colliders.push({x,z,hx:.65,hz:.65});}
for(let i=0;i<34;i++){let x=(rand()-.5)*23,z=(rand()-.5)*17;if(Math.abs(x)<9&&Math.abs(z)<6.8)continue;add('sphere',x,.1,z,.34+rand()*.5,.22+rand()*.3,.35+rand()*.5,'#4b5148',rand()*6);}
// Outside scenery — stylized cypress-like trees and fractured ruins.
for(let i=0;i<28;i++){let side=i%4,x,z;if(side<2){x=(rand()-.5)*30;z=(side===0?-1:1)*(10+rand()*5)}else{z=(rand()-.5)*24;x=(side===2?-1:1)*(13+rand()*6)}let h=2+rand()*2.7;add('cyl',x,h*.27,z,.22,h*.54,.22,'#51483d');add('cone',x,h*.77,z,1.45,h,1.45,'#29423a',rand()*6);add('cone',x,h*.51,z,1.8,h*.75,1.8,'#334b40',rand()*6)}
// Ground compass / central crest.
add('disc',0,.025,0,3.2,.026,3.2,'#38463e');add('disc',0,.048,0,2.85,.025,2.85,'#6d735d');add('disc',0,.071,0,2.6,.024,2.6,'#414e43');for(let i=0;i<4;i++){let a=i*Math.PI/2;add('cube',Math.sin(a)*.65,.095,Math.cos(a)*.65,.075,.02,1.05,'#b0a37a',a)}
// Marker plinths; visual only (walk through them).
for(const m of world.markers){add('disc',m.x,.04,m.z,1.48,.08,1.48,'#303b35');add('disc',m.x,.086,m.z,1.22,.025,1.22,'#777d68');add('disc',m.x,.102,m.z,1.06,.025,1.06,'#3e5147');}
function valid(x,z,r=.33){if(Math.abs(x)>world.bounds.x-r||Math.abs(z)>world.bounds.z-r)return false;for(const c of world.colliders){let dx=Math.max(Math.abs(x-c.x)-c.hx,0),dz=Math.max(Math.abs(z-c.z)-c.hz,0);if(dx*dx+dz*dz<r*r)return false;}return true;}
function drawWorld(r,t,visited,showMarkers=true){for(const o of world.objects)r.draw(o);drawProps(r,world.dynamic,obj);if(!showMarkers)return;world.markers.forEach((m,i)=>{let done=visited.has(i),color=done?'#7cb68f':'#d1b279';r.draw(obj('sphere',m.x,.38+Math.sin(t*2+i)*.12,m.z,.20,.23,.20,color,t,0,0,1));r.draw(obj('disc',m.x,.12,m.z,.67,.018,.67,done?'#658c70':'#9a8457',0,0,0,.25));})}


export { obj, world, valid, drawWorld };
