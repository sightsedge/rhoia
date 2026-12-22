export const DISCHARGE_CINEMA={
 2:{duration:.80,speed:.35,zoom:.88,shake:.035},
 3:{duration:1.20,speed:.20,zoom:.80,shake:.065},
 4:{duration:1.60,speed:.10,zoom:.70,shake:.115},
 5:{duration:2.00,speed:.05,zoom:.65,shake:.075}
};
export const CHAIN_LIMIT=3;
export function attackFootwork(t,s){
 if(t<s.windup)return .40;
 if(t<s.windup+s.impactTime)return .15;
 const p=Math.max(0,Math.min(1,(t-s.windup-s.impactTime)/s.recovery));
 return .15+.85*p;
}
export function panBoundary(clusterTop,height){return Math.max(0,Math.min(height,clusterTop));}
export function panStartAllowed(x,y,width,clusterTop,height){return x>=width*.5&&x<=width&&y>=0&&y<panBoundary(clusterTop,height);}
export function startDischargeCinema(levels,previous=null,source=null,origin=null){
 const valid=levels.filter(l=>DISCHARGE_CINEMA[l]);if(!valid.length)return previous;
 const event=previous||{level:0,elapsed:0,duration:0,bursts:[],source:null};
 for(const level of valid){
  const spec=DISCHARGE_CINEMA[level],last=event.bursts.at(-1),start=Math.min(Math.max(event.elapsed,last?last.start+last.duration*.50:0),Math.max(event.elapsed,CHAIN_LIMIT-.40));
  const duration=Math.max(.001,Math.min(spec.duration,CHAIN_LIMIT-start));
  event.bursts.push({level,source,origin:origin||source&&{x:source.x,z:source.z},start,duration,audioStart:false,audioBurst:false});
  event.duration=Math.min(CHAIN_LIMIT,Math.max(event.duration,start+duration));
  if(level>=event.level){event.level=level;event.source=source;}
 }
 return event;
}
export function advanceCinema(event,seconds){
 if(!event)return null;
 event.elapsed+=Math.max(0,seconds);
 return event.elapsed+1e-9>=event.duration?null:event;
}
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
export function burstSample(b,elapsed){
 const p=(elapsed-b.start)/b.duration,phase=p<.21875?'contract':p<.40625?'suspend':p<.71875?'erupt':'release';
 return {p,phase,active:p>=0&&p<1,contract:smooth(p/.21875),eruption:smooth((p-.40625)/.3125),fade:1-smooth((p-.71875)/.28125)};
}
export function cinemaSample(event){
 if(!event)return {speed:1,zoom:1,shake:0,progress:1,energy:0,phase:'release'};
 const s=DISCHARGE_CINEMA[event.level],p=Math.max(0,Math.min(1,event.elapsed/event.duration));
 const release=smooth((p-.71875)/.28125),strength=1-release;
 const burst=event.bursts.findLast(b=>b.start<=event.elapsed)||event.bursts[0],local=burstSample(burst,event.elapsed);
 return {speed:s.speed+(1-s.speed)*release,zoom:s.zoom+(1-s.zoom)*release,shake:local.phase==='erupt'?s.shake*local.fade:0,progress:p,energy:strength,phase:local.phase};
}
export function simulationScale(event,reflex,reflexSlow=.15){return reflex?reflexSlow:event?.recoveryHandoff?1:cinemaSample(event).speed;}

// Normal combat never changes framing based on target, aim, proximity or Strain.
export function normalCameraTarget(player){return {x:player.x,z:player.z,zoom:1};}
