# The body with its weights, faces and the game's pose as numbers, for figure.py.
#   python tools/hero/figure_rig.py WORK OUT.npz    (Python with bpy; WORK is .scratch/body with finished.blend and shapes.npz)
import bpy,sys,os,math,re,numpy as np
from mathutils import Vector,Matrix,Quaternion
B=sys.argv[1].rstrip('/')+'/'
bpy.ops.wm.open_mainfile(filepath=B+'finished.blend')
O=bpy.data.objects; rig=[o for o in O if o.type=='ARMATURE'][0]; K=1/1.06
src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'export.py'),encoding='utf8').read()
a=src.index("bpy.context.view_layer.objects.active=rig; R=rig.data.bones"); b=src.index("# ---------- lashes (hair.py)")
exec(src[a:b],globals())
SH=np.load(B+'shapes.npz'); SHAPES=['female','asian','asian_f']
JN=[str(x) for x in SH['names']]
ORD=[b for b in rig.data.bones]; ORD.sort(key=lambda b:len(b.parent_recursive)); names=[b.name for b in ORD]
H0=np.array([b.head_local[:] for b in ORD]); M0=np.array([np.array(PB[b.name].matrix@b.matrix_local.inverted()) for b in ORD]); par=np.array([names.index(b.parent.name) if b.parent else -1 for b in ORD])
o=O['skin']; me=o.data; n=len(me.vertices); W=np.zeros((n,len(names)),np.float32); gi={g.index:names.index(g.name) for g in o.vertex_groups if g.name in names}
for v in me.vertices:
    for g in v.groups:
        if g.group in gi: W[v.index,gi[g.group]]=g.weight
GN=list(G); S=np.zeros((len(names),len(GN)),np.float32)
for i,nm in enumerate(names):
    for k,v in share(nm).items(): S[i,GN.index(k)]=v
body=set(SH['body'].tolist()); uv=me.uv_layers.active.data
F=[];U=[]
for p in me.polygons:
    if all(v in body for v in p.vertices): F.append(list(p.vertices)+([p.vertices[-1]] if len(p.vertices)==3 else [])); l=list(p.loop_indices); l+= [l[-1]] if len(l)==3 else []; U.append([uv[i].uv[:] for i in l])
j=np.array([SH['joints'][JN.index(x)] for x in names]); print('joint agree',abs(j-H0).max())
mix=o.shape_key_add(name='mix',from_mix=True); c=np.array([v.co[:] for v in mix.data]); print('base agree',abs(c-SH['base'])[list(body)].max())
np.savez(sys.argv[2],names=names,H0=H0,M0=M0,par=par,W=W,S=S,GN=GN,F=np.array(F),U=np.array(U),off=np.array(off),K=K,base=SH['base'],body=SH['body'],**{k+s:SH[k+s][[JN.index(x) for x in names]] if k=='j_' else SH[k+s] for s in ['female','asian','asian_f','weak','strong','thin','heavy','young'] for k in('d_','j_')})
print(GN,len(F))
