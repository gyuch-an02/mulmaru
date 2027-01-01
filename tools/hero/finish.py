import sys; OUT=sys.argv[sys.argv.index('--')+1]; sys.path.insert(0,OUT)
import bpy, bmesh, math, os, importlib, numpy as np
from mathutils import Vector, Matrix, Quaternion
from collections import defaultdict
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from fit import lay,across
O=bpy.data.objects; body=O['Human']; rig=[o for o in O if o.type=='ARMATURE'][0]; suit=O['male_casualsuit01']; boots=O['culturalibre_hero_boots_2']
rng=np.random.default_rng(7)
# ---------- helpers
def pix(img):
    w,h=img.size; a=np.empty(w*h*4,np.float32); img.pixels.foreach_get(a); return a.reshape(h,w,4)
def image(name,a,size=1024,srgb=True):
    h,w=a.shape[:2]; k=w//size
    if k>1: a=a.reshape(size,k,size,k,4).mean((1,3))
    im=bpy.data.images.new(name,size,size,alpha=True,float_buffer=False); im.colorspace_settings.name='sRGB' if srgb else 'Non-Color'; im.alpha_mode='CHANNEL_PACKED'; im.pixels.foreach_set(np.clip(a,0,1).astype(np.float32).ravel()); im.update(); im.pack(); return im
def noise(n,cells,seed):  # smooth value noise that wraps
    r=np.random.default_rng(seed); g=r.random((cells,cells)); x=np.arange(n)/n*cells; i=x.astype(int); f=x-i; f=f*f*(3-2*f); j=(i+1)%cells
    a=g[np.ix_(i,i)]*(1-f)[None]+g[np.ix_(i,j)]*f[None]; b=g[np.ix_(j,i)]*(1-f)[None]+g[np.ix_(j,j)]*f[None]; return a*(1-f)[:,None]+b*f[:,None]
def cloud(n,c,seed): return sum(noise(n,c*2**k,seed+k)*.5**k for k in range(4))/1.875
def raster(me,polys,n,P,fold=None):  # position of the surface at every texel; `fold` is the shape whose shorter diagonal folds each four-cornered face, as in export.py, or lines and lips come out torn
    uv=me.uv_layers.active.data; out=np.full((n,n,3),np.nan,np.float32)
    for p in polys:
        L=list(p.loop_indices)
        if fold is not None and len(L)==4:
            if across([fold[me.loops[l].vertex_index] for l in L]): L=L[1:]+L[:1]
        for t in range(1,len(L)-1):
            T=[L[0],L[t],L[t+1]]; q=np.array([uv[l].uv[:] for l in T])*n; V=np.array([P[me.loops[l].vertex_index] for l in T])
            x0,y0=np.maximum(np.floor(q.min(0)).astype(int)-1,0); x1,y1=np.minimum(np.ceil(q.max(0)).astype(int)+2,n)
            if x1<=x0 or y1<=y0: continue
            X,Y=np.meshgrid(np.arange(x0,x1)+.5,np.arange(y0,y1)+.5); d=(q[1,1]-q[2,1])*(q[0,0]-q[2,0])+(q[2,0]-q[1,0])*(q[0,1]-q[2,1])
            if abs(d)<1e-9: continue
            a=((q[1,1]-q[2,1])*(X-q[2,0])+(q[2,0]-q[1,0])*(Y-q[2,1]))/d; b=((q[2,1]-q[0,1])*(X-q[2,0])+(q[0,0]-q[2,0])*(Y-q[2,1]))/d; c=1-a-b; m=(a>-.08)&(b>-.08)&(c>-.08)
            out[y0:y1,x0:x1][m]=(a[...,None]*V[0]+b[...,None]*V[1]+c[...,None]*V[2])[m]
    return out
S=lambda a,b,x: (lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
lin=lambda h:np.array([int(h[i:i+2],16)/255 for i in (1,3,5)])
def island(me):
    par={}
    def f(a):
        par.setdefault(a,a)
        while par[a]!=a: par[a]=par[par[a]]; a=par[a]
        return a
    uv=me.uv_layers.active.data; key=lambda l:(me.loops[l].vertex_index,round(uv[l].uv[0],4),round(uv[l].uv[1],4))
    for p in me.polygons:
        L=list(p.loop_indices)
        for l in L[1:]: par[f(key(L[0]))]=f(key(l))
    d=defaultdict(list)
    for p in me.polygons: d[f(key(p.loop_indices[0]))].append(p.index)
    return list(d.values())
# ---------- skin: a short beard, sun and dirt
mixk=body.shape_key_add(name='mix',from_mix=True); P=np.array([k.co[:] for k in mixk.data]); body.shape_key_remove(mixk)
grp=lambda o,n:[v.index for v in o.data.vertices if any(o.vertex_groups[g.group].name==n and g.weight>.5 for g in v.groups)]
lips=P[grp(body,'lips')]; ears=P[grp(body,'ears')]; scalp=P[grp(body,'scalp')]
nose=np.array([0,-.1736,1.6451]); chin=np.array([0,-.1456,1.5856]); ly=lips[:,1].min(); lz=(lips[:,2].min(),lips[:,2].max()); lx=lips[:,0].max(); ey=ears[:,1].min(); ez=ears[:,2].mean(); print('LIPS',lips.min(0),lips.max(0),'EARS',ears.min(0),ears.max(0))
SKINS=os.path.join(importlib.import_module('bl_ext.user_default.mpfb.services.locationservice').LocationService.get_user_data(),'skins'); young=lambda s:pix(bpy.data.images.load(f'{SKINS}/young_asian_{s}/young_lightskinned_{s}_diffuse3.png')).copy()   # both skins are of young Asians: the first man's was a middle-aged European's
n=2048; A=young('male'); inbody=set(grp(body,'body')); W=raster(body.data,[p for p in body.data.polygons if p.vertices[0] in inbody],n,P); x,y,z=np.abs(W[...,0]),W[...,1],W[...,2]; ok=~np.isnan(x); x,y,z=[np.nan_to_num(q,nan=9.) for q in (x,y,z)]
f=np.clip((y-ey)/(ly-ey),0,1.1)   # 0 at the ear, 1 at the lips
top=np.interp(f,[0,.12,.35,.62,.8,1],[ez+.005,ez-.012,lz[0]+.012,lz[0]+.008,lz[1]+.006,lz[1]+.0135]); top=np.where(x<.007,top-.002,top)
bot=np.interp(f,[0,.3,.7,1],[chin[2]+.02,chin[2]-.001,chin[2]-.022,chin[2]-.012]); edge=(cloud(n,48,3)-.5)*.02
side=S(ey+.012,ey-.004,y)   # starts in front of the ear
m=S(-.008,.013,top+edge*1.4-z)*S(-.016,.02,z-bot+edge)*side*(y<ey+.02)*(z>1.5)*(z<1.75)
lipd=np.sqrt((x/(lx*.95))**2+((z-(lz[0]+lz[1])/2)/((lz[1]-lz[0])*.46))**2); m*=S(.92,1.12,lipd); m*=1-.45*S(.012,0,np.abs(z-(lz[0]-.006)))*S(.02,.028,x)
hair=noise(n,700,5)*.6+noise(n,380,9)*.4; dens=np.clip(m*1.15*(.55+.45*S(.1,.6,f)),0,1); strand=S(.75-dens*.7,.95-dens*.55,hair); cover=np.clip(dens*.42+strand*dens*.42,0,.84)[...,None]
beard=lin('#3d2c21')*(.7+.75*hair[...,None])
L=A[...,:3]; L[:]=L*np.array([.97,.93,.89]); blot=cloud(n,14,21)[...,None]; L*=.95+.1*blot; sun=S(1.62,1.7,z)[...,None]*S(-.09,-.15,y)[...,None]; L[:]=L*(1-sun*np.array([.01,.04,.05])); grime=S(.55,.8,cloud(n,22,31))[...,None]*.08; L[:]=L*(1-grime)+lin('#4a3626')*grime
A[...,3]=1-.5*cover[...,0]   # the beard is laid on in the game, where it can be left off or coloured
D_=np.load(OUT+'/shapes.npz'); polys=[p for p in body.data.polygons if p.vertices[0] in inbody]
def face(A,sex):   # the skin of the pictured face, laid on the shape that was fitted to it
    Q=P+D_['d_asian']+(D_['d_female']+D_['d_asian_f'] if sex=='f' else 0); N=np.zeros_like(Q)
    for p in polys: v=list(p.vertices); N[v]+=np.cross(Q[v[1]]-Q[v[0]],Q[v[2]]-Q[v[0]])
    N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9); im=bpy.data.images.load(os.path.join(os.path.dirname(os.path.abspath(__file__)),'faces',sex+'.png')); lay(A,raster(body.data,polys,n,Q,P+D_['d_asian']),np.nan_to_num(raster(body.data,polys,n,N,P+D_['d_asian'])),Q,body,sex,pix(im)[::-1,:,:3])
scm=np.zeros(1); face(A,'m'); skin=image('skin',A,2048)
F_=young('female'); L=F_[...,:3]; L[:]=L*np.array([.98,.94,.9]); L*=.97+.06*blot; L[:]=L*(1-sun*np.array([.01,.04,.05])); L[:]=L*(1-grime*.7)+lin('#4a3626')*grime*.7; F_[...,3]=1; face(F_,'f'); skinf=image('skin_f',F_,2048)
fm=bpy.data.meshes.new('skin_f'); fm.from_pydata([(0,0,1.6),(.001,0,1.6),(0,0,1.601)],[],[(0,1,2)]); fm.uv_layers.new(); fo=O.new('skin_f',fm); bpy.context.scene.collection.objects.link(fo)   # only carries the picture
# ---------- the suit: shirt and trousers apart
me=suit.data; Q=np.array([v.co[:] for v in me.vertices]); isl=island(me); shirt=set()
for k in isl:
    zz=np.array([Q[v] for i in k for v in me.polygons[i].vertices]); print('ISLAND',len(k),zz.min(0).round(2),zz.max(0).round(2))
    if zz[:,2].mean()>1.06: shirt.update(k)
imgs={i.image.name:i.image for i in me.materials[0].node_tree.nodes if i.type=='TEX_IMAGE'}; dif=pix(imgs['male_casualsuit01_diffuse.png']); ao=pix(imgs['male_casualsuit01_ao.png'])[...,:1]
def cloth(polys,col,sat,seed,gain,dirt):
    W=raster(me,[me.polygons[i] for i in polys],n//2,Q); on=~np.isnan(W[...,0]); on=np.kron(on,np.ones((2,2),bool)); wz=np.kron(np.nan_to_num(W[...,2],nan=9.),np.ones((2,2))); lum=dif[...,:3].mean(-1); base=np.median(lum[on]); q=np.clip(lum/base,.25,2.4)**gain; wear=cloud(n,18,seed); fade=S(.5,.78,wear)
    c=lin(col)[None,None]*q[...,None]*(.45+.55*ao); c=c*(1-fade[...,None]*.25)+(c.mean(-1,keepdims=True)*1.25+.03)*fade[...,None]*.25; d=(S(.52,.75,cloud(n,26,seed+9))*dirt(wz))[...,None]; c=c*(1-d)+lin('#4b3a29')*(.6+.5*q[...,None])*d; o=np.ones((n,n,4),np.float32); o[...,:3]=c; return o
belt=lambda:None
sh=image('shirt',cloth(shirt,'#b9b3ac',0,41,1.15,lambda z:.25+.35*S(1.2,1.0,z)))
pants=[i for i in range(len(me.polygons)) if i not in shirt]; pa=cloth(pants,'#6d6751',0,61,.62,lambda z:.2+.6*S(.75,.4,z)); raw=dif[...,:3]; brown=(raw[...,0]>raw[...,2]*.98)&(raw.mean(-1)<.33); pa[brown,:3]=raw[brown]*np.array([1.5,1.05,.75])+.02; tr=image('trousers',pa)
nor=image('suit_n',pix(imgs['male_casualsuit01_normal.png']).copy(),1024,False)
bt=np.ones((1024,1024,4),np.float32); w=cloud(1024,20,77)[...,None]; cre=(1-np.abs(cloud(1024,9,83)*2-1)[...,None])**6; bt[...,:3]=lin('#583826')*(.6+.7*w)*(1-.35*cre)*(.94+.12*noise(1024,400,85)[...,None]); d=S(.5,.75,cloud(1024,12,79))[...,None]*.4; bt[...,:3]=bt[...,:3]*(1-d)+lin('#6e5d47')*d; boot=image('boots',bt)
# ---------- cut the sleeves and roll them; tuck the trousers
ARM={s:(rig.data.bones['lowerarm_'+s].head_local.copy(),rig.data.bones['hand_'+s].head_local.copy()) for s in 'lr'}; ROLL=.30
def along(p,s): a,b=ARM[s]; d=b-a; return (Vector(p)-a).dot(d)/d.length_squared
def split(ob,polys,name):
    new=ob.copy(); new.data=ob.data.copy(); new.name=name; bpy.context.scene.collection.objects.link(new); bm=bmesh.new(); bm.from_mesh(new.data); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.index not in polys],context='FACES'); return new,bm
top_,bm=split(suit,shirt,'top'); dl=bm.verts.layers.deform.verify(); uvl=bm.loops.layers.uv.active
bmesh.ops.delete(bm,geom=[v for v in bm.verts if any(abs(v.co.x)>.3 and (v.co.x>0)==(s=='l') and along(v.co,s)>ROLL for s in 'lr')],context='VERTS')
for s in 'lr':
    a,b=ARM[s]; d=(b-a).normalized(); E=[e for e in bm.edges if e.is_boundary and all(abs(v.co.x)>.3 and (v.co.x>0)==(s=='l') and v.co.z<1.36 and along(v.co,s)>ROLL-.25 for v in e.verts)]
    for v in {v for e in E for v in e.verts}: v.co+=d*((ROLL-along(v.co,s))*(b-a).length)   # even hem
    for out,back in ((.007,.004),(.004,-.022),(.001,-.030),(-.006,-.006),(.006,.018),(.003,-.022),(-.011,-.004)):
        r=bmesh.ops.extrude_edge_only(bm,edges=E); E=[g for g in r['geom'] if isinstance(g,bmesh.types.BMEdge) and g.is_boundary]; V={v for e in E for v in e.verts}
        for v in V: c=a+d*(v.co-a).dot(d); o=(v.co-c).normalized(); wob=math.sin(math.atan2(o.z,o.y)*3+v.co.z*40)*.0012; v.co+=o*(out+wob)+d*(back+wob)
        for f in {f for e in E for f in e.link_faces}:   # borrow plain cloth from the sleeve for the turned-up part
            for l in f.loops:
                if l[uvl].uv.length==0: l[uvl].uv=(.5,.5)
bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(top_.data); bm.free()
leg,bm=split(suit,set(pants),'legs'); tz=max(v.co.z for v in boots.data.vertices)
for v in bm.verts:   # narrow inside the boot shaft, blouse just above it
    s='l' if v.co.x>0 else 'r'; a,b=rig.data.bones['calf_'+s].head_local,rig.data.bones['foot_'+s].head_local; t=(v.co.z-b.z)/(a.z-b.z); c=b.lerp(a,t); 
    if v.co.z<tz+.0: v.co.x,v.co.y=c.x+(v.co.x-c.x)*.8,c.y+(v.co.y-c.y)*.8
    elif v.co.z<tz+.075: k=1+.13*math.sin((v.co.z-tz)/.075*math.pi)**.8; v.co.x,v.co.y=c.x+(v.co.x-c.x)*k,c.y+(v.co.y-c.y)*k
bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.co.z<tz-.07],context='VERTS'); bm.to_mesh(leg.data); bm.free(); O.remove(suit)
dg=body.vertex_groups['Delete.male_casualsuit01']; dg.remove([i for i in range(len(P)) if any(abs(P[i][0])>.3 and (P[i][0]>0)==(s=='l') and along(P[i],s)>ROLL-.12 for s in 'lr')])
# ---------- the coat
s5=O['male_casualsuit05']; m5=s5.data; T5={i.image.name:i.image for i in m5.materials[0].node_tree.nodes if i.type=='TEX_IMAGE'}; d5=pix(T5['male_casualsuit05_diffuse.png']); jac=set(); inn=set(); u5=m5.uv_layers.active.data
for k in island(m5):
    u=np.array([u5[l].uv[:] for i in k for l in m5.polygons[i].loop_indices]); c=d5[(u[:,1]*2047).astype(int),(u[:,0]*2047).astype(int),:3].mean(0)
    if c[2]>.4: continue
    (inn if c[0]>c[1]+.04 else jac).update(k)
ct,bm=split(s5,jac,'coat'); bm.normal_update()
for v in bm.verts: v.co+=v.normal*(.007 if v.co.z<1.5 else .003)
bm.to_mesh(ct.data); bm.free()
from mathutils import noise as mn
lap={i for k in island(m5) if len(k)==117 for i in k}; cl,bm=split(s5,lap,'collar'); bmesh.ops.subdivide_edges(bm,edges=bm.edges[:],cuts=3,use_grid_fill=True); bm.normal_update()
for v in bm.verts: v.co+=v.normal*(.004 if v.is_boundary else .017+.012*mn.noise(v.co*70)+.007*mn.noise(v.co*170))
bm.to_mesh(cl.data); bm.free(); it,bm=split(s5,inn,'inner'); bm.to_mesh(it.data); bm.free(); O.remove(s5)
lum=d5[...,:3].mean(-1,keepdims=True); g5=np.ones((2048,2048,4),np.float32); w5=cloud(2048,20,91)[...,None]; g5[...,:3]=lin('#aaa59c')*np.clip(lum/.23,.3,2.2)*(.72+.5*w5)*(.5+.5*pix(T5['male_casualsuit05_ao.png'])[...,:1]); COAT=image('coat',g5); g5=g5.copy(); g5[...,:3]=lin('#8e7468')*(.75+.4*w5)*np.clip(lum/.2,.8,1.1); INN=image('inner',g5)
n5=pix(T5['male_casualsuit05_normal.png']); N5=image('coat_n',n5.copy(),1024,False)
# hair that falls over the eyes is swept up to the brow; every hair picture is made one grey, so the game can give it any colour
bz=min(v.co.z for v in O['eyebrow009'].data.vertices); fy=min(v.co.y for v in O['high-poly'].data.vertices)
for k_ in ('short03','bob01','bob02','braid01'):
    for v in O[k_].data.vertices:
        t=float(S(fy+.075,fy+.035,np.float64(v.co.y))*S(.088,.06,np.float64(abs(v.co.x))))
        if v.co.z<bz+.012 and t>0: v.co.z+=((bz+.012-(bz+.012-v.co.z)*.12)-v.co.z)*t
O['short02'].name='hair'; [O.remove(O[k]) for k in ('eyebrow009','eyebrow001','eyelashes01')]; O['high-poly'].name='eyes'; boots.name='boots'; body.name='skin'
HAIRS=[o.name for o in O if o.name in ('short01','short03','short04','bob01','bob02','long01','ponytail01','braid01','afro01')]
for k in HAIRS: O[k].name='hair_'+k
SETS=dict(skin=(skin,None,.62),skin_f=(skinf,None,.62),top=(sh,nor,.92),legs=(tr,nor,.94),boots=(boot,None,.7),coat=(COAT,N5,.95),inner=(INN,None,.95))
def mat(ob,img,nrm,rough,alpha=False):
    m=bpy.data.materials.new(ob.name); m.use_nodes=True; t=m.node_tree; b=t.nodes['Principled BSDF']; b.inputs['Roughness'].default_value=rough; i=t.nodes.new('ShaderNodeTexImage'); i.image=img; t.links.new(i.outputs[0],b.inputs['Base Color'])
    if alpha: t.links.new(i.outputs[1],b.inputs['Alpha']); m.surface_render_method='DITHERED'
    if nrm: q=t.nodes.new('ShaderNodeTexImage'); q.image=nrm; k=t.nodes.new('ShaderNodeNormalMap'); k.inputs[0].default_value=1.4; t.links.new(q.outputs[0],k.inputs[1]); t.links.new(k.outputs[0],b.inputs['Normal'])
    ob.data.materials.clear(); ob.data.materials.append(m)
for k,v in SETS.items(): mat(O[k],*v)
for k,r,tint in (('hair',.75,None),('eyes',.25,None),*(('hair_'+q,.75,None) for q in HAIRS)):
    im=[x.image for x in O[k].data.materials[0].node_tree.nodes if x.type=='TEX_IMAGE'][0]; a=pix(im).copy(); s=min(1024,im.size[0]); 
    if k.startswith(('hair','beard')): g_=a[...,:3].mean(-1,keepdims=True); on=a[...,3]>.5; m_=np.median(g_[on]); a[...,:3]=np.clip(.5*(g_/m_)**(.45 if 'braid' in k else .75),.04,1)
    if k=='eyes': a[...,:3]*=.86
    mat(O[k],image(k,a,s),None,r,k!='eyes')
ey=O['eyes']; ea=pix([x.image for x in ey.data.materials[0].node_tree.nodes if x.type=='TEX_IMAGE'][0]); h,w=ea.shape[:2]; bm=bmesh.new(); bm.from_mesh(ey.data); u=bm.loops.layers.uv.active
bmesh.ops.delete(bm,geom=[f for f in bm.faces if np.mean([ea[min(h-1,int(l[u].uv[1]%1*h)),min(w-1,int(l[u].uv[0]%1*w)),3] for l in f.loops])<.6],context='FACES'); bm.to_mesh(ey.data); bm.free(); print('EYE',len(ey.data.polygons))
mx=O['top'].data.materials[0].node_tree; b=mx.nodes['Principled BSDF']; i=b.inputs['Base Color'].links[0].from_node; q=mx.nodes.new('ShaderNodeMix'); q.data_type='RGBA'; q.blend_type='MULTIPLY'; q.inputs[0].default_value=1; q.inputs[7].default_value=(.42,.115,.08,1); mx.links.new(i.outputs[0],q.inputs[6]); mx.links.new(q.outputs[2],b.inputs['Base Color'])
for o in O:
    if o.type=='MESH':
        for p in o.data.polygons: p.use_smooth=True
bpy.ops.wm.save_as_mainfile(filepath=OUT+'/finished.blend')
