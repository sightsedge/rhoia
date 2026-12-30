// The flat test field belongs to this encounter. Its roads are graph edges,
// not obstacles, paths that troops must follow, or an inventory simulation.
import {encounter,line} from './asymmetry.js';

function wing(side,sign){
 const x=sign*6.5;
 return [
  {id:side+'-hq',type:'headquarters',side,x:0,z:15*sign},
  {id:side+'-post',type:'outpost',side,x:0,z:8*sign},
  {id:side+'-camp',type:'encampment',side,x,z:6*sign},
  {id:side+'-fort',type:'fort',side,x:-x,z:6*sign}
 ];
}
function roads(side){
 return ['hq','camp','fort'].map(id=>[side+'-post',side+'-'+id]);
}
export const LAB={
 bounds:{x:12,z:18.5},start:{x:0,z:-5},
 sites:[...wing('player',-1),...wing('opposition',1)],
 links:[...roads('player'),...roads('opposition'),
  ['player-camp','opposition-fort'],['player-fort','opposition-camp']],
 armies:{
  player:{reserves:12,leaders:['practitioner','vanguard']},
  opposition:{reserves:12,leaders:['practitioner','halberdier']}
 },
 rules:{step:1/60,interval:.25,commandInterval:1,dispatchInterval:10,activeLimit:12,occupation:2,
  safety:3.8,retireAfter:8}
};
export function laboratory(){
 const ally={south:true,ally:true};
 const layout=encounter('Logistics Laboratory','Greybox · 8 strongholds · finite reserves',
  line(-6.5,'halberdier'),line(6.5,'fusilier'),
  line(-6.5,'vanguard',ally),line(6.5,'halberdier',ally));
 layout.logistics=LAB;
 // Reuse the existing command and standard previews.
 layout.preview=[0,3,4,5,10,16];
 return layout;
}
export function reliefLine(site,leader){
 const ally=site.owner==='player';
 return encounter('','',line(site.x,leader,{south:ally,ally,z:site.z}));
}
