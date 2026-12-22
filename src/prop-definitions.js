// Gameplay data is independent of render geometry. All lengths are metres,
// masses kg, impulses N*s. asset keys can later resolve to glTF prefabs.
export const PROPS={
 crate:{asset:'crate',mass:22,radius:.48,height:.82,drag:3.1,restitution:.15,durability:27},
 barrel:{asset:'barrel',mass:38,radius:.39,height:.90,drag:2.2,restitution:.22,durability:42},
 bench:{asset:'bench',mass:72,radius:.67,height:.55,drag:4.2,restitution:.08,durability:85},
 pot:{asset:'pot',mass:7,radius:.24,height:.48,drag:3.4,restitution:.12,durability:10},
 stone:{asset:'stone',mass:105,radius:.43,height:.40,drag:5.0,restitution:.08,durability:Infinity},
 sack:{asset:'sack',mass:15,radius:.35,height:.42,drag:4.5,restitution:.04,durability:Infinity}
};
export const PROVING_LAYOUT=[
 ['crate',0,2.1],['barrel',1.45,1.8],['pot',-1.4,1.7],['crate',-.65,3.55],['barrel',2.4,-1.7],
 ['bench',-2.0,-.8],['stone',.4,-2.1],['sack',-1.4,-3.3],['pot',4.8,2.5],['crate',-5.0,-.5],['barrel',5.2,-4.0],['stone',-4.1,3.5]
];
export function newProp(type,x,z,id=0){const def=PROPS[type];if(!def)throw Error('Unknown prop '+type);return {id,type,asset:def.asset,x,z,vx:0,vz:0,yaw:0,spin:0,tilt:0,tiltV:0,tiltYaw:0,durability:def.durability,broken:false};}
export function newPropWorld(layout=[]){return {props:layout.map(([type,x,z],i)=>newProp(type,x,z,i)),debris:[],accumulator:0,debug:false,broken:0};}
