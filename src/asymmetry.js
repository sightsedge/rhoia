// Free Play comparisons use the same six places in each line. Change the
// commander or opposition without changing the ordinary soldiers' stats.
import {station} from './cohesion.js';

export function line(x,officer,{south=false,ally=false,z}={}){
 const direction=south?1:-1;
 return {formation:'line',forward:{x:0,z:direction},home:{x,z:z??-6*direction},
  objective:{x:x*.5,z:3*direction},officer:officer?4:null,standingOrders:!officer,
  leader:officer||'swordsman',ally};
}

export function encounter(label,description,...lines){
 const types=[],positions=[],units={},squadrons=[];
 // Preview one example of each kit, including both colours of command.
 const display=new Map();
 for(const {leader,ally,...spec} of lines){
  squadrons.push({...spec,first:types.length});
  const field=ally?'#217978':'#94322e';
  const ranks=['pikeman','pikeman','swordsman','gunner',leader,'swordsman'];
  for(const [slot,type] of ranks.entries()){
   const id=types.length,p=station(spec,slot,spec.home);
   types.push(type);positions.push([p.x,p.z]);
   const kit=units[id]={faction:'Zentian'};
   if(ally)Object.assign(kit,{allegiance:'player',tint:[.25,.66,.63]});
   if(slot===5)kit.attachments=[{kind:'standard',field}];
   // The endowed commander wears the sword officer kit with a violet sash.
   // Loadout and permissions still come from the practitioner profile.
   if(type==='practitioner')Object.assign(kit,{visual:'vanguard',weaponVisual:'heavy',
    dyes:{cloth:field,sash:'#8156ad',edging:'#f4cc79'}});
   if(slot===4&&spec.officer!==null)display.set('leader'+id,id);
   else if(!ally&&[0,3,5].includes(slot)&&!display.has(slot))display.set(slot,id);
  }
 }
 return {label,description,types,positions,units,squadrons,preview:[...display.values()]};
}

const support={south:true,ally:true};
export const ASYMMETRY={
 infantryLine:encounter('Infantry Line','6 infantry · no officer',line(0)),
 pincer:encounter('Pincer','12 infantry · two fronts',line(0),line(0,null,{south:true})),
 officerLine:encounter("Officer’s Line",'5 infantry · 1 Vanguard',line(0,'vanguard')),
 escort:encounter('Arnaga Escort','5 infantry · 1 Practitioner',line(0,'practitioner')),
 relief:encounter('Relief','12 hostiles · 6 allies · 3 officers',
  line(-4.55,'halberdier'),line(4.55,'fusilier'),line(0,'vanguard',support)),
 asymmetry:encounter('Asymmetry','12 hostiles · 12 allies · 2 practitioners',
  line(-4.55,'practitioner'),line(4.55,'halberdier'),
  line(-4.55,'fusilier',support),line(4.55,'practitioner',support))
};
