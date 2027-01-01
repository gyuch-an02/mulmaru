import sys; OUT=sys.argv[sys.argv.index('--')+1]; GLB=sys.argv[sys.argv.index('--')+2]; sys.path.insert(0,OUT)
import bpy, bmesh, math, json, os, numpy as np
from mathutils import Vector, Matrix, Quaternion, noise as mn
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from fit import across
O=bpy.data.objects; rig=[o for o in O if o.type=='ARMATURE'][0]; col=bpy.context.scene.collection; K=1/1.06
dep=bpy.context.evaluated_depsgraph_get()
# ---------- the pack
def canvas(name,c,n=512):
    r=np.random.default_rng(3); a=np.ones((n,n,4),np.float32); y,x=np.mgrid[0:n,0:n]; weave=.9+.1*np.sin(x*math.pi/2)*np.sin(y*math.pi/2); g=r.random((16,16)); g=np.kron(g,np.ones((n//16,n//16)));
    for _ in range(6): g=(np.roll(g,9,0)+np.roll(g,-9,0)+np.roll(g,9,1)+np.roll(g,-9,1)+g)/5
    a[...,:3]=np.array(c)*(weave*(.7+.6*g)*(.93+.14*r.random((n,n))))[...,None]; i=bpy.data.images.new(name,n,n); i.pixels.foreach_set(np.clip(a,0,1).ravel()); i.update(); i.pack(); m=bpy.data.materials.new(name); m.use_nodes=True; t=m.node_tree.nodes.new('ShaderNodeTexImage'); t.image=i; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Roughness'].default_value=.95; m.node_tree.links.new(t.outputs[0],b.inputs['Base Color']); return m
CAN,LEA,ROL=canvas('canvas',(.36,.35,.25)),canvas('strap',(.27,.19,.13)),canvas('roll',(.42,.37,.29)); bits=[]
def lump(c,s,m,round_=.45,sag=.012,r=(0,0,0),seg=3):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=2); bmesh.ops.subdivide_edges(bm,edges=bm.edges[:],cuts=5,use_grid_fill=True)
    for v in bm.verts:
        p=v.co.copy(); q=p.normalized()*max(abs(p.x),abs(p.y),abs(p.z))*1.18; p=p.lerp(q,round_); w=Vector((p.x*s[0],p.y*s[1],p.z*s[2])); w+=w.normalized()*(mn.noise(w*9+Vector(c)*7)*sag+mn.noise(w*26)*sag*.35); v.co=w
    me=bpy.data.meshes.new('p'); bm.to_mesh(me); bm.free(); o=O.new('p',me); o.location=c; o.rotation_euler=r; me.materials.append(m); col.objects.link(o); bits.append(o); return o
lump((0,.215,1.255),(.145,.088,.205),CAN,.32); lump((0,.225,1.425),(.152,.1,.05),CAN,.4,.008,(.12,0,0)); lump((0,.318,1.19),(.1,.032,.095),CAN,.35,.007); lump((0,.319,1.275),(.104,.036,.028),CAN,.4,.004,(.2,0,0))
for s in (-1,1): lump((s*.158,.215,1.17),(.03,.055,.085),CAN,.4,.006)
bm=bmesh.new(); bmesh.ops.create_cone(bm,cap_ends=True,segments=18,radius1=.058,radius2=.058,depth=.36); bmesh.ops.subdivide_edges(bm,edges=[e for e in bm.edges if abs(e.verts[0].co.z-e.verts[1].co.z)>.1],cuts=9)
for v in bm.verts: k=1+.05*mn.noise(v.co*14)+(-.1 if abs(abs(v.co.z)-.1)<.02 else 0); v.co.x*=k; v.co.y*=k
me=bpy.data.meshes.new('r'); bm.to_mesh(me); bm.free(); o=O.new('r',me); o.location=(0,.215,1.515); o.rotation_euler=(0,math.pi/2,0); me.materials.append(ROL); col.objects.link(o); bits.append(o)
def ribbon(P,N,w,t,m):
    bm=bmesh.new(); rows=[]
    for i,(p,n) in enumerate(zip(P,N)):
        d=(P[min(i+1,len(P)-1)]-P[max(i-1,0)]).normalized(); s=d.cross(n).normalized(); n=s.cross(d); rows.append([bm.verts.new(p+s*w/2*a+n*t*b) for a,b in ((-1,0),(-.8,1),(.8,1),(1,0))])
    for a,b in zip(rows,rows[1:]):
        for i in range(4): bm.faces.new((a[i],a[(i+1)%4],b[(i+1)%4],b[i]))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); me=bpy.data.meshes.new('s'); bm.to_mesh(me); bm.free(); me.materials.append(m); o=O.new('s',me); col.objects.link(o); bits.append(o)
def sew(name,bone,uvs=.28):
    global bits
    bpy.ops.object.select_all(action='DESELECT')
    for o in bits: o.select_set(True)
    bpy.context.view_layer.objects.active=bits[0]
    if len(bits)>1: bpy.ops.object.join()
    p=bpy.context.object; p.name=name; bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    for f in p.data.polygons: f.use_smooth=True
    if uvs: bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.cube_project(cube_size=uvs); bpy.ops.object.mode_set(mode='OBJECT')
    p.data.transform(Matrix.Translation((0,0,-.017))) if name.endswith('_hat') else None; g=p.vertex_groups.new(name=bone); g.add(range(len(p.data.vertices)),1,'REPLACE'); p.parent=rig; md=p.modifiers.new('Armature','ARMATURE'); md.object=rig; bits=[]; return p
def hit(a,d):
    B=[]
    for t in te:
        ok,p,n,_=t.ray_cast(Vector(a),Vector(d))
        if ok: B.append(((p-Vector(a)).length,p,n))
    return min(B,key=lambda q:q[0])[1:] if B else None
for s in (-1,1):
    ribbon([Vector((s*.066,y,z)) for y,z in ((.23,1.487),(.29,1.474),(.327,1.43),(.334,1.37),(.33,1.32))],[Vector((0,.3,1)),Vector((0,.6,.8)),Vector((0,1,.4)),Vector((0,1,0)),Vector((0,1,0))],.022,.005,LEA)
    ribbon([Vector((s*.1,.215+.064*math.cos(a),1.515+.064*math.sin(a))) for a in np.linspace(0,2*math.pi,17)],[Vector((0,math.cos(a),math.sin(a))) for a in np.linspace(0,2*math.pi,17)],.024,.004,LEA)
sew('pack','spine_03')
for nm,ob in (('straps','top'),('straps_c','coat')):
    te=[O[ob].evaluated_get(dep)]
    for s in (-1,1):
        H=[]
        for y in (.1,.06,.02): H.append(hit((s*.095,y,2),(0,0,-1)))
        for z,x in ((1.5,.097),(1.46,.1),(1.42,.104),(1.38,.109),(1.34,.115),(1.3,.122),(1.26,.13),(1.22,.139)): H.append(hit((s*x,-1,z),(0,1,0)))
        for z,az in ((1.19,55),(1.165,80),(1.145,105),(1.13,130)): a=math.radians(az); d=Vector((s*math.sin(a),-math.cos(a),0)); H.append(hit(Vector((0,-.01,z))+d*.27,-d))
        H=[h for h in H if h]; P=[p+n*(.007 if nm=='straps' else .02) for p,n in H]; N=[n for _,n in H]; P=[Vector((s*.09,.15,1.44))]+P+[Vector((s*.13,.15,1.11))]; N=[N[0]]+N+[N[-1]]
        for _ in range(3): P=[P[0]]+[(P[i-1]+P[i]*2+P[i+1])/4 for i in range(1,len(P)-1)]+[P[-1]]
        P=[p+n*.003 for p,n in zip(P,N)]; ribbon(P,N,.05,.009,CAN)
    sew(nm,'spine_03')
# ---------- hats, turned to the shape of the hair, and a fur collar
KNIT,FURM,PALM=canvas('knit',(.34,.25,.22)),canvas('furhat',(.33,.25,.18)),canvas('palm',(.6,.51,.32)); LEAT=canvas('hide',(.27,.19,.13)); C0=Vector((-.003,-.055,0))
def turn(rows,m,ribs=0,rib=0,fuzz=0,seg=72,tip=0):
    bm=bmesh.new(); R=[]
    for z,rx,rf,rb in rows:
        ring=[]
        for i in range(seg):
            a=2*math.pi*i/seg; c,s_=math.cos(a),math.sin(a); ry=rb if s_>0 else rf; k=1+rib*math.cos(a*ribs); v=Vector((c*rx*k,s_*ry*k,z-tip*(-s_ if s_<0 else 0))); 
            if fuzz: v+=Vector((c,s_,0))*fuzz*(mn.noise(v*60)+.7*mn.noise(v*140))
            ring.append(bm.verts.new(v+C0))
        R.append(ring)
    for a,b in zip(R,R[1:]):
        for i in range(seg): bm.faces.new((a[i],a[(i+1)%seg],b[(i+1)%seg],b[i]))
    bm.faces.new(R[-1]); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); me=bpy.data.meshes.new('t'); bm.to_mesh(me); bm.free(); me.materials.append(m); o=O.new('t',me); col.objects.link(o); bits.append(o); return o
B_=(.1,.121,.119)   # half width, front, back of head and hair
def dome(z0,z1,g,n=9): return [(z0+(z1-z0)*math.sin(t),*( (b+g)*max(.04,math.cos(t))**.62 for b in B_)) for t in np.linspace(0,math.pi/2*.985,n)]
turn(dome(1.735,1.835,.003),KNIT,24,.014); turn([(1.722,.1,.121,.119),(1.722,.107,.128,.126),(1.735,.112,.133,.131),(1.756,.112,.133,.131),(1.768,.107,.128,.126),(1.77,.09,.1,.1)],KNIT,36,.02); sew('wool_hat','head',.12)
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'garments.py'),encoding='utf8').read())   # the clothes sewn on the island
cl=O['collar']; cl.data.materials.clear(); cl.data.materials.append(FURM); bpy.ops.object.select_all(action='DESELECT'); cl.select_set(True); bpy.context.view_layer.objects.active=cl; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.cube_project(cube_size=.14); bpy.ops.object.mode_set(mode='OBJECT')
# ---------- stand as the game stands: arms down, feet under the hips
bpy.context.view_layer.objects.active=rig; R=rig.data.bones; PB=rig.pose.bones; up=bpy.context.view_layer.update
def aim(n,child,d,twist=0):
    b=PB[n]; up(); h=b.head.copy(); now=(PB[child].head-h).normalized(); d=Vector(d).normalized(); q=now.rotation_difference(d); q=Quaternion(d,twist)@q; b.matrix=Matrix.Translation(h)@q.to_matrix().to_4x4()@Matrix.Translation(-h)@b.matrix; up()
for s,x in (('l',1),('r',-1)):
    aim('clavicle_'+s,'upperarm_'+s,(x*.175,.03,-.045)); aim('upperarm_'+s,'lowerarm_'+s,(x*.055,.02,-.26)); aim('lowerarm_'+s,'hand_'+s,(x*.03,-.045,-.23)); aim('hand_'+s,'middle_01_'+s,(x*.0,-.012,-.09))
    up(); h=PB['hand_'+s].head; pn=(PB['index_01_'+s].head-h).cross(PB['pinky_01_'+s].head-h).normalized()*(1 if s=='l' else -1); pn=-pn if pn.x*x>0 else pn; print('PALM',s,[round(c,2) for c in pn]); ax=(PB['middle_01_'+s].head-h).normalized(); want=Vector((-x,.12,0)); want=(want-ax*want.dot(ax)).normalized(); a=pn.angle(want); a*=1 if pn.cross(want).dot(ax)>0 else -1; aim('hand_'+s,'middle_01_'+s,ax,a); print('TWIST',round(math.degrees(a)))
    for f,base in (('index',46),('middle',52),('ring',56),('pinky',58)):
        for i in (1,2,3):
            n=f'{f}_0{i}_{s}'; b=PB[n]; up(); h=b.head.copy(); d=((PB[f'{f}_0{i+1}_{s}'].head-h) if i<3 else (b.tail-h)).normalized(); pal=want; axis=d.cross(pal).normalized() if d.cross(pal).length>.1 else Vector((0,-1,0))*x; k=(base if s=='r' else base*.5)*(1 if i>1 else .95); b.matrix=Matrix.Translation(h)@Quaternion(Vector((0,-1,0))*(-x if False else 1),0).to_matrix().to_4x4()@Matrix.Rotation(math.radians(k),4,FA if (FA:=(ax.cross(want)).normalized()) else axis)@Matrix.Translation(-h)@b.matrix; up()
    fwd=Vector((0,-1,0)); G_=1 if s=='r' else .45
    for i,(f_,w_,d_) in ((1,(.62,.55,.55)),(2,(.3,.75,.6)),(3,(-.15,.55,.8))):
        n=f'thumb_0{i}_{s}'; up(); h=PB[n].head.copy(); t_=PB[f'thumb_0{i+1}_{s}'].head if i<3 else PB[n].tail; now=(t_-h).normalized(); d=(fwd*f_+want*w_+ax*d_).normalized(); d=now.lerp(d,G_).normalized(); q=now.rotation_difference(d); PB[n].matrix=Matrix.Translation(h)@q.to_matrix().to_4x4()@Matrix.Translation(-h)@PB[n].matrix; up()
    if s=='r':
        k_=[PB[f'{f}_0{i}_r'].head for f in ('index','middle','ring','pinky') for i in (1,2,3)]; c_=sum(k_,Vector())/12; h=PB['hand_r'].head; e=(c_+want*.012-h)*K; print('GRIP',[round(v,4) for v in (e.x,e.z,-e.y)],'FINGER',[[round(v,3) for v in (PB[f'middle_0{i}_r'].head-h)] for i in (1,2,3)])
    rest=PB['foot_'+s].bone.matrix_local.copy(); aim('thigh_'+s,'calf_'+s,(x*.0,-.004,-.42)); aim('calf_'+s,'foot_'+s,(x*.004,.022,-.41)); b=PB['foot_'+s]; up(); h=b.head.copy(); b.matrix=Matrix.Translation(h)@Matrix.Rotation(-x*math.radians(0),4,'Z')@rest.to_3x3().to_4x4(); up()
up(); J={n:PB[n].head.copy() for n in PB.keys()}
low=min((O['boots'].evaluated_get(bpy.context.evaluated_depsgraph_get()).matrix_world@Vector(c)).z for c in O['boots'].evaluated_get(bpy.context.evaluated_depsgraph_get()).bound_box); print('LOW',low)
off=Vector((0,0,-low)); JO=lambda n:((J[n]+off)*K)
G={'hips':(Vector((0,JO('thigh_l').y,JO('thigh_l').z+.02)),None),'chest':(JO('spine_02'),'hips'),'head':(JO('neck_01').lerp(JO('head'),.45),'chest')}
for s,x in (('L','l'),('R','r')): G.update({'arm'+s:(JO('upperarm_'+x),'chest'),'fore'+s:(JO('lowerarm_'+x),'arm'+s),'hand'+s:(JO('hand_'+x),'fore'+s),'leg'+s:(JO('thigh_'+x),'hips'),'shin'+s:(JO('calf_'+x),'leg'+s),'foot'+s:(JO('foot_'+x),'shin'+s)})
def share(n):
    if n in('Root','pelvis'): return {'hips':1}
    if n=='spine_01': return {'hips':.5,'chest':.5}
    if n in('spine_02','spine_03') or n.startswith('clavicle'): return {'chest':1}
    if n=='neck_01': return {'chest':.45,'head':.55}
    if n=='head': return {'head':1}
    s={'l':'L','r':'R'}[n[-1]]
    for a,b in (('upperarm','arm'),('lowerarm','fore'),('thigh','leg'),('calf','shin'),('foot','foot'),('ball','foot')):
        if n.startswith(a): return {b+s:1}
    return {'hand'+s:1}
# ---------- lashes (hair.py); hair has files of its own (comb.py)
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import hair as HR; k_=O['skin'].shape_key_add(name='mix',from_mix=True) if O['skin'].data.shape_keys else None; HR.grow(O,rig,np.array([v.co[:] for v in (k_ or O['skin']).data] if k_ else [v.co[:] for v in O['skin'].data.vertices]))
if k_: O['skin'].shape_key_remove(k_)
LIM={'skin':.62,}; HEAD=.27;   # metres from the crown to below the chin
SH=np.load(OUT+'/shapes.npz'); SHAPES=[k[2:] for k in SH.files if k.startswith('d_')]; kept={}
from mathutils.kdtree import KDTree
def tree(pts):
    t=KDTree(len(pts)); [t.insert(p,i) for i,p in enumerate(pts)]; t.balance(); return t
IB=SH['body']; IE=SH['eyes']; TB,TE=tree(SH['base'][IB]),tree(SH['base'][IE])
def near(pts,t,k):   # which points move this one and how much each: a flat fit through the neighbours, so nothing sinks or swells on the way
    pts=np.asarray(pts,float); I=np.zeros((len(pts),k),int); V=np.zeros((len(pts),k,3)); d2=np.zeros((len(pts),k))
    for i,p in enumerate(pts):
        for j,(c,q,d) in enumerate(t.find_n(p,k)): I[i,j]=q; V[i,j]=c; d2[i,j]=d*d
    V-=pts[:,None]; h=d2.mean(1)[:,None]+1e-9; w=1/(d2/h+.02); A=np.concatenate([np.ones((len(pts),k,1)),V/np.sqrt(h)[...,None]],-1); M=np.einsum('nki,nk,nkj->nij',A,w,A); M[:,[1,2,3],[1,2,3]]+=.03*w.sum(1)[:,None]
    return I,np.einsum('nj,nkj,nk->nk',np.linalg.solve(M,np.broadcast_to(np.array([1.,0,0,0])[None,:,None],(len(pts),4,1)))[...,0],A,w)
get=lambda me:np.array([v.co[:] for v in me.vertices])
JN=[str(x) for x in SH['names']]
# The pose of a body whose joints lie elsewhere: every bone turns as it does on the first body, but about its own joint, so fingers and elbows bend where they should.
ORD=[b for b in rig.data.bones]; ORD.sort(key=lambda b:len(b.parent_recursive)); H0={b.name:np.array(b.head_local[:]) for b in ORD}; M0={b.name:np.array(PB[b.name].matrix@b.matrix_local.inverted()) for b in ORD}
def posed(sh=None):
    out={}
    for b in ORD:
        n=b.name; A=M0[n][:3,:3]; h0=H0[n]; h=h0+(SH['j_'+sh][JN.index(n)] if sh and 'j_'+sh in SH.files else 0); u=b.parent; at=M0[n][:3,:3]@h0+M0[n][:3,3]
        if u: U0=M0[u.name]; Au,tu=out[u.name]; at=at-(U0[:3,:3]@h0+U0[:3,3])+Au@h+tu
        else: at=at+(h-h0)
        out[n]=(A,at-A@h)
    return out
POSES={sh:posed(sh) for sh in [None,*SHAPES]}; RI=np.array(rig.matrix_world)
def bend(o,pts,pose):   # what the armature does to these points
    acc=np.zeros_like(pts); tot=np.zeros(len(pts)); use={g.index:g.name for g in o.vertex_groups if g.name in H0}; gi={}
    for v in o.data.vertices:
        for g in v.groups:
            if g.group in use and g.weight>0: gi.setdefault(use[g.group],([],[])); gi[use[g.group]][0].append(v.index); gi[use[g.group]][1].append(g.weight)
    for n,(ix,w) in gi.items(): A,t=pose[n]; w=np.array(w); acc[ix]+=(pts[ix]@A.T+t)*w[:,None]; tot[ix]+=w
    return np.where(tot[:,None]>1e-6,acc/np.maximum(tot,1e-6)[:,None],pts)
def moved(n,sh): h=SH['j_'+sh][JN.index(n)]+H0[n]; A,t=POSES[sh][n]; B,u=POSES[None][n]; return Vector((A@h+t)-(B@H0[n]+u))*K
JM={}
for sh in [k[2:] for k in SH.files if k.startswith('j_')]:
    M=lambda n:moved(n,sh); h_=(M('thigh_l')+M('thigh_r'))/2; g={'hips':h_,'chest':M('spine_02'),'head':M('neck_01').lerp(M('head'),.45)}
    for s_,x_ in (('L','l'),('R','r')): g.update({'arm'+s_:M('upperarm_'+x_),'fore'+s_:M('lowerarm_'+x_),'hand'+s_:M('hand_'+x_),'leg'+s_:M('thigh_'+x_),'shin'+s_:M('calf_'+x_),'foot'+s_:M('foot_'+x_)})
    JM[sh]={k:[round(c,4) for c in (v.x,v.z,-v.y)] for k,v in g.items()}
for o in O:   # a body still made of sliders would not hear of its points being moved: settle it first
    if o.type=='MESH' and o.data.shape_keys: k_=o.shape_key_add(name='mix',from_mix=True); c_=np.array([v.co[:] for v in k_.data],np.float32); o.shape_key_clear(); o.data.vertices.foreach_set('co',c_.ravel()); o.data.update()
names={b.name for b in R}; dep=bpy.context.evaluated_depsgraph_get(); made=[]
for n in ('skin','eyes','lashes','top','legs','boots','pack','straps','straps_c','coat','inner','skin_f','wool_hat','collar',*GARM):
    o=O[n]; o.data.attributes.new('own','INT','POINT').data.foreach_set('value',np.arange(len(o.data.vertices),dtype=np.int32)); dep.update(); me=bpy.data.meshes.new_from_object(o.evaluated_get(dep),preserve_all_data_layers=True,depsgraph=dep); q=O.new('g_'+n,me); col.objects.link(q); W=[{} for _ in me.vertices]
    for v in me.vertices:
        for g in v.groups:
            a=o.vertex_groups[g.group].name
            if a in names:
                for b,k in share(a).items(): W[v.index][b]=W[v.index].get(b,0)+k*g.weight
    q.vertex_groups.clear(); vg={b:q.vertex_groups.new(name=b) for b in G}
    for i,w in enumerate(W):
        t=sum(w.values()) or 1
        for b,k in sorted(w.items(),key=lambda t:-t[1])[:4]: vg[b].add([i],k/t,'REPLACE')
        if not w: vg['head' if me.vertices[i].co.z>1.5 else 'chest'].add([i],1,'REPLACE')
    me.transform(Matrix.Scale(K,4)@Matrix.Translation(off)); made.append(q)
    # Every shape of the body moves this piece too: the rest pose is moved, posed again, and the difference kept.
    raw=get(o.data); own=n=='skin'; base_=get(me); D={}; flat=bend(o,raw,POSES[None]); live=base_/K-np.array(off); at_=np.arange(len(live)); far_=np.linalg.norm(flat-live,axis=1).max() if len(flat)==len(live) else 9.
    mine=np.zeros(len(live),np.int32); me.attributes['own'].data.foreach_get('value',mine); me.attributes.remove(me.attributes['own']); o.data.attributes.remove(o.data.attributes['own'])
    if own: at_=mine; far_=np.linalg.norm(flat[at_]-live,axis=1).max()   # by its number: the nearest point of the lower lip may belong to the upper one
    elif far_>.001: tr_=tree(flat); hit=[tr_.find(p) for p in live]; at_=np.array([h[1] for h in hit]); far_=max(h[2] for h in hit)
    print('GRIP fit',n,round(far_*1000,2),'mm'); assert far_<.004,(n,far_)
    if own: pass
    elif n=='eyes': I_,W_=near(raw,TE,6); src_=IE
    elif n=='lashes': r_=np.array(o['ride']).reshape(-1,3); I_=r_[:,:2].astype(int); W_=np.stack([1-r_[:,2],r_[:,2]],1); src_=np.arange(len(SH['base']))
    else: I_,W_=near(raw,TB,24 if n.startswith(('beard','pack','straps','collar')) or n in GARM or n.endswith('_hat') else 10); src_=IB
    for sh in ([] if n=='skin_f' else SHAPES):
        dl=SH['d_'+sh]; mv=dl if own else (dl[src_][I_]*W_[...,None]).sum(1)
        if abs(mv).max()<2e-4: continue
        D[sh]=(bend(o,raw+mv,POSES[sh])-flat)[at_]*K
    full=base_
    if own:   # each four-cornered face is folded as in the picture of the skin (finish.py), and before it is made coarser, for that folds what is left in its own way
        c_=(SH['base']+SH['d_asian'])[at_]; odd=full+D['asian']; print('TRIS folded otherwise when posed',sum(int(across(c_[list(p.vertices)]))!=int(across(odd[list(p.vertices)])) for p in q.data.polygons if len(p.vertices)==4)); bm=bmesh.new(); bm.from_mesh(q.data); bm.verts.ensure_lookup_table()
        for f in [f for f in bm.faces if len(f.verts)==4]: v=list(f.verts); k=int(across([c_[x.index] for x in v])); bmesh.utils.face_split(f,v[k],v[k+2])
        bm.to_mesh(q.data); bm.free(); q.data.update()
    if n in LIM and LIM[n]<1:
        # the body is made coarser, the head stays as it was sculpted: a coarser one tore the lips and drew a scar on the cheek
        z=get(q.data)[:,2]; low=z<z.max()-HEAD;   # the legs under the trousers are cut away, so no share of the height will do: the line once ran under the nose
        g=q.vertex_groups.new(name='coarse'); g.add(np.nonzero(low)[0].tolist(),1,'REPLACE'); m=q.modifiers.new('d','DECIMATE'); m.vertex_group='coarse'; m.ratio=1-(1-LIM[n])*low.mean(); had=(~low).sum(); q.data.attributes.new('was','INT','POINT').data.foreach_set('value',np.arange(len(z),dtype=np.int32))
        bpy.context.view_layer.objects.active=q; bpy.ops.object.modifier_apply(modifier='d'); q.vertex_groups.remove(q.vertex_groups['coarse']); z=get(q.data)[:,2]; now=(z>=z.max()-HEAD).sum(); print('TRIS head points',had,'->',now); assert now>=had*.99,(had,now)
    cut=get(me:=q.data)
    if len(cut)!=len(full):
        I_,W_=near(cut,tree(full),3); was=np.zeros(len(cut),np.int32); me.attributes['was'].data.foreach_get('value',was); me.attributes.remove(me.attributes['was']); was=was.clip(0,len(full)-1)
        same=np.linalg.norm(cut-full[was],axis=1)<1e-6; I_[same]=was[same,None]; W_[same]=[1,0,0]   # a point that stayed moves as it did: shared with its neighbours, the upper lip pulled at the lower one
        lost=(~same&(cut[:,2]>full[:,2].max()-HEAD+.005)).sum(); print('TRIS points kept',same.sum(),'of',len(cut),'lost on the head',lost); assert not lost,'making the body coarser moved the head: it tears the lips'
        D={k:(v[I_]*W_[...,None]).sum(1) for k,v in D.items()}
    kept[n]=(q,cut,D)
for o in list(O):
    if o not in made: O.remove(o)
# skin that always lies under cloth is drawn in a little, so no body pushes through its shirt
from mathutils.bvhtree import BVHTree as BV_
q,cut,D=kept['skin']; q.data.calc_loop_triangles(); wraps=[BV_.FromPolygons([Vector(c) for c in kept[n][1]],[p.vertices[:] for p in kept[n][0].data.polygons]) for n in ('top','legs','boots')]; nv=np.array([v.normal[:] for v in q.data.vertices])
hid=np.array([any(b.ray_cast(Vector(c-n_*.004),Vector(n_),.07)[0] is not None for b in wraps) for c,n_ in zip(cut,nv)],float); link=np.array([e.vertices[:] for e in q.data.edges])
for _ in range(2): m_=hid.copy(); np.minimum.at(m_,link[:,0],hid[link[:,1]]); np.minimum.at(m_,link[:,1],hid[link[:,0]]); hid=m_
cut-=nv*(hid*.012)[:,None]; q.data.vertices.foreach_set('co',cut.astype(np.float32).ravel()); print('GRIP hidden skin',int(hid.sum()),len(hid))
for q,cut,D in kept.values():
    if D: q.shape_key_add(name='Basis',from_mix=False)
    for k,v in D.items(): b_=q.shape_key_add(name=k,from_mix=False); b_.data.foreach_set('co',(cut+v).astype(np.float32).ravel()); b_.value=0
arm=bpy.data.armatures.new('game'); ao=O.new('game',arm); col.objects.link(ao); bpy.context.view_layer.objects.active=ao; bpy.ops.object.mode_set(mode='EDIT')
for n,(p,u) in G.items():
    b=arm.edit_bones.new(n); b.head=p; b.tail=p+Vector((0,0,.05)); b.roll=0
    if u: b.parent=arm.edit_bones[u]
bpy.ops.object.mode_set(mode='OBJECT')
ao['joints']=json.dumps(JM)
tri=0
for q in made: q.name=q.name[2:]; q.data.name=q.name; q.parent=ao; m=q.modifiers.new('Armature','ARMATURE'); m.object=ao; q.data.calc_loop_triangles(); tri+=len(q.data.loop_triangles); print(q.name,len(q.data.loop_triangles))
print('TRIS',tri); print('JOINTS',{k:[round(c,3) for c in (v[0].x,v[0].z,-v[0].y)] for k,v in G.items()})
bpy.ops.wm.save_as_mainfile(filepath=OUT+'/game.blend')
bpy.ops.export_scene.gltf(filepath=GLB,export_format='GLB',export_image_format='WEBP',export_image_quality=82,export_animations=False,export_tangents=False,export_yup=True,export_apply=False,export_skins=True,export_morph=True,export_morph_normal=False,export_extras=True)
# ---------- the shapes take 12 bytes a point as glTF writes them: keep them as whole numbers, only where they move something
import struct
raw=open(GLB,'rb').read(); n_=struct.unpack('<I',raw[12:16])[0]; j=json.loads(raw[20:20+n_]); bin_=raw[28+n_:]; A_,V_=j['accessors'],j['bufferViews']
def view(i,off,cnt,ty): v=V_[i]; return np.frombuffer(bin_,ty,cnt,v.get('byteOffset',0)+off)
def read(i):
    a=A_[i]; d=view(a['bufferView'],a.get('byteOffset',0),a['count']*3,'<f4').reshape(-1,3).copy() if 'bufferView' in a else np.zeros((a['count'],3),np.float32)
    if 'sparse' in a: q=a['sparse']; ix=view(q['indices']['bufferView'],q['indices'].get('byteOffset',0),q['count'],{5121:'<u1',5123:'<u2',5125:'<u4'}[q['indices']['componentType']]); d[ix]=view(q['values']['bufferView'],q['values'].get('byteOffset',0),q['count']*3,'<f4').reshape(-1,3)
    return d
gone=set(); pack_=bytearray(); assert any(m['name']=='skin' and m['primitives'][0].get('targets') for m in j['meshes']),'the skin has no shapes'
for m in j['meshes']:
    names_=m.get('extras',{}).get('targetNames',[]); m.pop('weights',None); m.pop('extras',None)
    for p in m['primitives']:
        rows=[]; fine=m['name'].startswith(('skin','eyes','lashes'))
        for k,t in zip(names_,p.pop('targets',[])):
            d=read(t['POSITION']); gone.add(t['POSITION']); on=np.nonzero(abs(d).max(1)>(5e-5 if fine else 1.2e-3 if m['name'].startswith('hair_') else 6e-4))[0]
            if not len(on): assert not (m['name']=='skin' and k=='female'); continue
            top=float(abs(d).max()); lim=32767 if fine else 127
            while len(pack_)%2: pack_.append(0)
            at=len(pack_); pack_+=on.astype('<u2').tobytes()+np.round(d[on]/top*lim).astype('<i2' if fine else 'i1').tobytes(); rows.append([k,top/lim,at,len(on),2 if fine else 1])
        if rows: p['extras']={'shapes':rows}
used={A_[i].get('bufferView') for i in range(len(A_)) if i not in gone}|{i['bufferView'] for i in j['images']}; used.discard(None); keep=sorted(used); new=bytearray(); re_={}
for i in keep:
    v=V_[i]; o_=v.get('byteOffset',0)
    while len(new)%4: new.append(0)
    re_[i]=len(re_); v['byteOffset'],o2=len(new),o_; new+=bin_[o2:o2+v['byteLength']]
while len(new)%4: new.append(0)
j['bufferViews']=[V_[i] for i in keep]+[{'buffer':0,'byteOffset':len(new),'byteLength':len(pack_)}]; new+=pack_
while len(new)%4: new.append(0)
ra={}; na=[]
for i,a in enumerate(A_):
    if i in gone: continue
    ra[i]=len(na); a.pop('sparse',None); a['bufferView']=re_[a['bufferView']]; na.append(a)
for m in j['meshes']:
    for p in m['primitives']: p['attributes']={k:ra[v] for k,v in p['attributes'].items()}; p['indices']=ra[p['indices']]
for k in j.get('skins',[]): k['inverseBindMatrices']=ra[k['inverseBindMatrices']]
for i in j['images']: i['bufferView']=re_[i['bufferView']]
j['accessors']=na; j['scenes'][0]['extras']={'joints':JM,'shapes':len(keep)}; j['buffers'][0]['byteLength']=len(new)
for x in j['nodes']: x.pop('extras',None); x.pop('weights',None)
js=json.dumps(j,separators=(',',':'),ensure_ascii=False).encode(); js+=b' '*(-len(js)%4); open(GLB,'wb').write(struct.pack('<4sII',b'glTF',2,28+len(js)+len(new))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(new),b'BIN\0')+new); print('GRIP size',len(new),'shapes',len(pack_))
from look import setup; s,co,c=setup()
def shot(n,az,z,d,lens):
    c.lens=lens; a=math.radians(az); p=Vector((math.sin(a)*d,-math.cos(a)*d,z+.05*d)); co.location=p; co.rotation_euler=(Vector((0,0,z))-p).to_track_quat('-Z','Y').to_euler(); s.render.filepath=f'{OUT}/{n}.png'; bpy.ops.render.render(write_still=True)
def show(*off):
    for q in made: q.hide_render=q.name in off
H_=('wool_hat','fur_hat','palm_hat'); C_=('coat','inner','straps_c','collar',*GARM); S_=('top','straps')
show(*H_,*C_); shot('f1',25,1.54,1.5,100); shot('e1',25,.86,5,82); shot('e2',150,.86,5,82)
