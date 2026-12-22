import json,struct,math,base64,hashlib,textwrap
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation
import sys
src=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).with_name('Almar_v0.1.glb'); target=Path(sys.argv[2]) if len(sys.argv)>2 else Path(__file__).with_name('Almar_v0.2.glb'); target.parent.mkdir(parents=True,exist_ok=True)
raw=src.read_bytes(); jl=struct.unpack_from('<I',raw,12)[0]; gltf=json.loads(raw[20:20+jl]); blob=bytearray(raw[28+jl:]); assert len(blob)==gltf['buffers'][0]['byteLength']
joints=gltf['skins'][0]['joints']; names=[gltf['nodes'][n]['name'] for n in joints]; idx=dict(zip(names,joints)); gltf['animations']=[]
# No horizontal root motion. Animation targets are local to the original 25-joint skeleton.
# The entire rotation pose is keyed in each clip to prevent residual poses after interruptions.
neutral={'UpperArm_L':(3,0,13),'UpperArm_R':(-6,0,-13),'Forearm_L':(-7,0,0),'Forearm_R':(-12,0,0),'Chest':(0,0,0)}
def pose(**kw):return {**neutral,**kw}
def acc(a,typ,bounds=False):
 a=np.asarray(a,dtype='<f4'); off=len(blob);blob.extend(a.tobytes());blob.extend(b'\0'*((-len(blob))%4));v=len(gltf['bufferViews']);gltf['bufferViews'].append({'buffer':0,'byteOffset':off,'byteLength':a.nbytes}); o={'bufferView':v,'componentType':5126,'count':len(a),'type':typ};
 if bounds:o.update(min=np.min(a,axis=0).reshape(-1).tolist(),max=np.max(a,axis=0).reshape(-1).tolist())
 gltf['accessors'].append(o);return len(gltf['accessors'])-1

def read_acc(i):
 a=gltf['accessors'][i];v=gltf['bufferViews'][a['bufferView']];ct={5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']];dim={'SCALAR':1,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']];return np.frombuffer(blob,dtype=ct,count=a['count']*dim,offset=v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(a['count'],dim).copy()
a=gltf['meshes'][0]['primitives'][0]['attributes']; body=read_acc(a['POSITION']);weights=read_acc(a['WEIGHTS_0']);joint_ids=read_acc(a['JOINTS_0']);ib=read_acc(gltf['skins'][0]['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1); parents={child:parent for parent,node in enumerate(gltf['nodes']) for child in node.get('children',[])}; local=np.array([gltf['nodes'][n].get('translation',[0,0,0]) for n in joints]); hbody=np.column_stack([body,np.ones(len(body))])
def ground(p):
 mats=[]
 for i,n in enumerate(names):
  m=np.eye(4);m[:3,:3]=Rotation.from_euler('xyz',p.get(n,(0,0,0)),degrees=True).as_matrix();m[:3,3]=local[i]
  mats.append(mats[joints.index(parents[joints[i]])]@m if joints[i] in parents else m)
 mat=np.array(mats)@ib
 y=np.zeros(len(body))
 for j in range(4):y+=weights[:,j]*np.einsum('ij,ij->i',mat[joint_ids[:,j],1,:],hbody)
 return .005-float(y.min())

def clip(name,times,poses):
 assert len(times)==len(poses) and times[0]==0 and all(a<b for a,b in zip(times,times[1:]));assert all(set(p)<=set(names) for p in poses)
 t=acc(times,'SCALAR',True);s=[];c=[]
 for n in names:
  q=Rotation.from_euler('xyz',[p.get(n,(0,0,0)) for p in poses],degrees=True).as_quat();
  for i in range(1,len(q)):
   if np.dot(q[i-1],q[i])<0:q[i]*=-1
  a=acc(q,'VEC4');s.append({'input':t,'output':a,'interpolation':'LINEAR'});c.append({'sampler':len(s)-1,'target':{'node':idx[n],'path':'rotation'}})
 # Ground the feet (or body during a fall); no horizontal root translation.
 a=acc([(0,ground(p),0) for p in poses],'VEC3');s.append({'input':t,'output':a,'interpolation':'LINEAR'});c.append({'sampler':len(s)-1,'target':{'node':idx['Root'],'path':'translation'}})
 gltf['animations'].append({'name':name,'samplers':s,'channels':c})

idle=pose();clip('Idle',[0,.75,1.5,2.25,3],[idle,pose(Chest=(-1.5,0,.8),Head=(0,2,-1),Scarf_02=(2,0,3)),idle,pose(Chest=(1.5,0,-.8),Head=(0,-2,1),Scarf_02=(-2,0,-3)),idle])
for name,amp,shin,arm,lean,duration,side,reverse in [('Walking_A',23,38,12,2,1,0,1),('Running_A',40,65,28,12,.72,0,1),('Walking_Backwards',19,31,9,-3,1,0,-1),('Running_Strafe_Left',24,36,13,4,.85,-1,1),('Running_Strafe_Right',24,36,13,4,.85,1,1)]:
 ps=[]
 for n in range(5):
  a=n*math.pi/2;w=math.cos(a)*amp*reverse;sl=shin*max(0,math.sin(a));sr=shin*max(0,-math.sin(a));z=side*16
  ps.append(pose(Chest=(lean,4*math.cos(a),-side*4),Head=(-lean*.4,0,side*3),Thigh_L=(-w,0,z*math.sin(a)),Thigh_R=(w,0,-z*math.sin(a)),Shin_L=(6+sl,0,0),Shin_R=(6+sr,0,0),Foot_L=(-.4*sl,0,0),Foot_R=(-.4*sr,0,0),UpperArm_L=(arm*math.cos(a),0,13),UpperArm_R=(-arm*math.cos(a)-6,0,-13),Forearm_R=(-20,0,0),Scarf_01=(lean+8,0,0),Scarf_02=(8+6*abs(math.sin(a)),0,5*math.cos(a))))
 clip(name,[0,duration*.25,duration*.5,duration*.75,duration],ps)
# Each normalized contact corresponds to character-state.js's CONTACT value.
def strike(name,contact,wind,hit,follow,base=idle):clip(name,[0,contact*.68,contact,contact+(1-contact)*.32,1],[base,pose(**wind),pose(**hit),pose(**follow),base])
strike('1H_Melee_Attack_Chop',.48,{'Chest':(-8,-27,4),'UpperArm_R':(-100,-18,46),'Forearm_R':(-50,0,0),'UpperArm_L':(-24,0,-20)}, {'Chest':(9,24,-3),'UpperArm_R':(-35,0,-34),'Forearm_R':(-15,0,0),'Thigh_R':(-12,0,0)}, {'Chest':(10,32,-4),'UpperArm_R':(-8,0,-42),'Forearm_R':(-18,0,0)})
strike('1H_Melee_Attack_Slice_Diagonal',.50,{'Chest':(0,30,-3),'UpperArm_R':(-42,0,-45),'Forearm_R':(-38,0,0)}, {'Chest':(3,-30,3),'UpperArm_R':(-66,0,57),'Forearm_R':(-12,0,0),'UpperArm_L':(-26,0,-30)}, {'Chest':(4,-40,3),'UpperArm_R':(-20,0,51),'Forearm_R':(-10,0,0)})
strike('1H_Melee_Attack_Slice_Horizontal',.52,{'Chest':(0,-45,0),'UpperArm_R':(-63,0,70),'Forearm_R':(-32,0,0),'UpperArm_L':(-10,0,-30)}, {'Chest':(5,42,0),'UpperArm_R':(-73,0,-55),'Forearm_R':(-4,0,0),'UpperArm_L':(-34,0,-20)}, {'Chest':(2,54,0),'UpperArm_R':(-48,0,-62),'Forearm_R':(-18,0,0)})
strike('1H_Melee_Attack_Stab',.48,{'Chest':(-3,-19,0),'UpperArm_R':(-34,0,30),'Forearm_R':(-95,0,0),'UpperArm_L':(-28,0,-25)}, {'Chest':(12,10,0),'UpperArm_R':(-85,0,22),'Forearm_R':(-8,0,0),'Thigh_R':(-18,0,0)}, {'Chest':(8,10,0),'UpperArm_R':(-72,0,20),'Forearm_R':(-15,0,0)})
strike('Block_Attack',.45,{'Chest':(-6,-7,0),'UpperArm_L':(-64,0,15),'Forearm_L':(-80,0,0),'UpperArm_R':(-25,0,20)}, {'Chest':(12,12,0),'UpperArm_L':(-87,0,-14),'Forearm_L':(-20,0,0),'UpperArm_R':(-15,0,20)}, {'Chest':(7,14,0),'UpperArm_L':(-62,0,-20),'Forearm_L':(-34,0,0)})
# The heavy variants are available for shared rigs, although Almar uses one-handed attacks.
for name,contact,axis in [('2H_Melee_Attack_Chop',.5,0),('2H_Melee_Attack_Slice',.52,50)]:strike(name,contact,{'Chest':(-6,-axis,0),'UpperArm_R':(-105,0,32),'UpperArm_L':(-95,0,-32),'Forearm_R':(-55,0,0),'Forearm_L':(-55,0,0)}, {'Chest':(12,axis,0),'UpperArm_R':(-40,0,-30),'UpperArm_L':(-50,0,26),'Forearm_R':(-12,0,0),'Forearm_L':(-14,0,0)}, {'Chest':(13,axis*1.1,0),'UpperArm_R':(-24,0,-35),'UpperArm_L':(-25,0,32)})
for name,direction in [('Dodge_Forward',1),('Dodge_Backward',-1),('Dodge_Left',-2),('Dodge_Right',2)]:
 side=0 if abs(direction)==1 else direction/2
 clip(name,[0,.12,.28,.5],[idle,pose(Chest=(26*(1 if direction==1 else -1),0,-20*side),Thigh_L=(-42,0,-12*side),Thigh_R=(-20,0,12*side),Shin_L=(53,0,0),Shin_R=(32,0,0),UpperArm_R=(-35,0,40),Forearm_R=(-50,0,0),Scarf_01=(35,0,0)),pose(Chest=(19,0,-12*side),Thigh_L=(-22,0,-10*side),Thigh_R=(-33,0,10*side),Shin_L=(30,0,0),Shin_R=(45,0,0),UpperArm_R=(-30,0,30),Scarf_02=(40,0,0)),idle])
clip('Spellcast_Long',[0,.25,.6,1],[idle,pose(Chest=(5,0,0),Head=(14,0,0),UpperArm_L=(-36,0,20),Forearm_L=(-78,0,0),UpperArm_R=(-30,0,20),Forearm_R=(-50,0,0)),pose(Chest=(8,0,0),Head=(18,0,0),UpperArm_L=(-42,0,24),Forearm_L=(-72,0,0),UpperArm_R=(-32,0,24),Forearm_R=(-52,0,0)),idle])
clip('Hit_A',[0,.12,.3,.6],[idle,pose(Chest=(-25,6,6),Head=(-18,0,4),UpperArm_L=(22,0,-45),UpperArm_R=(20,0,47),Forearm_R=(-45,0,0),Thigh_R=(-14,0,0),Shin_R=(25,0,0),Scarf_01=(35,0,0)),pose(Chest=(10,0,0),Head=(9,0,0),UpperArm_R=(-12,0,20)),idle])
fall=pose(Root=(-83,0,0),Chest=(4,0,0),Head=(12,0,0),UpperArm_L=(12,0,-28),UpperArm_R=(0,0,29),Forearm_R=(-38,0,0),Thigh_L=(-8,0,0),Shin_L=(15,0,0),Thigh_R=(-8,0,0),Shin_R=(13,0,0));mid=pose(Root=(-35,0,0),Chest=(-18,0,0),UpperArm_L=(20,0,-35),UpperArm_R=(28,0,40),Thigh_L=(-16,0,0),Shin_R=(28,0,0))
clip('Death_A',[0,.22,.52,.9],[idle,mid,fall,fall]);clip('Lie_Down',[0,.3,.8],[idle,mid,fall]);clip('Lie_StandUp',[0,.3,.8],[fall,mid,idle]);
clip('Collapse_Idle',[0,.65,1.3,1.95,2.6],[pose(Chest=(16,0,0),Head=(13,0,0),UpperArm_R=(-6,0,-19),Forearm_R=(-14,0,0)),pose(Chest=(19,0,2),Head=(17,0,-2),UpperArm_R=(-4,0,19),Scarf_02=(3,0,3)),pose(Chest=(16,0,0),Head=(13,0,0)),pose(Chest=(18,0,-2),Head=(17,0,2),Scarf_02=(-3,0,-3)),pose(Chest=(16,0,0),Head=(13,0,0),UpperArm_R=(-6,0,-19),Forearm_R=(-14,0,0))])
# Pack, retaining every original mesh, material, skin, accessor and buffer byte.
gltf['buffers'][0]['byteLength']=len(blob);gltf['asset']['extras']['animation_note']='Original approved prototype geometry; 23 provisional simulation-sampled skeletal clips; no horizontal root motion.'
js=json.dumps(gltf,separators=(',',':'),ensure_ascii=False).encode();js+=b' '*((-len(js))%4); b=bytes(blob); glb=struct.pack('<4sII',b'glTF',2,28+len(js)+len(b))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(b),b'BIN\0')+b
target.write_bytes(glb)
print('Wrote',target,len(glb),'bytes',len(gltf['animations']),'clips')
