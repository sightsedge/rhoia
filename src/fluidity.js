export const DISCHARGE_CINEMA={
 2:{duration:.20,speed:.65,zoom:.92,shake:.035},
 3:{duration:.30,speed:.45,zoom:.87,shake:.065},
 4:{duration:.45,speed:.25,zoom:.80,shake:.115},
 5:{duration:.60,speed:.15,zoom:.75,shake:.075}
};
export function attackFootwork(t,s){
 if(t<s.windup)return .40;
 if(t<s.windup+s.impactTime)return .15;
 const p=Math.max(0,Math.min(1,(t-s.windup-s.impactTime)/s.recovery));
 return .15+.85*p;
}
export function panBoundary(clusterTop,height){return Math.max(0,Math.min(height,clusterTop));}
export function panStartAllowed(x,y,width,clusterTop,height){return x>=width*.5&&x<=width&&y>=0&&y<panBoundary(clusterTop,height);}
export function startDischargeCinema(levels,previous=null){
 const level=Math.max(0,...levels);
 if(!DISCHARGE_CINEMA[level])return previous;
 // A multi-level crossing is one cinematic, using the strongest crossed level.
 return {level,elapsed:0};
}
export function advanceCinema(event,seconds){
 if(!event)return null;
 event.elapsed+=Math.max(0,seconds);
 return event.elapsed+1e-9>=DISCHARGE_CINEMA[event.level].duration?null:event;
}
export function cinemaSample(event){
 if(!event)return {speed:1,zoom:1,shake:0,progress:1,energy:0};
 const s=DISCHARGE_CINEMA[event.level],p=Math.max(0,Math.min(1,event.elapsed/s.duration));
 const release=Math.max(0,(p-.65)/.35),ease=release*release*(3-2*release),strength=1-ease;
 return {speed:s.speed+(1-s.speed)*ease,zoom:s.zoom+(1-s.zoom)*ease,shake:s.shake*strength,progress:p,energy:strength};
}
export function simulationScale(event,reflex,reflexSlow=.15){return reflex?reflexSlow:cinemaSample(event).speed;}
