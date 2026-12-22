import numpy as np, math, json, struct, os
from pathlib import Path
from scipy.spatial.transform import Rotation
OUT=Path(__file__).parent
# Original procedural humanoid, metres, Y up, face +Z. A-pose.
J=[]; parents=[]; pos=[]
def bone(name,p,parent=None):
 J.append(name); parents.append(J.index(parent) if parent else -1);pos.append(np.array(p,dtype=float));return len(J)-1
bone('Root',(0,0,0));bone('Pelvis',(0,.89,0),'Root');bone('Spine',(0,1.055,0),'Pelvis');bone('Chest',(0,1.245,0),'Spine');bone('Neck',(0,1.435,0),'Chest');bone('Head',(0,1.51,0),'Neck')
for s,side in [(-1,'L'),(1,'R')]:
 bone('Clavicle_'+side,(s*.075,1.37,0),'Chest');bone('UpperArm_'+side,(s*.183,1.358,0),'Clavicle_'+side);bone('Forearm_'+side,(s*.314,1.105,.005),'UpperArm_'+side);bone('Hand_'+side,(s*.426,.875,.025),'Forearm_'+side)
 bone('Thigh_'+side,(s*.088,.885,0),'Pelvis');bone('Shin_'+side,(s*.098,.493,.012),'Thigh_'+side);bone('Foot_'+side,(s*.103,.105,-.006),'Shin_'+side);bone('Toe_'+side,(s*.103,.046,.10),'Foot_'+side)
bone('Scarf_01',(.075,1.415,-.092),'Chest');bone('Scarf_02',(.107,1.185,-.133),'Scarf_01');bone('Scarf_03',(.129,.985,-.142),'Scarf_02')
P=np.array(pos); N=len(J)
M=[]
# use coherent matte vertex colours with mild cloth variation
palette={'skin':'#c69c83','hair':'#392d29','hairlight':'#594239','cloth':'#515d68','clothdark':'#38434e','pants':'#4a4641','leather':'#544033','trim':'#84674c','belt':'#3d312a','steel':'#96999a','brass':'#a48a61','scarf':'#783d3c','scarfdeep':'#542e31','boot':'#47372f','sole':'#292522','eye':'#d7c6b6','iris':'#5f5545','black':'#282424','lip':'#996f64','scar':'#be887b'}
def col(c):
 c=palette.get(c,c).lstrip('#');return np.array([int(c[i:i+2],16)/255 for i in [0,2,4]])
def weights(names):
 if isinstance(names,str):return [(J.index(names),1.)]
 return [(J.index(n),w) for n,w in names if w>1e-6]
def blend(y, knots):
 if y<=knots[0][0]:return knots[0][1]
 for (a,wa),(b,wb) in zip(knots,knots[1:]):
  if y<=b:
   t=(y-a)/(b-a);t=t*t*(3-2*t)
   return [(wa,1-t),(wb,t)]
 return knots[-1][1]
def mesh(name,v,f,color,wt,variation=.025, group='body'):
 v=np.array(v,float); f=np.array(f,np.int32);n=np.zeros_like(v)
 # weighted vertex normals; index winding outward supplied by generators
 fn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]])
 for i in range(3):np.add.at(n,f[:,i],fn)
 n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
 if callable(color): cs=np.array([col(color(p)) for p in v])
 else:cs=np.tile(col(color),(len(v),1))
 noise=1+variation*(np.sin(v[:,0]*113+v[:,1]*87+v[:,2]*51)+.45*np.cos(v[:,2]*173-v[:,1]*29))
 cs=np.clip(cs*noise[:,None],0,1)
 j=np.zeros((len(v),4),np.uint16);w=np.zeros((len(v),4),np.float32)
 for i,p in enumerate(v):
  ww=weights(wt(p) if callable(wt) else wt)
  for k,(b,a) in enumerate(ww[:4]):j[i,k]=b;w[i,k]=a
  w[i]/=w[i].sum()
 M.append(dict(name=name,v=v,f=f,n=n,c=cs,j=j,w=w,group=group))
# elliptical sections along y, coordinates (y, centerX, centerZ, xRadius,zRadius)
def rings(name,sections,c,wt,n=24,mod=None,group='body'):
 v=[]
 for y,x,z,rx,rz in sections:
  for i in range(n):
   t=2*np.pi*i/n; p=np.array([x+rx*np.sin(t),y,z+rz*np.cos(t)])
   if mod is not None:p=mod(p,t,rx,rz)
   v.append(p)
 f=[]
 for k in range(len(sections)-1):
  for i in range(n):
   a=k*n+i;b=k*n+(i+1)%n;d=(k+1)*n+i;e=(k+1)*n+(i+1)%n
   f += [(a,b,d),(b,e,d)]
 # bottom and top caps
 for k,flip in [(0,True),(len(sections)-1,False)]:
  ix=len(v);v.append(np.mean(v[k*n:(k+1)*n],axis=0))
  for i in range(n):
   a=k*n+i;b=k*n+(i+1)%n;f.append((ix,b,a) if flip else (ix,a,b))
 mesh(name,v,f,c,wt,group=group)
def tube(name,sections,c,wt,n=12,group='body'):
 # (center, width across local u, depth across v), tangent follows centerline
 p=np.array([a[0] for a in sections]); v=[]
 for k,(p0,r1,r2) in enumerate(sections):
  t=p[min(k+1,len(p)-1)]-p[max(0,k-1)];t/=np.linalg.norm(t);ref=np.array([0,0,1.])
  if abs(t@ref)>.95:ref=np.array([1.,0,0])
  u=np.cross(t,ref);u/=np.linalg.norm(u); vv=np.cross(t,u)
  for i in range(n):
   a=2*np.pi*i/n;v.append(p0+r1*np.cos(a)*u+r2*np.sin(a)*vv)
 f=[]
 for k in range(len(p)-1):
  for i in range(n):
   a=k*n+i;b=k*n+(i+1)%n;d=(k+1)*n+i;e=(k+1)*n+(i+1)%n;f.extend([(a,b,d),(b,e,d)])
 for k,flip in [(0,True),(len(p)-1,False)]:
  ix=len(v);v.append(p[k]);
  for i in range(n):
   a=k*n+i;b=k*n+(i+1)%n;f.append((ix,b,a) if flip else (ix,a,b))
 mesh(name,v,f,c,wt,group=group)
def ell(name,p,r,c,wt,n=20,k=12,group='body',tilt=None):
 # use poles with near-zero radii
 v=[];f=[]
 for i in range(k+1):
  t=np.pi*i/k; y=-np.cos(t);rr=max(.0001,np.sin(t))
  for j in range(n):
   a=2*np.pi*j/n;v.append([r[0]*rr*np.sin(a),r[1]*y,r[2]*rr*np.cos(a)])
 v=np.array(v);v=v@tilt.T if tilt is not None else v;v+=np.array(p)
 for i in range(k):
  for j in range(n):
   a=i*n+j;b=i*n+(j+1)%n;d=a+n;e=b+n;f.extend([(a,b,d),(b,e,d)])
 mesh(name,v,f,c,wt,group=group)
def ribbon(name,points,width,depth,c,wt,group='body'):
 # a physical rounded strap, width on tangent plane
 tube(name,[(p,width/2,depth/2) for p in points],c,wt,8,group)
def box(name,p,sz,c,wt,group='body'):
 p=np.array(p); x,y,z=np.array(sz)/2; v=p+np.array([[-x,-y,-z],[x,-y,-z],[x,y,-z],[-x,y,-z],[-x,-y,z],[x,-y,z],[x,y,z],[-x,y,z]])
 f=[(0,2,1),(0,3,2),(4,5,6),(4,6,7),(0,4,7),(0,7,3),(1,2,6),(1,6,5),(3,7,6),(3,6,2),(0,1,5),(0,5,4)]
 mesh(name,v,f,c,wt,group=group)
# Body/torso: compact 7.5 heads, moderate shoulders, functional musculature.
trunk=lambda p:blend(p[1],[(.89,'Pelvis'),(1.05,'Spine'),(1.28,'Chest'),(1.43,'Chest')])
rings('Tunic torso',[(.855,0,0,.135,.086),(.91,0,0,.142,.094),(.99,0,.001,.119,.078),(1.075,0,.004,.119,.081),(1.19,0,.003,.149,.093),(1.28,0,0,.168,.099),(1.345,0,0,.168,.088),(1.388,0,0,.136,.072),(1.42,0,0,.061,.049)],'cloth',trunk,36)
# Leather vest, tailored open coat. Shaped torso fitted but not skeletal.
rings('Fitted leather cuirass',[(.987,0,0,.123,.082),(1.045,0,0,.125,.088),(1.14,0,.001,.146,.101),(1.235,0,0,.171,.107),(1.31,0,0,.176,.101),(1.35,0,0,.148,.085),(1.38,0,0,.086,.055)],'leather',trunk,36)
# blue exposed tunic center panel on chest, collar
ribbon('Tunic front opening',[(0,1.36,.092),(0,1.25,.117),(0,1.15,.110),(0,1.03,.098)],.045,.012,'clothdark',trunk)
# crossed harness front/back with slight sculpted curvature
for sign in [-1,1]:
 for front in [-1,1]:
  points=[(sign*.135,1.345,front*.077),(sign*.085,1.28,front*.103),(sign*.038,1.22,front*.112),(-sign*.025,1.15,front*.106),(-sign*.085,1.07,front*.083)]
  ribbon('Harness strap',points,.035,.012,'trim',trunk)
  ribbon('Harness edge',[(x+.012,y,z+front*.005) for x,y,z in points],.004,.003,'belt',trunk)
# belts and buckles
rings('Waist belt',[(.965,0,0,.130,.090),(1.015,0,0,.128,.088)],'belt','Pelvis',36)
rings('Lower sword belt',[(.916,0,0,.147,.097),(.949,0,0,.140,.093)],'leather','Pelvis',36)
for yy,zz in [(0.989,.096),(.933,.104)]:
 for x in [-.025,.025]:box('Buckle side',(x,yy,zz),(.006,.032,.009),'brass','Pelvis')
 for y in [yy-.015,yy+.015]:box('Buckle bar',(0,y,zz),(.054,.005,.009),'brass','Pelvis')
 box('Buckle pin',(0,yy,zz+.003),(.031,.004,.004),'brass','Pelvis')
# asymmetric split coat skirts. Separate curved panels with layered trim.
for idx,(lo,hi) in enumerate([(-1.32,-.13),(.13,1.32),(1.32,3.0),(-3.0,-1.32)]):
 vv=[]; ff=[]; steps=12; ys=[.956,.89,.77,.65,.56 if idx==0 else .60 if idx==1 else .635];
 for k,y in enumerate(ys):
  r=[.141,.163,.173,.178,.182][k];rz=[.098,.107,.116,.13,.14][k]
  for i in range(steps+1):
   a=lo+(hi-lo)*i/steps; yy=y+(.045*(i/steps) if k>=3 else 0);vv.append((r*np.sin(a),yy,rz*np.cos(a)))
 for k in range(len(ys)-1):
  for i in range(steps):
   a=k*(steps+1)+i;b=a+1;d=a+steps+1;e=d+1;ff.extend([(a,d,b),(b,d,e)])
 # panels are double-sided and have explicit normals
 wt=lambda p: [('Pelvis',.85),('Thigh_R' if p[0]>0 else 'Thigh_L',.15)] if p[1]<.84 else 'Pelvis'
 mesh('Split tunic skirt '+str(idx),vv,ff,'clothdark' if idx>1 else 'cloth',wt)
 ribbon('Skirt stitched hem',vv[-(steps+1):],.008,.005,'trim',wt)
# pouch and seams
for s in [-1,1]:
 ell('Utility pouch',(s*.137,.89,.061),(.047,.071,.036),'leather','Pelvis',16,8)
 box('Pouch flap',(s*.138,.912,.092),(.076,.043,.012),'trim','Pelvis')
 ell('Pouch stud',(s*.138,.898,.102),(.009,.009,.004),'brass','Pelvis',10,6)
# neck/head
rings('Neck',[(1.39,0,0,.051,.041),(1.44,0,0,.046,.043),(1.49,0,.006,.043,.043),(1.53,0,.004,.047,.045)],'skin',lambda p:blend(p[1],[(1.39,'Chest'),(1.46,'Neck'),(1.53,'Head')]),28)
# face has sculpted nose and orbital indentation rather than a sphere
headsections=[(1.493,0,.016,.027,.037),(1.505,0,.011,.042,.053),(1.525,0,.003,.061,.066),(1.55,0,.002,.071,.072),(1.568,0,.002,.079,.077),(1.588,0,.000,.081,.082),(1.606,0,-.002,.08,.079),(1.628,0,-.004,.081,.083),(1.65,0,-.004,.083,.086),(1.675,0,-.007,.078,.079),(1.694,0,-.009,.061,.063),(1.707,0,-.009,.036,.038),(1.715,0,-.009,.003,.004)]
def facial(p,t,rx,rz):
 x,y,z=p
 if np.cos(t)>0:
  z+=.018*np.exp(-(x/.017)**2-((y-1.588)/.018)**2)*np.cos(t)
  z+=.008*np.exp(-(x/.023)**2-((y-1.55)/.012)**2)
  z-=.007*np.exp(-((abs(x)-.038)/.024)**2-((y-1.612)/.012)**2)
 return np.array([x,y,z])
rings('Sculpted face',headsections,'skin','Head',64,facial)
# ears, expressive almond eyes, brow, mouth and scar; all attached to head.
for s in [-1,1]:
 ell('Ear',(s*.079,1.592,-.003),(.014,.029,.016),'skin','Head',16,10)
 ell('Ear inset',(s*.086,1.594,.006),(.006,.016,.008),'#aa806c','Head',12,8)
 # eye shape defined as small curved almond; front rests on face
 x=s*.034; z=.073
 ell('Eye socket',(x,1.612,z),(.023,.007,.0045),'#80665d','Head',24,10)
 ell('Eye white',(x,1.612,z+.003),(.019,.0055,.0035),'eye','Head',24,10)
 ell('Iris',(x,1.612,z+.0065),(.0062,.0053,.0015),'iris','Head',16,8)
 ell('Pupil',(x,1.612,z+.0078),(.0028,.0038,.0008),'black','Head',12,6)
 ell('Eye glint',(x-.002,1.615,z+.0086),(.0012,.0012,.0007),'#eee6da','Head',8,6)
 ribbon('Upper eyelid',[(x-.019,1.612,z+.001),(x-.010,1.617,z+.006),(x+.004,1.618,z+.007),(x+.019,1.613,z+.002)],.0035,.003,'hair','Head')
 ribbon('Brow',[(x-s*.024,1.629,.073),(x-s*.009,1.635,.080),(x+s*.008,1.636,.079),(x+s*.023,1.631,.065)],.007,.005,'hair','Head')
 ribbon('Under-eye scar',[(s*.055,1.6,.067),(s*.047,1.589,.075),(s*.040,1.579,.078)],.0025,.0015,'scar','Head')
# small nostrils, lips, mouth line
for s in [-1,1]:ell('Nostril',(s*.008,1.582,.094),(.0029,.0015,.001),'#906c60','Head',12,6)
ell('Lower lip',(0,1.55,.077),(.019,.0035,.003),'lip','Head',24,10)
ribbon('Mouth line',[(-.022,1.553,.074),(-.009,1.554,.080),(0,1.553,.081),(.009,1.554,.080),(.022,1.553,.074)],.0022,.002,'#69473f','Head')
# hair cap, stylized sweeping waves. dark base wraps behind ears; sculpted locks frame face.
rings('Hair crown',[(1.57,0,-.027,.073,.060),(1.60,0,-.026,.091,.073),(1.635,0,-.013,.097,.088),(1.666,0,-.012,.098,.097),(1.699,0,-.014,.088,.09),(1.724,0,-.016,.057,.061),(1.74,0,-.015,.004,.005)],'hair','Head',40,lambda p,t,rx,rz:np.array([p[0],p[1]+(.030*max(0,np.cos(t)) if p[1]<1.64 else 0),p[2]-.033*max(0,np.cos(t)) if p[1]<1.65 else p[2]]))
# tapered wavy locks. Use several overlapping lobes, avoid covering both eyes.
locks=[[(.002,1.728,.006),(-.028,1.706,.062),(-.053,1.674,.082),(-.070,1.645,.066),(-.060,1.626,.059)],[(.019,1.729,.017),(.036,1.707,.066),(.018,1.674,.094),(-.003,1.648,.092),(-.020,1.631,.077)],[(.045,1.717,.001),(.069,1.691,.043),(.073,1.66,.067),(.058,1.634,.070),(.052,1.623,.061)],[(-.025,1.727,-.023),(-.061,1.71,.003),(-.091,1.675,.03),(-.094,1.641,.019),(-.083,1.61,.008)],[(-.05,1.705,-.034),(-.088,1.68,-.023),(-.099,1.648,-.018),(-.092,1.611,-.023),(-.072,1.581,-.04)],[(.057,1.706,-.03),(.089,1.68,-.015),(.101,1.643,-.015),(.094,1.61,-.028),(.072,1.579,-.044)]]
for i in range(7):
 a=(i/6)*np.pi; s=np.sin(a);x=np.cos(a)
 locks.append([(x*.052,1.713,-.048-s*.013),(x*.083,1.687,-.061-s*.013),(x*.09,1.647,-.068-s*.026),(x*.08,1.613,-.064-s*.023),(x*.055,1.575,-.047-s*.026)])
for i,ls in enumerate(locks):
 tube('Wavy hair lock '+str(i),[(p,r,r*.61) for p,r in zip(ls,[.016,.023,.020,.013,.002])],'#48352e' if i in [0,3,7,10] else 'hair','Head',12)
# Fine sculpted ridges break up the larger hair locks without texture dependencies.
for i in range(9):
 a=(i/8)*2*np.pi; x=np.sin(a); z=np.cos(a)
 if z>.65:continue
 pts=[(x*.046,1.724,-.012+z*.040),(x*.080,1.696,-.012+z*.068),(x*.099,1.66,-.012+z*.082),(x*.092,1.624,-.012+z*.072),(x*.071,1.60,-.012+z*.053)]
 tube('Hair ridge '+str(i),[(q,r,r*.65) for q,r in zip(pts,[.003,.009,.009,.006,.001])],'#43312c','Head',9)
# Scarf: fitted folded rings with tapered separate tails, independent chain.
def scarfmod(p,t,rx,rz):
 return np.array([p[0],p[1]+.012*np.sin(2*t+.8)+.004*np.cos(5*t),p[2]])
for i in range(3):
 y=1.365+i*.026; r=.098-i*.009
 rings('Scarf wrap '+str(i),[(y-.024,0,0,r,.067),(y,0,.003,r+.015,.080),(y+.025,0,0,r-.004,.071)],'scarf' if i!=1 else 'scarfdeep','Chest',36,scarfmod,group='scarf')
for i,(xx,zz,end) in enumerate([(.095,-.112,.91),(.04,-.118,1.015)]):
 sec=[((xx,1.40,zz),.048,.013),((xx+.014,1.28,zz-.025),.058,.009),((xx+.022,1.13,zz-.033),.054,.008),((xx+.033,end+.055,zz-.029),.043,.006),((xx+.028,end,zz-.037),.024,.004)]
 tube('Scarf tail '+str(i),sec,'scarf',lambda p:blend(p[1],[(.94,'Scarf_03'),(1.185,'Scarf_02'),(1.415,'Scarf_01')]),16,'scarf')
# Arms, legs, gloves/boots
for s,side in [(-1,'L'),(1,'R')]:
 A='UpperArm_'+side; F='Forearm_'+side; H='Hand_'+side; T='Thigh_'+side; S='Shin_'+side; Ft='Foot_'+side
 aw=lambda p:blend(p[1],[(.85,H),(1.02,F),(1.10,F),(1.16,A),(1.39,A)])
 tube('Tunic sleeve '+side,[((s*.173,1.36,0),.064,.067),((s*.21,1.30,0),.067,.066),((s*.255,1.22,0),.054,.052),((s*.304,1.125,.004),.048,.046),((s*.326,1.08,.007),.048,.046),((s*.35,1.028,.012),.042,.040)],'cloth',aw,24)
 tube('Rolled cuff '+side,[((s*.328,1.074,.007),.051,.049),((s*.348,1.035,.011),.049,.045)],'trim',aw,20)
 tube('Forearm skin '+side,[((s*.347,1.034,.010),.037,.038),((s*.372,.98,.014),.033,.033),((s*.425,.876,.025),.024,.023)],'skin',aw,20)
 tube('Leather bracer '+side,[((s*.37,.995,.013),.040,.041),((s*.39,.95,.018),.038,.037),((s*.419,.89,.022),.032,.030)],'leather',aw,20)
 for yy,xx in [(0.985,.375),(.933,.401),(.899,.416)]:
  tube('Bracer band', [((s*(xx-.004),yy+.009,.016),.038,.039),((s*(xx+.004),yy-.009,.019),.037,.037)],'trim',aw,16)
 # small shoulder layered cap
 ell('Shoulder leather '+side,(s*.188,1.379,-.004),(.073,.051,.080),'leather',A,20,10)
 # palm, gloves, fingers narrow but anatomically proportioned
 tube('Gloved hand '+side,[((s*.423,.883,.025),.025,.023),((s*.448,.837,.029),.029,.018),((s*.466,.805,.033),.024,.016)],'leather',H,18)
 for j in range(4):
  z=.012+j*.013; leng=[.035,.043,.039,.030][j]; base=np.array([s*(.463+j*.001),.811,z]);end=base+np.array([s*.013,-leng,.009]);
  tube('Finger '+side,[(base,.007,.006),(base*.45+end*.55,.0065,.0055),(end,.0037,.0037)],'skin',H,10)
 tube('Thumb '+side,[((s*.433,.84,.052),.012,.010),((s*.443,.816,.067),.010,.009),((s*.462,.797,.064),.006,.006)],'skin',H,10)
 lw=lambda p:blend(p[1],[(.075,Ft),(.18,S),(.44,S),(.55,T),(.89,T)])
 tube('Trouser leg '+side,[((s*.086,.90,0),.080,.080),((s*.091,.81,0),.080,.079),((s*.094,.68,.004),.064,.065),((s*.097,.53,.013),.050,.051),((s*.101,.473,.009),.049,.052),((s*.104,.36,-.002),.054,.052),((s*.104,.25,-.006),.043,.041)],'pants',lw,24)
 # calf boot, fitted silhouette and straps
 rings('Boot shaft '+side,[(.085,s*.103,-.012,.043,.049),(.155,s*.103,-.012,.043,.051),(.24,s*.104,-.010,.052,.054),(.32,s*.104,-.008,.058,.060),(.38,s*.103,-.006,.054,.058)],'boot',lw,24)
 rings('Boot cuff '+side,[(.327,s*.104,-.008,.063,.065),(.386,s*.103,-.006,.064,.067)],'leather',S,24)
 # foot shape with defined toe and flattened sole
 rings('Boot foot '+side,[(.015,s*.103,.040,.051,.106),(.029,s*.103,.043,.057,.108),(.054,s*.103,.043,.055,.107),(.083,s*.103,.020,.048,.077),(.125,s*.103,-.008,.041,.045)],'boot',Ft,28)
 rings('Boot sole '+side,[(.005,s*.103,.043,.053,.108),(.024,s*.103,.043,.058,.112)],'sole',Ft,28)
 for y in [.18,.27]:rings('Boot strap '+side,[(y-.012,s*.103,-.010,.057,.058),(y+.010,s*.103,-.010,.058,.059)],'trim',S,24)
# Sword in right hand: separate mesh and skin rigid to hand. Drawn blade down/outward from palm.
# weapon is model-space geometry weighted wholly to hand; can be replaced without affecting skin.
origin=np.array([.454,.833,.055]);axis=np.array([.19,-.98,.055]);axis/=np.linalg.norm(axis);u=np.cross(axis,[0,0,1]);u/=np.linalg.norm(u);d=np.cross(axis,u)
def swordpoint(t,w=0,z=0):return origin+axis*t+u*w+d*z
v=[];f=[]
for t,width,thick in [( .085,.024,.0045),(.12,.025,.0045),(.68,.021,.0035),(.78,.011,.002),(.795,.0005,.0005)]:
 v.extend([swordpoint(t,-width,0),swordpoint(t,0,thick),swordpoint(t,width,0),swordpoint(t,0,-thick)])
for i in range(4):
 for j in range(4):
  a=i*4+j;b=i*4+(j+1)%4;dd=a+4;e=b+4;f.extend([(a,b,dd),(b,e,dd)])
mesh('Sword blade',v,f,'steel','Hand_R',group='weapon')
tube('Sword grip',[(swordpoint(-.105),.012,.012),(swordpoint(.085),.012,.012)],'belt','Hand_R',12,'weapon')
tube('Crossguard',[(swordpoint(.083,-.085),.008,.009),(swordpoint(.084,0),.013,.011),(swordpoint(.083,.085),.008,.009)],'brass','Hand_R',12,'weapon')
ell('Pommel',swordpoint(-.115),(.018,.018,.018),'brass','Hand_R',16,8,'weapon')
# GLB packing. Linear RGB vertex colors, 3 separate skinned meshes / materials.
blob=bytearray();views=[];access=[]
def acc(arr,component,typ,target=None,bounds=False):
 arr=np.ascontiguousarray(arr);off=len(blob);blob.extend(arr.tobytes());blob.extend(b'\0'*((-len(blob))%4));view={'buffer':0,'byteOffset':off,'byteLength':arr.nbytes};
 if target:view['target']=target
 views.append(view);a={'bufferView':len(views)-1,'componentType':component,'count':len(arr),'type':typ}
 if bounds:a.update(min=np.min(arr,axis=0).reshape(-1).tolist(),max=np.max(arr,axis=0).reshape(-1).tolist())
 access.append(a);return len(access)-1
nodes=[]
for i,name in enumerate(J):
 p=P[i]-(P[parents[i]] if parents[i]>=0 else 0);node={'name':name,'translation':p.tolist()};child=[k for k,pa in enumerate(parents) if pa==i];
 if child:node['children']=child
 nodes.append(node)
materials=[{'name':'Matte painted fabrics, leather and skin','doubleSided':True,'pbrMetallicRoughness':{'baseColorFactor':[1,1,1,1],'metallicFactor':0,'roughnessFactor':.9}},{'name':'Scarf fabric','doubleSided':True,'pbrMetallicRoughness':{'baseColorFactor':[1,1,1,1],'metallicFactor':0,'roughnessFactor':1}},{'name':'Sword','doubleSided':True,'pbrMetallicRoughness':{'baseColorFactor':[1,1,1,1],'metallicFactor':.25,'roughnessFactor':.53}}]
meshes=[]; scene=[0]
for mi,group in enumerate(['body','scarf','weapon']):
 ms=[m for m in M if m['group']==group];v=np.concatenate([m['v'] for m in ms]);nn=np.concatenate([m['n'] for m in ms]);cc=np.concatenate([m['c'] for m in ms]);cc=np.where(cc<=.04045,cc/12.92,((cc+.055)/1.055)**2.4);jj=np.concatenate([m['j'] for m in ms]);ww=np.concatenate([m['w'] for m in ms]);fs=[];off=0
 for m in ms:fs.append(m['f']+off);off+=len(m['v'])
 ff=np.concatenate(fs).astype(np.uint32);attr={'POSITION':acc(v.astype('<f4'),5126,'VEC3',34962,True),'NORMAL':acc(nn.astype('<f4'),5126,'VEC3',34962),'COLOR_0':acc(cc.astype('<f4'),5126,'VEC3',34962),'JOINTS_0':acc(jj.astype('<u2'),5123,'VEC4',34962),'WEIGHTS_0':acc(ww.astype('<f4'),5126,'VEC4',34962)};ind=acc(ff.reshape(-1),5125,'SCALAR',34963)
 meshes.append({'name':group.title(),'primitives':[{'attributes':attr,'indices':ind,'material':mi,'mode':4}]});scene.append(len(nodes));nodes.append({'name':group.title()+'_Skinned','mesh':mi,'skin':0})
 print(group,len(v),'vertices',len(ff),'triangles')
ib=[]
for p in P:
 m=np.eye(4);m[:3,3]=-p;ib.append(m.T.reshape(16))
ibm=acc(np.array(ib,dtype='<f4'),5126,'MAT4');skins=[{'name':'Rhoia_Humanoid_A','joints':list(range(N)),'inverseBindMatrices':ibm,'skeleton':0}]
# Demo clips: local joint rotations; no root translation, runtime controls movement.
animations=[]
def clip(name,times,tracks):
 t=acc(np.array(times,dtype='<f4'),5126,'SCALAR',bounds=True);ss=[];ch=[]
 for joint,eulers in tracks.items():
  q=Rotation.from_euler('xyz',eulers,degrees=True).as_quat().astype('<f4');a=acc(q,5126,'VEC4');ss.append({'input':t,'output':a,'interpolation':'LINEAR'});ch.append({'sampler':len(ss)-1,'target':{'node':J.index(joint),'path':'rotation'}})
 animations.append({'name':name,'samplers':ss,'channels':ch})
clip('Idle',[0,.75,1.5,2.25,3],{'Chest':[(0,0,0),(-1.2,0,.6),(0,0,0),(1.2,0,-.6),(0,0,0)],'Head':[(0,0,0),(0,2,-1),(0,0,0),(0,-2,1),(0,0,0)],'Scarf_02':[(0,0,0),(2,0,3),(0,0,0),(-2,0,-3),(0,0,0)]})
clip('Walk',[0,.25,.5,.75,1],{'Thigh_L':[(-24,0,0),(0,0,0),(24,0,0),(0,0,0),(-24,0,0)],'Thigh_R':[(24,0,0),(0,0,0),(-24,0,0),(0,0,0),(24,0,0)],'Shin_L':[(6,0,0),(40,0,0),(8,0,0),(0,0,0),(6,0,0)],'Shin_R':[(8,0,0),(0,0,0),(6,0,0),(40,0,0),(8,0,0)],'UpperArm_L':[(15,0,0),(0,0,0),(-15,0,0),(0,0,0),(15,0,0)],'UpperArm_R':[(-15,0,0),(0,0,0),(15,0,0),(0,0,0),(-15,0,0)],'Chest':[(0,4,0),(0,0,0),(0,-4,0),(0,0,0),(0,4,0)],'Scarf_02':[(6,0,3),(12,0,0),(6,0,-3),(12,0,0),(6,0,3)]})
clip('Sword_Attack_Demo',[0,.25,.4,.5,.7],{'Chest':[(0,0,0),(0,-30,0),(0,20,0),(0,32,0),(0,0,0)],'UpperArm_R':[(0,0,0),(-40,0,55),(-70,0,-20),(-20,0,-45),(0,0,0)],'Forearm_R':[(0,0,0),(-45,0,0),(-10,0,0),(-20,0,0),(0,0,0)],'UpperArm_L':[(0,0,0),(10,0,-20),(-15,0,15),(0,0,10),(0,0,0)]})
gltf={'asset':{'version':'2.0','generator':'Sight\'s Edge Softworks — Almar procedural prototype','extras':{'height_m':1.74,'status':'provisional, original geometry from approved concept; not production sculpt'}},'scene':0,'scenes':[{'nodes':scene}],'nodes':nodes,'meshes':meshes,'skins':skins,'materials':materials,'animations':animations,'buffers':[{'byteLength':len(blob)}],'bufferViews':views,'accessors':access}
js=json.dumps(gltf,separators=(',',':')).encode();js+=b' '*((-len(js))%4);binbytes=bytes(blob);out=struct.pack('<4sII',b'glTF',2,12+8+len(js)+8+len(binbytes))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(binbytes),b'BIN\0')+binbytes
(OUT/'Almar_v0.1.glb').write_bytes(out)
# Save raw geometry for offline rendering / validation.
v=np.concatenate([m['v'] for m in M]);nn=np.concatenate([m['n'] for m in M]);cc=np.concatenate([m['c'] for m in M]);fs=[];off=0
for m in M:fs.append(m['f']+off);off+=len(m['v'])
np.savez_compressed(OUT/'geometry.npz',v=v,n=nn,c=cc,f=np.concatenate(fs),j=np.concatenate([m['j'] for m in M]),w=np.concatenate([m['w'] for m in M]),p=P,parents=parents)
print('GLB',len(out),'bytes','joints',N,'height',v[v[:,1]>0,1].max())
