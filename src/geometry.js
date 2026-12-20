const V={sub:(a,b)=>a.map((n,i)=>n-b[i]),dot:(a,b)=>a.reduce((s,n,i)=>s+n*b[i],0),cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm:a=>{const l=Math.hypot(...a)||1;return a.map(n=>n/l)}};
const M={
  mul:(a,b)=>{let o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)o[c*4+r]+=a[k*4+r]*b[c*4+k];return o},
  trs:(x,y,z,sx=1,sy=1,sz=1,ry=0,rx=0,rz=0)=>{let c=Math.cos(ry),s=Math.sin(ry),a=Math.cos(rx),b=Math.sin(rx),d=Math.cos(rz),e=Math.sin(rz);return new Float32Array([(c*d+s*b*e)*sx,a*e*sx,(-s*d+c*b*e)*sx,0,(-c*e+s*b*d)*sy,a*d*sy,(s*e+c*b*d)*sy,0,s*a*sz,-b*sz,c*a*sz,0,x,y,z,1])},
  view:(eye,target)=>{let z=V.norm(V.sub(eye,target)),x=V.norm(V.cross([0,1,0],z)),y=V.cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-V.dot(x,eye),-V.dot(y,eye),-V.dot(z,eye),1])},
  ortho:(w,h,n=.1,f=100)=>new Float32Array([1/w,0,0,0,0,1/h,0,0,0,0,-2/(f-n),0,0,0,-(f+n)/(f-n),1])
};
const rgb=h=>{h=h.replace('#','');return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255)};
function geometry(){const p=[];const tri=(a,b,c)=>{let n=V.norm(V.cross(V.sub(b,a),V.sub(c,a)));for(const v of [a,b,c])p.push(...v,...n)};const quad=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d)};return {p,tri,quad}}
function cube(){let g=geometry(),q=g.quad,a=-.5,b=.5;q([a,a,b],[b,a,b],[b,b,b],[a,b,b]);q([b,a,a],[a,a,a],[a,b,a],[b,b,a]);q([b,a,b],[b,a,a],[b,b,a],[b,b,b]);q([a,a,a],[a,a,b],[a,b,b],[a,b,a]);q([a,b,b],[b,b,b],[b,b,a],[a,b,a]);q([a,a,a],[b,a,a],[b,a,b],[a,a,b]);return g.p}
function cylinder(n=12,rt=.5,rb=.5){let g=geometry();for(let i=0;i<n;i++){let a=i*Math.PI*2/n,b=(i+1)*Math.PI*2/n;let p=[rb*Math.cos(a),-.5,rb*Math.sin(a)],q=[rb*Math.cos(b),-.5,rb*Math.sin(b)],r=[rt*Math.cos(b),.5,rt*Math.sin(b)],s=[rt*Math.cos(a),.5,rt*Math.sin(a)];g.quad(p,s,r,q);g.tri([0,.5,0],r,s);g.tri([0,-.5,0],p,q)}return g.p}
function sphere(n=10,m=7){let g=geometry();const v=(i,j)=>{let a=i*2*Math.PI/n,b=j*Math.PI/m;return [.5*Math.sin(b)*Math.cos(a),.5*Math.cos(b),.5*Math.sin(b)*Math.sin(a)]};for(let j=0;j<m;j++)for(let i=0;i<n;i++){let a=v(i,j),b=v(i+1,j),c=v(i+1,j+1),d=v(i,j+1);g.quad(a,b,c,d)}return g.p}

export { V, M, rgb, cube, cylinder, sphere };
