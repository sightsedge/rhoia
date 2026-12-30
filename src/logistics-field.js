import {obj} from './world.js';
import {distance} from './logistics.js';

// Non-colliding survey markers on a flat test surface. All rectangles use
// the exact half-extents used for occupation. The flag never acts as a unit.
const palette={player:'#299a90',opposition:'#bb5141'};
const sitesCache=new WeakMap();
export const roadSide=(a,b)=>a.supplied&&b.supplied&&a.owner===b.owner?a.owner:null;
export const siteColor=s=>s.state==='contested'?'#edb95c':!s.owner?'#a4a292':palette[s.owner];

function build(net){
 const pieces=[],add=(...args)=>pieces.push(obj(...args));
 const block=(x,z,w,h,d,color,angle=0,y=0)=>add('cube',x,y+h/2,z,w,h,d,color,angle);
 const {x:w,z:d}=net.bounds;
 block(0,0,2*w+.6,.3,2*d+.6,'#252e29',0,-.32);
 block(0,0,2*w,.1,2*d,'#4c584b',0,-.1);
 for(let x=-w+2;x<w;x+=2)block(x,0,.026,.005,2*d,'#434f42');
 for(let z=-d+2;z<d;z+=2)block(0,z,2*w,.005,.026,'#434f42');
 for(const sign of [-1,1]){
  block(sign*w,0,.11,.075,2*d,'#9a9672');
  block(0,sign*d,2*w,.075,.11,'#9a9672');
 }
 for(const [a,b] of net.roads){
  const x=(a.x+b.x)/2,z=(a.z+b.z)/2;
  const yaw=Math.atan2(b.x-a.x,b.z-a.z),len=distance(a,b);
  block(x,z,1.42,.01,len,'#776e58',yaw);
  block(x,z,.16,.015,len,palette[roadSide(a,b)]||'#b1a285',yaw);
 }
 for(const s of net.sites){
  const {x,z,hx,hz}=s,color=siteColor(s);
  block(x,z,2*hx,.026,2*hz,color);
  block(x,z,2*hx-.2,.035,2*hz-.2,'#686858');
  // Low blocks distinguish the fort, the tents and the central command.
  for(const side of [-1,1]){
   const end=z+side*(hz-.22);
   if(s.defence){
    for(const edge of [-1,1])block(x+edge*(hx-.22),end,.65,.74,.65,'#8b8775');
    block(x,end,.32,.45,1.48,'#86836e',Math.PI/2);
   }else if(s.source){
    block(x,end,.85,.24,.85,'#8d846c');
    block(x,end,.47,1.18,.47,'#d0c39c');
    block(x,end,.62,.14,.62,color,0,1.18);
   }else if(s.type==='encampment'){
    add('taper',x-hx+.64,.42,end-side*.42,1.35,.82,1.2,'#c1b395');
   }else block(x-hx+.2,end,.38,.5,.38,'#aca486');
  }
  const fx=x-hx+.38,fz=z-.45;
  add('cyl',fx,1.36,fz,.092,2.72,.092,'#cfb980');
  const height=s.supplied?2.14:s.state==='unsecured' ? .6 : 1.42;
  block(fx,fz+.61,.07,.89,1.22,color,0,height-.44);
  block(fx,fz+.61,.08,.055,1.22,'#dfc793',0,height+.39);
  // Keep the render slots stable as connectivity changes.
  block(fx,fz+.6,.082,s.supplied ? .035 : .12,1.17,s.supplied?'#d8be88':'#403932',0,height);
 }
 return {version:net.version,pieces};
}
export function drawField(renderer,net){
 let mesh=sitesCache.get(net);
 if(mesh?.version!==net.version){
  mesh=build(net);sitesCache.set(net,mesh);
 }
 for(const piece of mesh.pieces)renderer.draw(piece);
}
