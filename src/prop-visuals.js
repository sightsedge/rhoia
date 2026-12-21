import {PROPS} from './prop-definitions.js';
import {M} from './geometry.js';
// Replace these primitive visual factories with imported assets. Physics never
// reads a mesh's vertex data, material, texture or bounds.
const palette={crate:'#806342',barrel:'#8c6844',bench:'#725f46',pot:'#b78259',stone:'#747d70',sack:'#a69a77'};
const parts={
 crate:[['cube',0,.41,0,.76,.80,.76,'#826444'],['cube',0,.80,0,.79,.07,.79,'#a5885c'],...[-.31,.31].flatMap(x=>[-.39,.39].map(z=>['cube',x,.41,z,.09,.78,.05,'#b09162'])),['cube',0,.41,.40,.75,.085,.045,'#b09162']],
 barrel:[['cyl',0,.45,0,.74,.87,.74,'#92704d'],['disc',0,.89,0,.65,.035,.65,'#af9468'],... [.20,.69].map(y=>['cyl',0,y,0,.77,.07,.77,'#494c44'])],
 bench:[['cube',0,.48,0,1.12,.13,.48,'#897451'],...[-.43,.43].map(x=>['cube',x,.23,0,.13,.46,.39,'#68533c'])],
 pot:[['sphere',0,.24,0,.46,.43,.46,'#b47a53'],['cyl',0,.43,0,.25,.10,.25,'#c38f65'],['disc',0,.49,0,.29,.035,.29,'#79543d']],
 stone:[['sphere',0,.20,0,.81,.40,.72,'#777e71']],
 sack:[['sphere',0,.20,0,.65,.40,.55,'#a99d79'],['sphere',0,.40,0,.19,.12,.19,'#7f7355']]
};
export function drawProps(r,state,obj){
 for(const p of state.props){if(p.broken)continue;const d=PROPS[p.type];
  const tilt=p.tilt,root=M.trs(p.x,Math.abs(Math.sin(tilt))*d.height*.18,p.z,1,1,1,p.yaw,Math.cos(p.tiltYaw-p.yaw)*tilt,-Math.sin(p.tiltYaw-p.yaw)*tilt);
  if(!r.drawPropAsset?.(p.asset,p,root))for(const args of parts[p.asset]||parts.crate)r.draw(obj(...args),root);
  if(state.debug)r.draw(obj('disc',p.x,.025,p.z,d.radius*2,.012,d.radius*2,'#90aeb0'));
 }
 for(const p of state.debris)r.draw(obj('cube',p.x,p.y,p.z,p.size,.055,p.size*.65,palette[p.type],p.angle,p.angle*.6));
}
