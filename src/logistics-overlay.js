import {roadSide} from './logistics-field.js';

const colours={player:'#83e4d7',opposition:'#ffa18c'};
const gold='#edcd90',bone='#ebe4ce',ink='rgba(17,27,26,.91)';
const team=side=>side==='player'?'Allies':'Enemy';
function plate(ctx,x,y,width,height){
 ctx.fillStyle=ink;ctx.strokeStyle='#ac987865';ctx.lineWidth=1;
 ctx.beginPath();ctx.roundRect(x-width/2,y-height/2,width,height,4);ctx.fill();ctx.stroke();
}
function label(ctx,x,y,txt,color=bone,size=10){
 ctx.font='600 '+size+'px system-ui';ctx.fillStyle=color;ctx.fillText(txt,x,y);
}
function status(s){
 return s.state==='contested'?'Contested':s.state==='unsecured'?'Unsecured':s.supplied?'':'Isolated';
}
function siteLabel(ctx,s,x,y,overview){
 const state=status(s);
 const color=s.state==='contested'?gold:colours[s.owner]||bone;
 const title=overview&&s.source?'HQ':s.label;
 const line=title.toUpperCase(),size=overview?9:10;
 ctx.font='600 '+size+'px system-ui';
 const length=Math.max(ctx.measureText(line).width,ctx.measureText(state).width)+14;
 plate(ctx,x,y+(state?6:0),length,state?29:17);
 label(ctx,x,y,line,color,size);
 if(state)label(ctx,x,y+12,state,gold,9);
}

// The inset uses the same projection as the opening field view. Diamonds
// mark junctions. A cut road goes dark as soon as the graph is invalidated.
function inset(ctx,net,player,x,y){
 const px=p=>x-p.z*3.5,py=p=>y+p.x*2.5;
 plate(ctx,x,y,131,50);
 for(const [a,b] of net.roads){
  ctx.beginPath();ctx.moveTo(px(a),py(a));ctx.lineTo(px(b),py(b));
  ctx.lineWidth=1.5;ctx.strokeStyle=colours[roadSide(a,b)]||'#756d5f';ctx.stroke();
 }
 for(const s of net.sites){
  const color=s.state==='contested'?gold:colours[s.owner]||bone;
  ctx.save();ctx.translate(px(s),py(s));
  if(!s.deploy)ctx.rotate(Math.PI/4);
  const a=s.source?4:3;
  ctx.lineWidth=1.4;ctx.strokeStyle=color;ctx.fillStyle=s.supplied?color:'#172723';
  ctx.fillRect(-a,-a,2*a,2*a);ctx.strokeRect(-a,-a,2*a,2*a);ctx.restore();
  if(s.state==='contested')label(ctx,px(s),py(s),'!',gold,9);
 }
 ctx.beginPath();ctx.arc(px(player),py(player),3.1,0,Math.PI*2);
 ctx.fillStyle='#fff6c6';ctx.strokeStyle='#1d211e';ctx.lineWidth=1.2;ctx.fill();ctx.stroke();
}

export function drawLogistics(ctx,combat,player,project,w,h,survey){
 const net=combat.logistics,overview=survey>.55;
 const {player:allies,opposition:enemy}=net.armies;
 const diff=allies.momentum-enemy.momentum,lead=Math.abs(diff)<.06?null:diff>0?'player':'opposition';
 ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';
 for(const site of net.sites){
  const p=project(site.x-site.hx+(overview ? .85 : -.15),.5,site.z);
  if(!p||p[1]<49||p[1]>h-8||p[0]<20||p[0]>w-20)continue;
  siteLabel(ctx,site,p[0],p[1],overview);
 }
 if(overview){
  const p=project(player.x,1.85,player.z);
  if(p){
   plate(ctx,p[0],p[1]+20,53,16);label(ctx,p[0],p[1]+20,'ALMAR',gold,9);
  }
  if(!net.result&&!combat.v.dead){
   plate(ctx,w/2,h-25,204,25);
   label(ctx,w/2,h-25,'Move or attack to take control',bone,11);
  }
 }else if(w>=600)inset(ctx,net,player,w-144,34);
 const x=w/2,y=28,span=Math.min(308,w*.52);
 plate(ctx,x,y,span,40);
 for(const [a,d] of [[enemy,-1],[allies,1]]){
  const center=x+d*span/3;
  label(ctx,center,y-8,team(a.side).toUpperCase(),colours[a.side],9);
  label(ctx,center,y+7,a.field+'   +'+a.reserves,bone,12);
 }
 label(ctx,x,y-8,'MOMENTUM','#b6ab92',9);
 label(ctx,x,y+7,lead?team(lead):'Even',colours[lead]||bone,11);
 const note=net.notice;
 if(combat.v.dead||net.result){
  const title=combat.v.dead?'ALMAR HAS FALLEN':!net.result.winner?'STALEMATE':
   net.result.winner==='player'?'VICTORY':'DEFEAT';
  plate(ctx,x,h*.43,264,63);
  label(ctx,x,h*.43-10,title,gold,17);
  label(ctx,x,h*.43+12,combat.v.dead?'Your command has fallen':net.result.reason,bone,11);
 }else if(note&&note.until>combat.clock){
  const text=note.side?team(note.side)+' · '+note.text:note.text;
  plate(ctx,x,61,218,19);label(ctx,x,61,text,colours[note.side]||gold);
 }else if(combat.grace>0){
  plate(ctx,x,61,164,19);label(ctx,x,61,'Fielded   + reserves',bone);
 }
 ctx.restore();
}
