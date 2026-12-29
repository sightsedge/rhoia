// Classification sets the ceiling for reactions. Gear, appearance and side
// are orthogonal. In particular a flag or an officer's mesh grants no powers.
export const CLASS={
 infantry:'rankAndFile',officer:'conventionalOfficer',
 endowed:'arnagaOfficer',exemplar:'exemplar'
};
const soldier={focus:false,reflex:false,parry:false,block:false,clash:false,dodge:false,stagger:true};
const officer={...soldier,focus:true,dodge:true};
const endowed={...officer,reflex:true,parry:true,block:true,clash:true};
export const PERMISSIONS={
 [CLASS.infantry]:soldier,[CLASS.officer]:officer,
 [CLASS.endowed]:endowed,[CLASS.exemplar]:{...endowed}
};
export function endowedClass(kind){
 return kind===CLASS.endowed||kind===CLASS.exemplar;
}
export function permits(unit,ability){
 const kind=unit.classification;
 if(!PERMISSIONS[kind]?.[ability]||unit.permissions?.[ability]===false)return false;
 if(ability==='focus')return unit.targetable!==false;
 if(ability==='reflex')return permits(unit,'focus');
 return true;
}
export const PLAYER_SIDE='player';
// Allegiance is an encounter relationship, independent of the faction
// supplying a model or uniform. Unknown distinct sides oppose each other.
export const RELATIONS={};
export function relationship(a,b){
 const x=a.allegiance??'opposition',y=b.allegiance??'opposition';
 return RELATIONS[x]?.[y]??RELATIONS[y]?.[x]??(x===y?'allied':'hostile');
}
const pc={allegiance:PLAYER_SIDE};
export const hostileToPlayer=e=>!!e&&relationship(pc,e)==='hostile';
export const hostile=(a,b)=>relationship(a,b)==='hostile';
export function reflexAttack(e,attack){
 return hostileToPlayer(e)&&permits(e,'reflex')&&e.special&&attack?.reflex===true;
}
export const INSTINCT={
 think:.12,marchThink:.20,marchDistance:7,detourTime:.86,poiseWindow:1.2,staggerWindow:.48,staggerDuration:.22,
 cellSize:3,neighbourhood:3.1,sight:14,visionStep:.30,shotStep:.08,
 eventLifetime:1.35,maxEvents:48,
 fearRadius:6,collapseRadius:10,decay:.105,caution:.48,panic:.78,withdrawDistance:6.7,
 readiness:.35,officerReaction:.13,dodgeChance:.52,dodgeDistance:1.75,
 friendlyFire:false
};
