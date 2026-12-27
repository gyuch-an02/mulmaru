import sys; OUT=sys.argv[sys.argv.index('--')+1]; GLB=sys.argv[sys.argv.index('--')+2]; sys.path.insert(0,OUT)
import bpy, bmesh, math, json, numpy as np
from mathutils import Vector, Matrix, Quaternion, noise as mn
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
# ---------- loose locks, so the hair is not a helmet
hr=O['hair']; hme=hr.evaluated_get(dep).to_mesh().copy(); him=[x.image for x in hr.data.materials[0].node_tree.nodes if x.type=='TEX_IMAGE'][0]; hw,hh=him.size; HA=np.empty(hw*hh*4,np.float32); him.pixels.foreach_get(HA); HA=HA.reshape(hh,hw,4); huv=hme.uv_layers.active.data; rr=np.random.default_rng(11)
from mathutils.bvhtree import BVHTree
bv=BVHTree.FromPolygons([v.co[:] for v in hme.vertices],[p.vertices[:] for p in hme.polygons]); cr=Vector((.012,.0,1.80)); bm=bmesh.new(); ul=bm.loops.layers.uv.new('UVMap'); made_=0; skin_=O['skin'].evaluated_get(dep)
fc=[p for p in hme.polygons if p.center.z>1.655 and p.normal.dot(p.center-Vector((0,-.05,1.69)))>0]; rr.shuffle(fc)
for p in fc:
    if made_>=150: break
    uv=huv[p.loop_indices[0]].uv; al=HA[min(hh-1,int(uv[1]*hh)),min(hw-1,int(uv[0]*hw)),3]
    front=p.center.y<-.09 and p.center.z>1.7
    if al<.9 or (not front and rr.random()<.45): continue
    q=p.center.copy(); n=p.normal.copy(); d=(q-cr); d=d-n*d.dot(n); 
    if d.length<.004: continue
    d=(d.normalized()+Vector((.45 if front else .2,0,0))+Vector(rr.normal(0,.28,3))).normalized(); ln=rr.uniform(.03,.052)*(1.0 if front else .85); w=rr.uniform(.007,.013); up_=rr.uniform(.002,.007); row=[]; N_=5; pt=q-n*.004
    for i in range(N_):
        k=i/(N_-1); s_=d.cross(n).normalized()*w*(1-k**1.6)*.5; c_=pt+n*(up_*math.sin(k*2.2)+.004*k); row.append((bm.verts.new(c_-s_),bm.verts.new(c_+n*.0022*(1-k)),bm.verts.new(c_+s_))); step=pt+d*ln/(N_-1); near=bv.find_nearest(step)
        if near[0] and (near[0]-step).length<.02: n2=near[1]; n2=n2 if n2.dot(n)>0 else -n2; d=(d-n2*d.dot(n2)).normalized(); n=n2; pt=near[0]+n*.002
        else: pt=step; d=(d+Vector((0,0,-.25))).normalized()
    du=rr.uniform(-.01,.01)
    for a_,b_ in zip(row,row[1:]):
        for j in (0,1):
            f=bm.faces.new((a_[j],a_[j+1],b_[j+1],b_[j])); f.normal_update()
            for l in f.loops: l[ul].uv=(uv[0]+du*.2,uv[1]+(0 if l.vert in a_ else .012))
    made_+=1
print('LOCKS',made_); me=bpy.data.meshes.new('l'); bm.to_mesh(me); bm.free(); me.materials.append(hr.data.materials[0]); o=O.new('l',me); col.objects.link(o); bits.append(o); sew('locks','head',0)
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
turn(dome(1.745,1.848,.008),LEAT); turn([(1.722,.1,.121,.119),(1.722,.114,.136,.134),(1.74,.124,.146,.144),(1.77,.124,.146,.144),(1.79,.114,.136,.134),(1.792,.09,.1,.1)],FURM,0,0,.007,120)
for s in (-1,1): lump((s*.094,-.045,1.675),(.014,.036,.062),FURM,.5,.006)
sew('fur_hat','head',.14)
turn([(1.742,.098,.118,.116),(1.72,.17,.2,.2),(1.7,.235,.262,.265),(1.704,.236,.263,.266),(1.728,.17,.2,.2),(1.75,.106,.127,.125)]+dome(1.75,1.86,.004)[1:],PALM,48,.008); turn([(1.752,.107,.128,.126),(1.752,.111,.132,.13),(1.775,.108,.129,.127),(1.775,.09,.1,.1)],LEAT); sew('palm_hat','head',.16)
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
names={b.name for b in R}; dep=bpy.context.evaluated_depsgraph_get(); made=[]
LIM={'skin':.62,'hair':1}
for n in ('skin','eyes','brows','lashes','hair','top','legs','boots','pack','straps','straps_c','locks','coat','inner','wool_hat','fur_hat','palm_hat','collar'):
    o=O[n]; me=bpy.data.meshes.new_from_object(o.evaluated_get(dep),preserve_all_data_layers=True,depsgraph=dep); q=O.new('g_'+n,me); col.objects.link(q); W=[{} for _ in me.vertices]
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
    if n in LIM and LIM[n]<1: m=q.modifiers.new('d','DECIMATE'); m.ratio=LIM[n]; bpy.context.view_layer.objects.active=q; bpy.ops.object.modifier_apply(modifier='d')
for o in list(O):
    if o not in made: O.remove(o)
arm=bpy.data.armatures.new('game'); ao=O.new('game',arm); col.objects.link(ao); bpy.context.view_layer.objects.active=ao; bpy.ops.object.mode_set(mode='EDIT')
for n,(p,u) in G.items():
    b=arm.edit_bones.new(n); b.head=p; b.tail=p+Vector((0,0,.05)); b.roll=0
    if u: b.parent=arm.edit_bones[u]
bpy.ops.object.mode_set(mode='OBJECT')
tri=0
for q in made: q.name=q.name[2:]; q.data.name=q.name; q.parent=ao; m=q.modifiers.new('Armature','ARMATURE'); m.object=ao; q.data.calc_loop_triangles(); tri+=len(q.data.loop_triangles); print(q.name,len(q.data.loop_triangles))
print('TRIS',tri); print('JOINTS',{k:[round(c,3) for c in (v[0].x,v[0].z,-v[0].y)] for k,v in G.items()})
bpy.ops.wm.save_as_mainfile(filepath=OUT+'/game.blend')
bpy.ops.export_scene.gltf(filepath=GLB,export_format='GLB',export_image_format='WEBP',export_image_quality=82,export_animations=False,export_tangents=False,export_yup=True,export_apply=False,export_skins=True,export_morph=False)
from look import setup; s,co,c=setup()
def shot(n,az,z,d,lens):
    c.lens=lens; a=math.radians(az); p=Vector((math.sin(a)*d,-math.cos(a)*d,z+.05*d)); co.location=p; co.rotation_euler=(Vector((0,0,z))-p).to_track_quat('-Z','Y').to_euler(); s.render.filepath=f'{OUT}/{n}.png'; bpy.ops.render.render(write_still=True)
def show(*off):
    for q in made: q.hide_render=q.name in off
H_=('wool_hat','fur_hat','palm_hat'); C_=('coat','inner','straps_c','collar'); S_=('top','straps')
show(*H_,*C_); shot('f1',25,1.54,1.5,100); show(*S_,'locks','fur_hat','palm_hat','collar'); shot('f2',25,1.2,3,82); show(*S_,'locks','wool_hat','palm_hat'); shot('f3',25,1.3,2.4,82); show(*S_,'locks','wool_hat','fur_hat','collar'); shot('f4',25,1.3,2.4,82); show(*H_,*C_); shot('e1',25,.86,5,82); shot('e2',150,.86,5,82); shot('e3',25,1.54,1.5,100); shot('e4',-70,.95,1.8,55)
