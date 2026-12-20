export function preferredDistance(level){return [2.8,3.1,3.65,4.15,1.95][Math.min(5,Math.max(1,level))-1];}

export function attackSlots(level){return level===5?2:1;}

export function selectAttackers(enemies,p,level,clear){
 const living=enemies.filter(e=>e.hp>0),active=living.filter(e=>['commit','windup','recovery','retreat'].includes(e.mode)&&e.stagger<=0);
 const selected=new Set(active.map(e=>e.id)),capacity=Math.max(0,attackSlots(level)-selected.size);
 const eligible=living.filter(e=>!selected.has(e.id)&&e.stagger<=0&&e.attackCD<=0&&e.mode==='guard'&&Math.hypot(e.x-p.x,e.z-p.z)<=preferredDistance(level)+.8&&clear(e.x,e.z,p.x,p.z));
 eligible.sort((a,b)=>(b.wait||0)-(a.wait||0)||Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z)||a.id-b.id);
 for(const e of eligible.slice(0,capacity))selected.add(e.id);return selected;
}
