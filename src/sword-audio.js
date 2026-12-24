import {levels} from './frontend/audio.js';
let output;
// Provisional synthesized impacts; no downloaded audio assets.
const button=document.querySelector('#sfx');
let enabled=true,context=null,busyUnlock=false;
const Audio=window.AudioContext||window.webkitAudioContext;
function refresh(){button.textContent=!Audio?'SFX N/A':enabled?'SFX ON':'SFX OFF';button.setAttribute('aria-pressed',String(enabled&&!!Audio));}
function unlock(){
 if(!Audio||!enabled||busyUnlock)return;
 try{if(!context){
   context=new Audio();
   output=context.createGain();
   output.connect(context.destination);
   const sync=()=>output.gain.value=levels.effects;
   sync();window.addEventListener('arnaga:volume',sync);
  }if(context.state==='suspended'){busyUnlock=true;context.resume().catch(()=>{}).finally(()=>busyUnlock=false);}}catch{}
}
document.addEventListener('pointerdown',unlock,true);
button.addEventListener('click',()=>{enabled=!enabled;if(enabled)unlock();refresh();});
export function playSwordImpact(stage,count,muted=false){
 if(!enabled||!context||context.state!=='running')return;
 try{
  const now=context.currentTime,duration=.07+stage*.024,rate=context.sampleRate;
  const buf=context.createBuffer(1,Math.ceil(rate*duration),rate),data=buf.getChannelData(0);
  for(let i=0;i<data.length;i++){const t=i/rate;data[i]=(Math.random()*2-1)*Math.exp(-t/(duration*.21));}
  const src=context.createBufferSource(),filter=context.createBiquadFilter(),g=context.createGain();
  src.buffer=buf;filter.type='bandpass';filter.frequency.value=muted?300:1300+stage*450;filter.Q.value=.7;
  g.gain.value=(.09+stage*.026+Math.min(3,count)*.012)*(muted?.4:1);src.connect(filter);filter.connect(g);g.connect(output);src.start(now);
  const osc=context.createOscillator(),low=context.createGain();osc.type='triangle';osc.frequency.setValueAtTime(145-stage*15,now);osc.frequency.exponentialRampToValueAtTime(48,now+duration);low.gain.setValueAtTime(.055+stage*.022,now);low.gain.exponentialRampToValueAtTime(.001,now+duration);osc.connect(low);low.connect(output);osc.start(now);osc.stop(now+duration);
 }catch{}
}
refresh();

export function playDischarge(level){
 if(!enabled||!context||context.state!=='running')return;
 try{
  const collapse=level===5,now=context.currentTime,duration=collapse?.52:.14+level*.065;
  const osc=context.createOscillator(),g=context.createGain(),filter=context.createBiquadFilter();
  osc.type='sine';osc.frequency.setValueAtTime(collapse?108:75+level*24,now);osc.frequency.exponentialRampToValueAtTime(collapse?28:42,now+duration);
  filter.type='lowpass';filter.frequency.value=collapse?100:320+level*85;
  g.gain.setValueAtTime(.001,now);g.gain.linearRampToValueAtTime(collapse?.075:.045+level*.022,now+.025);g.gain.exponentialRampToValueAtTime(.001,now+duration);
  osc.connect(filter);filter.connect(g);g.connect(output);osc.start(now);osc.stop(now+duration);
  if(!collapse){const rate=context.sampleRate,buf=context.createBuffer(1,Math.ceil(rate*duration),rate),data=buf.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*Math.exp(-i/rate/(duration*.20));const noise=context.createBufferSource(),bp=context.createBiquadFilter(),ng=context.createGain();noise.buffer=buf;bp.type='lowpass';bp.frequency.value=600+level*300;ng.gain.value=.04+level*.018;noise.connect(bp);bp.connect(ng);ng.connect(output);noise.start(now+.025);}
 }catch{}
}

export function playContraction(level){
 if(!enabled||!context||context.state!=='running')return;
 try{const t=context.currentTime,d=[0,0,.32,.49,.65,.81][level]||.3,osc=context.createOscillator(),gain=context.createGain();osc.type='sine';osc.frequency.setValueAtTime(level===5?90:43,t);osc.frequency.exponentialRampToValueAtTime(level===5?27:90+level*14,t+d);gain.gain.setValueAtTime(.001,t);gain.gain.linearRampToValueAtTime(.025+level*.008,t+d*.55);gain.gain.exponentialRampToValueAtTime(.001,t+d);osc.connect(gain);gain.connect(output);osc.start(t);osc.stop(t+d);}catch{}
}

export function playBladeContact(){if(!enabled||!context||context.state!=='running')return;try{const t=context.currentTime;for(const [freq,amp] of [[1040,.075],[1810,.05],[2830,.035],[3970,.018]]){const o=context.createOscillator(),g=context.createGain();o.type='triangle';o.frequency.setValueAtTime(freq,t);g.gain.setValueAtTime(amp,t);g.gain.exponentialRampToValueAtTime(.001,t+.16);o.connect(g);g.connect(output);o.start(t);o.stop(t+.16);}}catch{}}

// One synthesized two-pulse wind cut for a committed Make Way, not per hit.
export function playMakeWay(){if(!enabled||!context||context.state!=='running')return;try{const rate=context.sampleRate,d=.6,buf=context.createBuffer(1,Math.ceil(rate*d),rate),data=buf.getChannelData(0);for(let i=0;i<data.length;i++){const t=i/rate,u=t/d,envelope=Math.sin(Math.PI*u)*(.35+.65*Math.sin(Math.PI*2*u)**2);data[i]=(Math.random()*2-1)*envelope;}const src=context.createBufferSource(),bp=context.createBiquadFilter(),gain=context.createGain();src.buffer=buf;bp.type='bandpass';bp.frequency.value=1050;bp.Q.value=.75;gain.gain.value=.10;src.connect(bp);bp.connect(gain);gain.connect(output);src.start();}catch{}}

export function playDominance(){if(!enabled||!context||context.state!=='running')return;try{const rate=context.sampleRate,d=1.15,buf=context.createBuffer(1,Math.ceil(rate*d),rate),data=buf.getChannelData(0);for(let i=0;i<data.length;i++){const u=i/data.length;data[i]=(Math.random()*2-1)*Math.sin(Math.PI*u)**1.7;}const src=context.createBufferSource(),bp=context.createBiquadFilter(),g=context.createGain();src.buffer=buf;bp.type='bandpass';bp.frequency.value=630;bp.Q.value=.65;g.gain.value=.14;src.connect(bp);bp.connect(g);g.connect(output);src.start();}catch{}}

export function playWitnessEntry(){if(!enabled||!context||context.state!=='running')return;try{const t=context.currentTime;for(const [f,d] of [[82,.95],[164,.85],[246,.7]]){const o=context.createOscillator(),g=context.createGain();o.type='sine';o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f*1.3,t+d);g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(.075,t+.35);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g);g.connect(output);o.start(t);o.stop(t+d);}}catch{}}
