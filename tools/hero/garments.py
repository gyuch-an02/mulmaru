# The clothes sewn on the island: durumagi, jeogori, baeja, baji, dorongi, satgat, nambawi, tosi, jipsin and seolpi. Run inside export.py,
# on the body as it stands in finished.blend, before the pose of the game. They are cut around the body itself, so they fit it, and every
# slider moves them with it. No pictures: the corner coordinates are metres round and down the cloth, and tens of v name the stuff,
# read by garb.ts: 0 cloth, 1 trim, 2 white, 3 fur, 4 cord and straw.
CLOTH,TRIM,WHITE,FUR,CORD=range(5); GARM=[]; RNG=np.random.default_rng(5)
plain_=canvas('plain',(2,2,2),16)
BODY_=[]                       # every point of body and clothes with its bones, to borrow weights from
for n_ in ('skin','legs','boots'):
    o_=O[n_]; e_=o_.evaluated_get(dep); gn_={g.index:g.name for g in o_.vertex_groups}
    for v in e_.data.vertices:
        w={gn_[g.group]:g.weight for g in v.groups if gn_.get(g.group) in rig.data.bones and g.weight>.01}
        if w: BODY_.append((v.co.copy(),w))
from mathutils.kdtree import KDTree as KD_
from mathutils.bvhtree import BVHTree as BVH_
def limb_(w): return max(w,key=w.get).startswith(('upperarm','lowerarm','hand','thumb','index','middle','ring','pinky'))
KB={k:KD_(len(BODY_)) for k in ('all','arm','body')}
for i_,(c_,w_) in enumerate(BODY_): KB['all'].insert(c_,i_); KB['arm' if limb_(w_) else 'body'].insert(c_,i_)
for t_ in KB.values(): t_.balance()
def surface(names,want):       # the outside of these pieces, arms alone or all but the arms
    V=[];F=[]
    for n in names:
        o=O[n]; e=o.evaluated_get(dep); gn={g.index:g.name for g in o.vertex_groups}; b=len(V); arm=[]
        for v in e.data.vertices: w={gn[g.group]:g.weight for g in v.groups if gn.get(g.group) in rig.data.bones}; arm.append(bool(w) and limb_(w)); V.append(v.co.copy())
        F+=[tuple(b+i for i in p.vertices) for p in e.data.polygons if (sum(arm[i] for i in p.vertices)>len(p.vertices)/2)==(want=='arm')]
    return BVH_.FromPolygons(V,F)
TOR,ARM_=surface(('skin','top','legs'),'body'),surface(('skin','top'),'arm')
bone=lambda n:Vector(rig.data.bones[n].head_local)
def around(z,seg,cy=-.02,ease=.02,tree=TOR):   # a tight ring of cloth round the body at this height: no hollow at the breast or between the legs
    P=[]
    for i in range(128):
        a=2*math.pi*i/128; d=Vector((math.sin(a),-math.cos(a),0)); h=tree.ray_cast(Vector((0,cy,z))+d*.6,-d,.6)
        if h[0]: P.append((h[0].x,h[0].y))
    P=sorted(set((round(x,4),round(y,4)) for x,y in P)); hull=[]
    for pts in (P,P[::-1]):
        k=len(hull)
        for p in pts:
            while len(hull)-k>=2 and (hull[-1][0]-hull[-2][0])*(p[1]-hull[-2][1])-(hull[-1][1]-hull[-2][1])*(p[0]-hull[-2][0])<=0: hull.pop()
            hull.append(p)
        hull.pop()
    out=[]
    for i in range(seg):
        a=2*math.pi*i/seg; dx,dy=math.sin(a),-math.cos(a); best=.02
        for (x1,y1),(x2,y2) in zip(hull,hull[1:]+hull[:1]):
            ex,ey=x2-x1,y2-y1; den=dx*ey-dy*ex
            if abs(den)<1e-9: continue
            t=(x1*ey-(y1-cy)*ex)/den; u=((x1)*dy-(y1-cy)*dx)/den
            if t>0 and -.001<=u<=1.001: best=max(best,t)
        out.append(best+ease)
    return out
def solid(rows,name='s'):      # rings of points closed at both ends
    bm=bmesh.new(); R=[[bm.verts.new(p) for p in r] for r in rows]; n=len(rows[0])
    for a,b in zip(R,R[1:]):
        for i in range(n): bm.faces.new((a[i],a[(i+1)%n],b[(i+1)%n],b[i]))
    for r in (R[0],R[-1]): bm.faces.new(r)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(plain_); o=O.new(name,me); col.objects.link(o); return o
def path(P,k):                 # a smooth line through these points
    P=[Vector(p) for p in P]; L=[]
    for i in range(len(P)-1):
        a,b,c,d=P[max(i-1,0)],P[i],P[i+1],P[min(i+2,len(P)-1)]
        for t in np.linspace(0,1,k,endpoint=False): L.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-3*c+d-a)*t**3))
    return L+[P[-1]]
def tube(P,R,seg=24,flat=1):   # rings along a line; R a radius to each
    rows=[]; up=Vector((0,0,1))
    for i,p in enumerate(P):
        d=(P[min(i+1,len(P)-1)]-P[max(i-1,0)]).normalized(); s=d.cross(Vector((0,1,0))).normalized(); t=s.cross(d); rows.append([p+(s*math.cos(a)*flat+t*math.sin(a))*R[i] for a in np.linspace(0,2*math.pi,seg,endpoint=False)])
    return rows
def fuse(obs,voxel=.008,smooth=5,tris=6000):   # sewn into one skin
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in obs]; bpy.context.view_layer.objects.active=obs[0]
    if len(obs)>1: bpy.ops.object.join()
    o=bpy.context.object; m=o.modifiers.new('r','REMESH'); m.mode='VOXEL'; m.voxel_size=voxel; bpy.ops.object.modifier_apply(modifier='r'); m=o.modifiers.new('s','SMOOTH'); m.iterations=smooth; m.factor=.5; bpy.ops.object.modifier_apply(modifier='s'); o['tris']=tris; return o
def thin(o,tris):
    bpy.context.view_layer.objects.active=o; n=sum(len(p.vertices)-2 for p in o.data.polygons)
    if n>tris: m=o.modifiers.new('d','DECIMATE'); m.ratio=tris/n; bpy.ops.object.modifier_apply(modifier='d')
def push(o,f):                 # moves every point along its normal by f(point, normal)
    N=[v.normal.copy() for v in o.data.vertices]
    for v,n in zip(o.data.vertices,N): v.co+=n*f(v.co,n)
def drop(o,f):                 # takes away the faces whose middle answers yes: the caps nobody should see
    bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm,geom=[q for q in bm.faces if f(q.calc_center_median(),q.normal)],context='FACES'); bm.to_mesh(o.data); bm.free()
def coords_(o,stuff,uv):       # uv(point, middle of its face) in metres
    L=o.data.uv_layers.get('UVMap') or o.data.uv_layers.new(name='UVMap')
    for p in o.data.polygons:
        for i in p.loop_indices: u,v=uv(o.data.vertices[o.data.loops[i].vertex_index].co,p.center); L.data[i].uv=(u,stuff*10+5+v)
def S_(a,b,x): t=min(1,max(0,(x-a)/(b-a))); return t*t*(3-2*t)
AX={s:path([(s*.13,-.01,1.46),(s*.201,-.015,1.425),(s*.374,-.018,1.243),(s*.507,-.207,1.116)],8) for s in (-1,1)}
def armside(p): return abs(p.x)>.17 and p.z>1.02 and min((q-p).length for q in AX[1 if p.x>0 else -1])<.115 and (abs(p.x)>.235 or p.z>1.3)
def unroll(p,c):               # round the body or round the arm, and down it
    if armside(c):
        s=1 if c.x>0 else -1; i=min(range(len(AX[s])),key=lambda i:(AX[s][i]-c).length); q=AX[s][i]; d=(AX[s][min(i+1,len(AX[s])-1)]-AX[s][max(i-1,0)]).normalized(); a=d.cross(Vector((0,1,0))).normalized(); b=a.cross(d); f=lambda r:math.atan2(r.dot(b),r.dot(a)); m=f(c-q); t=f(p-q); t+=2*math.pi*round((m-t)/(2*math.pi)); return t*.08,i*.022+(p-q).dot(d)
    m=math.atan2(c.x,-(c.y+.02)); t=math.atan2(p.x,-(p.y+.02)); t+=2*math.pi*round((m-t)/(2*math.pi)); return t*.19,1.6-p.z
# ---------- strips, cords and fur along a line
def strip(P,N,w,t,stuff,seg=0):
    n0=len(bits); ribbon(P,N,w,t,plain_); o=bits.pop(); L=[0]
    for a,b in zip(P,P[1:]): L.append(L[-1]+(b-a).length)
    near_=lambda c:min(range(len(P)),key=lambda i:(P[i]-c).length); coords_(o,stuff,lambda p,c:((p-P[near_(c)]).length,L[near_(p)])); return o
def rope(P,r,stuff,fuzz=0,seg=8,loop=False):
    bm=bmesh.new(); R=[]; n=len(P); a=None    # each ring is turned as the one before it: a new start would twist the rope shut
    for i,p in enumerate(P):
        d=(P[(i+1)%n]-P[i-1] if loop else P[min(i+1,n-1)]-P[max(i-1,0)]).normalized(); a=(a-d*a.dot(d) if a else d.cross(Vector((0,0,1)) if abs(d.z)<.9 else Vector((0,1,0)))).normalized(); b=a.cross(d); row=[]
        for k in range(seg): t=2*math.pi*k/seg; e=a*math.cos(t)+b*math.sin(t); row.append(bm.verts.new(p+e*(r*(1+fuzz*(mn.noise((p+e*r)*55)+.6*mn.noise((p+e*r)*120))))))
        R.append(row)
    if loop: j=min(range(seg),key=lambda j:(R[0][j].co-R[-1][0].co).length); R.append(R[0][j:]+R[0][:j])
    for a,b in zip(R,R[1:]):
        for k in range(seg): bm.faces.new((a[k],a[(k+1)%seg],b[(k+1)%seg],b[k]))
    if not loop: bm.faces.new(R[0]); bm.faces.new(R[-1])
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); me=bpy.data.meshes.new('c'); bm.to_mesh(me); bm.free(); me.materials.append(plain_); o=O.new('c',me); col.objects.link(o); L=[0]
    for a,b in zip(P,P[1:]): L.append(L[-1]+(b-a).length)
    near_=lambda c:min(range(n),key=lambda i:(P[i]-c).length); coords_(o,stuff,lambda p,c:((p-P[near_(p)]).dot(Vector((1,1,1)))+.1,L[near_(p)])); return o
def onto(tree,pts,off,frm=None):   # these points laid on a surface from in front (or from `frm`): place and direction out
    P=[];N=[]
    for q in pts:
        q=Vector(q); d=(Vector((0,-1,0)) if q.y<=0 else Vector((0,1,0))) if frm is None else frm(q); h=tree.ray_cast(q+d*.6,-d,1.2)
        if h[0]: n=h[1] if h[1].dot(d)>0 else -h[1]; P.append(h[0]+n*off); N.append(n)
    return P,N
def even(P,k):                 # k steps of one length
    L=[0]
    for a,b in zip(P,P[1:]): L.append(L[-1]+(b-a).length)
    out=[]
    for t in np.linspace(0,L[-1],k): i=min(len(P)-2,max(0,int(np.searchsorted(L,t))-1)); f=(t-L[i])/max(1e-6,L[i+1]-L[i]); out.append(P[i].lerp(P[i+1],f))
    return out
def soft_(P,n=2):
    for _ in range(n): P=[P[0]]+[(P[i-1]+P[i]*2+P[i+1])/4 for i in range(1,len(P)-1)]+[P[-1]]
    return P
def tree_(o): return BVH_.FromPolygons([v.co.copy() for v in o.data.vertices],[p.vertices[:] for p in o.data.polygons])
def borrow(c,which='all',k=10):    # the bones of the nearest of the body
    W={}
    for q,i,d in KB[which].find_n(c,k):
        for b,w in BODY_[i][1].items(): W[b]=W.get(b,0)+w/(d+.01)
    t=sum(W.values()); return {b:w/t for b,w in W.items()}
def blend(a,b,t): return {k:a.get(k,0)*(1-t)+b.get(k,0)*t for k in {*a,*b}}
def finish_(name,obs,weigh):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in obs]; bpy.context.view_layer.objects.active=obs[0]
    if len(obs)>1: bpy.ops.object.join()
    p=bpy.context.object; p.name=name; p.data.materials.clear(); p.data.materials.append(plain_); p.parent=rig; md=p.modifiers.new('Armature','ARMATURE'); md.object=rig; vg={}
    for f in p.data.polygons: f.use_smooth=True; f.material_index=0
    W=[weigh(v.co) for v in p.data.vertices]; adj=[[] for _ in W]
    for e in p.data.edges: a,b=e.vertices; adj[a].append(b); adj[b].append(a)
    for _ in range(12 if weigh is weigh_coat else 3): W=[blend(W[i],{k:sum(W[j].get(k,0) for j in adj[i])/len(adj[i]) for k in {k for j in adj[i] for k in W[j]}},.5) if adj[i] else W[i] for i in range(len(W))]
    for i,w in enumerate(W):
        t=sum(w.values()) or 1
        for b,k in w.items():
            if k/t<.004: continue
            if b not in vg: vg[b]=p.vertex_groups.new(name=b)
            vg[b].add([i],k/t,'REPLACE')
    GARM.append(name); print('GRIP cut',name,sum(len(f.vertices)-2 for f in p.data.polygons)); return p
def bodice(hem,ease,sleeve,flare,folds,shoulder=1.553,wrist=1,seg=72,sleeves=True,voxel=.008,tris=6500):
    zs=list(np.arange(shoulder,1.0,-.025))+list(np.arange(1.0,hem-.001,-.03))+[hem]; low=around(.97,seg,ease=ease); rows=[]; rr=[]
    for z in zs:
        r=around(max(z,.93),seg,ease=ease*(S_(shoulder+.01,shoulder-.09,z)*.75+.25))
        if z<.97: k=.97-z; r=[max(a,b)+flare*k*(.55+.45*abs(math.cos(2*math.pi*i/seg))) for i,(a,b) in enumerate(zip(low,r))]
        rr.append(r)
    for _ in range(2): rr=[rr[0]]+[[(a+2*b+c)/4 for a,b,c in zip(x,y,z_)] for x,y,z_ in zip(rr,rr[1:],rr[2:])]+[rr[-1]]
    for z,r in zip(zs,rr): rows.append([Vector((math.sin(2*math.pi*i/seg)*q,-.02-math.cos(2*math.pi*i/seg)*q,z)) for i,q in enumerate(r)])
    parts_=[solid(rows)]
    if sleeves:
        for s in (-1,1): P=AX[s]; e=len(P)-1; k=int(round(e*wrist)); parts_.append(solid(tube(P[:k+1],[sleeve[0]+(sleeve[1]-sleeve[0])*S_(0,.45,i/e)+(sleeve[2]-sleeve[1])*S_(.45,1,i/e) for i in range(k+1)],28,.86)))
    o=fuse(parts_,voxel,6,tris)
    push(o,lambda p,n:folds*(mn.noise(Vector((p.x*9,p.y*9,p.z*2.2)))*S_(1.25,.85,p.z)*1.2+mn.noise(p*13)*.45+(mn.noise(Vector((p.x*8,p.y*8,p.z*34)))*.7*max(0,1-abs(p.z-1.245)/.12) if abs(p.x)>.25 else 0)+mn.noise(Vector((p.x*7,p.y*7,p.z*26)))*.5*max(0,1-abs(p.z-1.08)/.08)))
    thin(o,tris); return o
def legs_(c):                  # a skirt goes with the thighs: each half with its own, the middle with both
    if c.z>.99: return None
    k=S_(.99,.8,c.z); s=S_(-.075,.075,c.x); h={'pelvis':1}; return blend(h,{'thigh_l':s,'thigh_r':1-s},k*.93)
def weigh_coat(c):
    k=legs_(c); a=armside(c); 
    if a: return borrow(c,'arm')
    w=borrow(c,'body'); w={b:v for b,v in w.items() if not b.startswith(('thigh','calf'))} or {'pelvis':1}
    return blend(w,k,S_(1.0,.93,c.z)) if k else w
def collar_(o,low,w,dong=True,right=-.082):    # the band of the neck: the wearer's left lies over the right, and a white strip keeps it clean
    t=tree_(o); out=[]
    neck=lambda s:[(0,.07,1.553),(s*.045,.055,1.553),(s*.07,.012,1.55),(s*.076,-.035,1.532)]
    for s,end in ((-1,(.012,low+.075)),(1,(right,low))):
        A=neck(s); front=[(s*.068,1.485),(s*.052,1.43),(end[0]*.45+s*.02,(1.43+end[1])/2),(end[0],end[1])]
        P=[];N=[]
        for x,y,z in A: h=t.find_nearest(Vector((x,y,z-.012))); d=Vector((x,y+.01,.05)).normalized(); P.append(h[0]+Vector((0,0,.005))+d*.011); N.append((Vector((x,y+.02,0)).normalized()+Vector((0,0,.55))).normalized())
        p,n=onto(t,[(x,-.05,z) for x,z in front],.004+(.004 if s==1 else 0)); P+=p; N+=n; P=soft_(even(path(P,6),34),2); N=[t.find_nearest(q) for q in P]; N=[(q[1] if q[1].dot(p-Vector((0,-.02,p.z)))>0 else -q[1]) for q,p in zip(N,P)]; N=[n.lerp((Vector((p.x,p.y+.005,0)).normalized()+Vector((0,0,.35))).normalized(),S_(1.47,1.515,p.z)).normalized() for p,n in zip(P,N)]
        out.append(strip(P,N,w,.006,TRIM))
        if dong:
            D=[]
            for i,p in enumerate(P[:-3]): d=(P[min(i+1,len(P)-1)]-P[max(i-1,0)]).normalized(); e=d.cross(N[i]).normalized(); e=e if (e.z>0 or i<8 and e.dot(Vector((0,-.02,1.6))-p)>0) else -e; D.append(p+e*w*.42+N[i]*.004)
            out.append(strip(soft_(D,3),N[:-3],.017,.005,WHITE))
    return out
def bow_(tree,x,z,long,w=.022,stuff=TRIM):     # the ribbon of the front: one loop and two ends hanging
    out=[]; b=tree.ray_cast(Vector((x,-.7,z)),Vector((0,1,0)),1)[0]; f=Vector((0,-1,0))
    out.append(rope([b+f*.012+Vector((0,0,.012)),b+f*.019,b+f*.012-Vector((0,0,.012))],.012,stuff,0,8))
    L=[b+f*(.012+.02*math.sin(a))+Vector((-.066*math.sin(a*.5)*1,0,.012*math.sin(a)-.012*a/6)) for a in np.linspace(0,2*math.pi,14)]; out.append(strip(L,[Vector((0,0,1))]*14,w,.002,stuff))
    for dx,l in ((.012,long),(-.02,long*.82)):
        P=[(x+dx*t*1.6,-.05,z-.008-l*t) for t in np.linspace(0,1,9)]; p,n=onto(tree,P,.008); p[0]=b+f*.013; out.append(strip(soft_(p,1),n,w,.002,stuff))
    return out
def rim(tree,z,k=48,off=.004,cy=-.02):   # once round the body at this height
    P=[]
    for a in np.linspace(0,2*math.pi,k,endpoint=False):
        d=Vector((math.sin(a),-math.cos(a),0)); h=tree.ray_cast(Vector((0,cy,z)),d,1); P.append(h[0]+d*off if h[0] else Vector((0,cy,z))+d*.2)
    return P
def white_(o,f):               # what shows between the bands of the neck is the shirt under it
    L=o.data.uv_layers['UVMap'].data
    for p in o.data.polygons:
        if f(p.center):
            for i in p.loop_indices: L[i].uv[1]+=WHITE*10
def cuff(o_,s,at,r,stuff,fat,fuzz):
    P=AX[s]; i=int(round((len(P)-1)*at)); d=(P[min(i+1,len(P)-1)]-P[i-1]).normalized(); a=d.cross(Vector((0,1,0))).normalized(); b=a.cross(d); return rope([P[i]+(a*math.cos(t)*.86+b*math.sin(t))*r for t in np.linspace(0,2*math.pi,24,endpoint=False)],fat,stuff,fuzz,8,True)
capped=lambda hem,sh:(lambda c,n:(n.z<-.8 and c.z<hem+.012) or (n.z>.6 and c.z>sh-.014))
def sink_(o):    # the edge at the neck lies under the band
    for v in o.data.vertices:
        k=S_(1.43,1.47,v.co.z)*S_(.15,.118,math.hypot(v.co.x,v.co.y-.012)); v.co.z-=.014*k
def coat_(name,hem,ease,sleeve,flare,folds,low,w,tie,tris,furs=None):
    o=bodice(hem,ease,sleeve,flare,folds,tris=tris); t=tree_(o); over=[]
    p,n=onto(t,[(-.082-.02*k,-.05,low-.02-(low-.02-hem-.004)*k) for k in np.linspace(0,1,16)],.0035); over.append(strip(p,n,.012,.003,TRIM))   # the edge of the panel that lies on top
    over+=collar_(o,low,w)+bow_(t,-.085,low-.012,tie)
    fur=[]
    if furs:
        fur=[rope(rim(t,hem+.012,56),.016,FUR,.55,9,True),rope(soft_([q+m*.006 for q,m in zip(p,n)]),.013,FUR,.55,8)]+[cuff(o,s,1,sleeve[2],FUR,.017,.5) for s in (-1,1)]
        c=[];
        for s in (-1,1):
            A=[(0,.08,1.55),(s*.052,.064,1.55),(s*.08,.014,1.545),(s*.086,-.038,1.522)]; P=[]
            for q in A: P.append(t.find_nearest(Vector(q))[0]+Vector((0,0,.012)))
            q,m=onto(t,[(x,-.05,z) for x,z in ((s*.08,1.46),(s*.055,1.41),((-.082 if s>0 else .01)*.5+s*.02,1.36),(-.07 if s>0 else .0,low+(.02 if s>0 else .08)))],.012); c.append(rope(soft_(even(path(P+q,6),30),2),.021,FUR,.5,9))
        fur+=c
    drop(o,capped(hem,1.553)); sink_(o); vee=lambda c:c.y<-.03 and c.z>low+.09 and abs(c.x+.006)<(c.z-low-.09)*.46; drop(o,lambda c,n:vee(c) and c.z>1.452); coords_(o,CLOTH,unroll); white_(o,vee); a=finish_(name,[o]+over,weigh_coat); b=finish_(name+'_fur',fur,weigh_coat) if fur else None; return a,b
coat_('durumagi',.53,.03,(.083,.08,.07),.26,.0075,1.262,.05,.26,8000,True)
coat_('jeogori',.955,.027,(.074,.069,.06),.22,.005,1.262,.044,.17,6000)
# ---------- baeja: no sleeves, open down the front, fur down the front and round the hem
o=bodice(.945,.024,None,.12,.0035,sleeves=False,tris=3200); t=tree_(o); over=[]
for s in (-1,1):
    p,n=onto(t,[(s*x,-.05,z) for x,z in ((.07,1.47),(.056,1.42),(.036,1.36),(.024,1.3),(.021,1.2),(.021,1.1),(.021,1.0),(.021,.955))],.0125); A=[t.find_nearest(Vector(q))[0]+Vector((0,0,.008)) for q in ((0,.075,1.552),(s*.05,.06,1.552),(s*.078,.012,1.548),(s*.08,-.035,1.522))]
    over.append(rope(soft_(even(path(A+p,6),40),1),.0125,FUR,.55,8))
over.append(rope(rim(t,.957,56),.0125,FUR,.55,8,True)); over+=bow_(t,0,1.255,.13,.016)
drop(o,capped(.945,1.553)); drop(o,lambda c,n:c.y<-.03 and abs(c.x)<np.interp(c.z,(.95,1.3,1.36,1.42,1.47,1.53),(.021,.027,.043,.063,.075,.08))); coords_(o,CLOTH,unroll); finish_('baeja',[o]+over,lambda c:{b:v for b,v in borrow(c,'body').items() if not b.startswith(('thigh','calf'))} or {'pelvis':1})
# ---------- baji: wide legs gathered at the ankle and tied
LEG={s:path([(s*.095,-.012,.93),(s*.122,-.01,.76),(s*.152,-.03,.52),(s*.178,-.02,.3),(s*.192,-.008,.165),(s*.195,-.008,.1)],7) for s in (-1,1)}
hip=[[Vector((math.sin(2*math.pi*i/56)*q,-.02-math.cos(2*math.pi*i/56)*q,z)) for i,q in enumerate(around(max(z,.93),56,ease=.007))] for z in (1.075,1.05,1.0,.96,.92,.88)]; e=len(LEG[1])-1
rad=lambda u:.108+.004*math.sin(u*3)-.054*S_(.8,.93,u)
o=fuse([solid(hip)]+[solid(tube(LEG[s],[rad(i/e) for i in range(e+1)],26,1)) for s in (-1,1)],.008,6); push(o,lambda p,n:.008*(mn.noise(Vector((p.x*8,p.y*8,p.z*3)))+.5*mn.noise(p*12)+1.1*mn.noise(Vector((p.x*14,p.y*14,p.z*30)))*max(0,1-abs(p.z-.23)/.09)+.7*mn.noise(Vector((p.x*9,p.y*9,p.z*26)))*max(0,1-abs(p.z-.52)/.08))); thin(o,6000); over=[]
def legroll(p,c):
    s=1 if c.x>0 else -1; q=min(LEG[s],key=lambda q:abs(q.z-c.z)) if c.z<.9 else Vector((0,-.02,c.z)); m=math.atan2(c.x-q.x,-(c.y-q.y)); a=math.atan2(p.x-q.x,-(p.y-q.y)); a+=2*math.pi*round((m-a)/(2*math.pi)); return a*(.1 if c.z<.9 else .18),1.1-p.z
t=tree_(o)
for s in (-1,1):
    q=Vector((s*.193,-.008,.15)); P=[]
    for a in np.linspace(0,2*math.pi,20,endpoint=False): d=Vector((math.sin(a),-math.cos(a),0)); P.append(q+d*.0615)
    over.append(strip(P+P[:1],[(p-q).normalized() for p in P+P[:1]],.022,.003,WHITE))
drop(o,lambda c,n:n.z>.8 and c.z>1.06 or n.z<-.8 and c.z<.108); coords_(o,CLOTH,legroll)
def weigh_leg(c):
    w=borrow(c,'body',14); return w if c.z<.8 else blend(w,{'pelvis':1},.0)
finish_('baji',[o]+over,weigh_leg)
# ---------- tosi: a sleeve for the wrist, the hand bare
over=[]
for s in (-1,1):
    P=AX[s]; a,b=P[16],P[-1]; L=[a.lerp(b,k) for k in np.linspace(.36,1.02,9)]; d=(b-a).normalized(); u=d.cross(Vector((0,1,0))).normalized(); v=u.cross(d); rows=[]
    for i,q in enumerate(L):
        r=[]
        for k in np.linspace(0,2*math.pi,24,endpoint=False): e_=u*math.cos(k)+v*math.sin(k); h=ARM_.ray_cast(q+e_*.2,-e_,.2); r.append((h[0]-q).length if h[0] else .034)
        m=max(np.percentile(r,75),.03)+.009; rows.append([q+(u*math.cos(k)+v*math.sin(k))*(m*.6+min(r[j],m*1.4)*.4+.006*min(1,i/2)) for j,k in enumerate(np.linspace(0,2*math.pi,24,endpoint=False))])
    o=solid(rows); drop(o,lambda c,n:abs(n.dot(d))>.9); coords_(o,CLOTH,unroll); over.append(o)
    for i,f in ((8,.0105),): over.append(rope([p+(p-L[i]).normalized()*.001 for p in rows[i]],f,FUR,.5,7,True))
finish_('tosi',over,lambda c:borrow(c,'arm'))
# ---------- satgat, a wide low cone of split reed on a ring that sits on the head
def lathe(rows,stuff,seg,f=None,at=C0):
    bm=bmesh.new(); R=[[bm.verts.new(Vector((math.cos(2*math.pi*i/seg)*r,math.sin(2*math.pi*i/seg)*r,z+(f(r,2*math.pi*i/seg) if f else 0)))+at) for i in range(seg)] for z,r in rows]; ul=bm.loops.layers.uv.new('UVMap')
    for j,(a,b) in enumerate(zip(R,R[1:])):
        for i in range(seg):
            q=bm.faces.new((a[i],a[(i+1)%seg],b[(i+1)%seg],b[i]))
            for l,(ii,jj) in zip(q.loops,((i,j),(i+1,j),(i+1,j+1),(i,j+1))): l[ul].uv=(ii/seg,stuff*10+5+rows[jj][1])
    me=bpy.data.meshes.new('l'); bm.normal_update(); bm.to_mesh(me); bm.free(); me.materials.append(plain_); o=O.new('l',me); col.objects.link(o); return o
bow=lambda r,a:.0035*math.sin(a*3+1)*r/.3+.0025*mn.noise(Vector((math.cos(a)*4,math.sin(a)*4,r*9)))
RIM,TOP=.315,.185; cone=lambda r:1.708+TOP*(1-r/RIM)**.93
o=lathe([(cone(r),r) for r in np.linspace(RIM,.004,15)],CLOTH,72,bow); u=lathe([(cone(r)-.007,r) for r in np.linspace(.004,RIM,8)],CLOTH,72,bow)
over=[o,u]+[rope([C0+Vector((math.cos(a)*r,math.sin(a)*r,cone(r)+bow(r,a)+(.001 if r<RIM else -.003))) for a in np.linspace(0,2*math.pi,60,endpoint=False)],f,CORD,.1,5,True) for r,f in ((RIM,.0055),(.24,.0022),(.165,.0022),(.09,.0022),(.03,.004))]
over.append(lathe([(1.752,.112),(1.752,.119),(1.786,.119),(1.786,.112)],TRIM,40))
O_=[o_ for o_ in over]; finish_('palm_hat',O_,lambda c:{'head':1})
# ---------- nambawi: close to the head, open at the crown, over the ears and down the nape in one piece
def edge_(a):                  # how low it hangs, by the angle from the nose
    a=abs(math.degrees(a)); return 1.728-(1.728-1.628)*S_(52,84,a)-(1.628-1.505)*S_(104,150,a)
def wide(a,z):
    x,y=math.sin(a),-math.cos(a); rx,ry=.1,(.121 if y<0 else .119); k=S_(1.76,1.84,z); r=1/math.sqrt((x/rx)**2+(y/ry)**2)+.0125; r*=math.sqrt(max(.05,1-(max(0,z-1.742)/.088)**2)) if z>1.742 else 1; back=S_(100,165,abs(math.degrees(a))); return r+back*S_(1.68,1.51,z)*.028-(1-back)*S_(1.69,1.62,z)*.006
seg=72; bm=bmesh.new(); R=[]; TP=1.808
for j in range(16):
    row=[]
    for i in range(seg): a=-math.pi+2*math.pi*(i+.5)/seg; z=edge_(a)+(TP-edge_(a))*(j/15)**.92; r=wide(a,z)+.0018*mn.noise(Vector((math.sin(a)*3,math.cos(a)*3,z*22))); row.append(bm.verts.new(C0+Vector((math.sin(a)*r,-math.cos(a)*r,z))))
    R.append(row)
for a,b in zip(R,R[1:]):
    for i in range(seg): bm.faces.new((a[i],a[(i+1)%seg],b[(i+1)%seg],b[i]))
low_=[v.co.copy() for v in R[0]]; top_=[v.co.copy() for v in R[-1]]; me=bpy.data.meshes.new('n'); bm.normal_update(); bm.to_mesh(me); bm.free(); me.materials.append(plain_); o=O.new('n',me); col.objects.link(o)
coords_(o,CLOTH,lambda p,c:(math.atan2(p.x,-(p.y-C0.y))*.11 if abs(c.x)>.02 or c.y<0 else (math.atan2(abs(p.x),-(p.y-C0.y)) if c.x>0 else -math.atan2(abs(p.x),-(p.y-C0.y)))*.11,1.85-p.z))
seam=[C0+Vector((0,-wide(0,z)-.001,z)) for z in np.linspace(1.735,TP,8)]
finish_('fur_hat',[o,rope(low_,.0115,FUR,.55,8,True),rope(top_,.0085,FUR,.5,7,True),rope(seam,.0028,TRIM,0,5)],lambda c:blend({'head':1},{'neck_01':.5,'spine_03':.5},S_(1.6,1.5,c.z)*.45))
# ---------- dorongi: straw laid in tiers over the shoulders
CZ=(.8,1.0,1.3,1.4,1.45,1.49,1.515,1.545); CX=(.43,.395,.345,.312,.282,.235,.17,.092); CY=(.27,.238,.206,.192,.178,.155,.126,.088)
def cape(a,z):                 # how far the straw stands from the middle: shoulders first, then falling straight and a little outwards
    x,y=math.sin(a),math.cos(a); rx,ry=np.interp(z,CZ,CX),np.interp(z,CZ,CY); return 1/math.sqrt((x/rx)**2+(y/ry)**2)
def cpt(a,z,o=0): r=cape(a,z)+o; return Vector((math.sin(a)*r,-.012-math.cos(a)*r,z))
over=[]; HEM=.84
o=solid([[cpt(2*math.pi*i/48,z,-.012) for i in range(48)] for z in list(np.arange(1.54,HEM+.08,-.03))]); drop(o,lambda c,n:abs(n.z)>.93 and (c.z<HEM+.12 or c.z>1.53)); coords_(o,CORD,lambda p,c:(math.atan2(p.x,-p.y)*.25,1.55-p.z)); over.append(o)
bm=bmesh.new(); ul=bm.loops.layers.uv.new('UVMap')
for tier,(z0,ln,n,off) in enumerate(((1.02,.2,210,.0),(1.15,.215,200,.006),(1.27,.215,190,.011),(1.37,.19,170,.015),(1.45,.17,140,.018),(1.505,.12,110,.02),(1.54,.09,70,.022))):
    for i in range(n):
        a=2*math.pi*(i+RNG.uniform(-.35,.35))/n; l=ln*RNG.uniform(.82,1.16); w=RNG.uniform(.013,.02)*(1 if tier<4 else .8); tw=RNG.normal(0,.045); lift=RNG.uniform(.0,.014); row=[]; uu=RNG.integers(0,16); K_=3
        for j in range(K_+1):
            t=j/K_; z=z0-l*t; aa=a+tw*t; c=cpt(aa,z,off+.004+lift*t*t+(.012*t*t)); e=cpt(aa+.02,z,off+.004)-cpt(aa-.02,z,off+.004); e.normalize(); ww=w*(1-.25*t); row.append((bm.verts.new(c-e*ww/2),bm.verts.new(c+e*ww/2)))
        for j,(p,q) in enumerate(zip(row,row[1:])):
            f=bm.faces.new((p[0],q[0],q[1],p[1])); f.normal_update()
            for l_,(uu_,vv) in zip(f.loops,((0,j),(0,j+1),(1,j+1),(1,j))): l_[ul].uv=((uu+uu_),CORD*10+15+vv/K_)   # its own tens: the frayed ends are cut out there
for f in bm.faces:
    m=f.calc_center_median()
    if f.normal.dot(Vector((m.x,m.y,0)))<0: f.normal_flip()
me=bpy.data.meshes.new('d'); bm.to_mesh(me); bm.free(); me.materials.append(plain_); o=O.new('d',me); col.objects.link(o); over.append(o)
over.append(rope([cpt(a,1.538,.02)+Vector((0,0,.004)) for a in np.linspace(0,2*math.pi,40,endpoint=False)],.0085,CORD,.15,7,True))
def weigh_cape(c):             # it hangs from the shoulders and lifts a little with the arms
    w={'spine_03':1}; s='l' if c.x>0 else 'r'; k=S_(.13,.28,abs(c.x))*S_(1.52,1.40,c.z)*.25; w=blend(w,{'upperarm_'+s:1},k); g=S_(1.0,.8,c.z)*.35; q=S_(-.08,.08,c.x); return blend(w,{'pelvis':.5,'thigh_l':q*.5,'thigh_r':(1-q)*.5},g)
finish_('dorongi',over,weigh_cape)
# ---------- jipsin: a woven sole, cords from it over the wrapped foot
BT=surface(('boots',),'body'); over=[]
def sole(s,z,off):             # the outline of the foot at this height
    c=Vector((s*.206,-.07,z)); P=[]
    for a in np.linspace(0,2*math.pi,40,endpoint=False): d=Vector((math.sin(a),-math.cos(a)*1.9,0)).normalized(); h=BT.ray_cast(c+d*.3,-d,.3); P.append((h[0] if h[0] else c+d*.05)+d*off)
    return [(P[i-1]+P[i]*2+P[(i+1)%40])/4 for i in range(40)]
for s in (-1,1):
    r0,r1=sole(s,.018,.010),sole(s,.03,.011); o=solid([[Vector((p.x,p.y,-.012)) for p in r0],[Vector((p.x,p.y,.008)) for p in r1]]); coords_(o,CORD,lambda p,c:(p.x,p.y)); over.append(o)
    for z,f in ((.006,.0068),(.018,.006)): over.append(rope([Vector((p.x,p.y,z)) for p in r1],f,CORD,.12,6,True))
    N=lambda i:r1[i%40]
    for i,j,h_ in ((37,3,.052),(35,5,.066),(33,7,.078),(24,16,.075),(22,18,.06)):   # straws from edge to edge across toes and heel
        a,b=N(i),N(j); m=(a+b)/2; P=[]
        for k in np.linspace(0,1,11):
            q=a.lerp(b,k); q=Vector((q.x,q.y,.16)); h=BT.ray_cast(q,Vector((0,0,-1)),.2); P.append(Vector((q.x,q.y,(h[0].z if h[0] and 0<k<1 else .02)+.004)))
        over.append(rope(P,.0042,CORD,.1,5))
    P=[]                       # the drawstring round the instep to the heel
    for i in (0,4,9,14,20,26,31,36): q=N(i); d=(q-Vector((s*.206,-.07,q.z))).normalized(); z=.075 if i in (14,20,26) else .05; h=BT.ray_cast(Vector((s*.206,-.07,z))+Vector((d.x,d.y,0))*.3,-Vector((d.x,d.y,0)),.3); P.append((h[0] if h[0] else Vector((q.x,q.y,z)))+Vector((d.x,d.y,0))*.004)
    over.append(rope(even(path(P+P[:1],5),36)[:-1],.0042,CORD,.1,5,True))
finish_('jipsin',over,lambda c:borrow(c,'body',6))
# ---------- seolpi: a hoop of bent wood laced with cord, tied under the foot
over=[]
for s in (-1,1):
    c=Vector((s*.216,-.066,-.012)); W_=.092; toe=lambda y:.03*max(0,-y)**3; hoop=[c+Vector((math.sin(a)*W_,-math.cos(a)*.2,toe(-math.cos(a)))) for a in np.linspace(0,2*math.pi,40,endpoint=False)]; over.append(rope(hoop,.0088,TRIM,.12,8,True))
    for k in (-.55,-.18,.18,.55): x=math.sqrt(1-k*k); over.append(rope([c+Vector((k*W_,y*.2*x,toe(y*x)+.003)) for y in np.linspace(-.97,.97,9)],.0032,CORD,.1,5))
    for k in (-.72,-.45,-.2,.05,.3,.55,.78): x=math.sqrt(1-k*k); over.append(rope([c+Vector((y*W_*x,k*.2,toe(k)+.005)) for y in np.linspace(-.97,.97,5)],.0032,CORD,.1,5))
    for y0 in (-.11,-.035,.04):
        P=[]
        for k in np.linspace(-1,1,13):
            q=Vector((c.x+k*W_*.93,c.y+y0*.85,.22)); h=BT.ray_cast(q,Vector((0,0,-1)),.26); P.append(Vector((q.x,q.y,(h[0].z if h[0] and abs(k)<.6 else -.004)+.005)))
        over.append(rope(soft_(P,1),.0046,CORD,.1,5))
finish_('seolpi',over,lambda c:{'foot_'+('l' if c.x>0 else 'r'):1})
