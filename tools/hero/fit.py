# Fits the head of MakeHuman to a picture of a face (faces/m.png, faces/f.png: a front and a side of somebody who does not exist),
# and lays the skin of that picture on it. Every point below was read off the picture; only its right half is read and used for both sides.
import numpy as np
S=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def members(b,name): i=b.vertex_groups[name].index; return np.array([v.index for v in b.data.vertices if any(g.group==i and g.weight>.5 for g in v.groups)])
def blur(a,r):
    k=np.exp(-(np.arange(-3*r,3*r+1)/r)**2/2); k/=k.sum()
    for ax in (0,1): a=np.apply_along_axis(lambda v:np.convolve(np.pad(v,3*r,mode='edge'),k,'valid'),ax,a)
    return a
# mid: the middle of the face; eye: the middle of the right iris; the rest are outlines in pixels, (x, y) in front and (y, x) from the side
REF=dict(
 f=dict(mid=383.5,eye=(471.7,356.5),iris=17.2,
  up=[(433.5,372),(436,366),(440,360),(450,350),(460,345.5),(470,344),(480,344),(490,347),(500,352),(508,357),(512,360)],low=[(433.5,372),(445,371.5),(455,372),(465,372.5),(475,373),(485,372.5),(495,370),(505,365),(512,360)],
  lipup=[(383.5,530),(392,528),(400,526),(410,530),(425,541),(438,550),(447.5,555.5)],liplow=[(383.5,588),(400,587),(412,583.5),(425,575.5),(437,565),(447.5,555.5)],seam=[(383.5,552.5),(408,551),(425,554),(447,555.5)],
  wing=[(429,460),(431,470),(429,482),(421,490)],nostril=(407.5,480),jaw=[(568,480),(565,500),(558,525),(542,562),(520,595),(480,630),(440,659),(412,669),(383.5,672)],
  side=[(172,930),(196,915),(220,905),(244,899),(268,895),(290,894),(316,899),(340,902),(355,902),(376,895),(400,880),(424,865),(448,849),(458,848),(468,851),(478,865),(490,885),(508,886),(520,878),(532,879),(545,890),(550,901),(556,893),(566,890),(578,896),(590,907),(604,910),(616,907),(628,907),(640,910),(652,919),(660,935),(663,960)],
  marks=dict(nasion=(350,350),tip=(458,458),sub=(492,492),liptop=(520,530),seam=(550,552.5),lipbot=(578,588),mento=(604,604),chin=(630,630),menton=(663,672))),
 m=dict(mid=379.5,eye=(472,362.5),iris=17,
  up=[(431,380),(435,372),(440,366),(450,358),(460,354),(470,352.5),(480,352),(490,354),(500,359),(506,363),(509,366)],low=[(431,380),(440,377),(450,377.5),(460,378.5),(470,379.5),(480,379),(490,377.5),(500,373),(509,366)],
  lipup=[(379.5,550),(388,547.5),(396,546),(406,550),(422,559),(437,569),(446.5,577)],liplow=[(379.5,608.5),(396,608),(408,604),(420,598),(434,588),(446.5,577)],seam=[(379.5,573.5),(400,571.5),(425,576),(446,577)],
  wing=[(428,475),(429.5,485),(428,497),(420,505.5)],nostril=(405,494),jaw=[(568,480),(566,505),(561,530),(551,565),(537,595),(510,627),(480,657),(445,687),(415,700),(379.5,703)],
  side=[(184,945),(208,934),(232,927),(256,921),(280,910),(304,905),(320,908),(345,919),(364,920),(388,905),(412,890),(436,875),(454,863),(466,860),(478,864),(490,880),(502,905),(518,908),(532,900),(544,898),(556,905),(563,924),(570,916),(582,911),(592,913),(604,925),(618,931),(634,929),(650,927),(664,931),(676,938),(688,953),(692,970)],
  marks=dict(nasion=(355,355),tip=(466,468),sub=(503,506),liptop=(538,550),seam=(563,573.5),lipbot=(592,608.5),mento=(618,628),chin=(650,658),menton=(692,703))))
# The pictures are seen from .9 m: what lies nearer than the eyes is drawn larger and farther from them. In halves of the way between the eyes, as all here.
FARU=.9/.0311
def lens(y): return (FARU-2.35)/(FARU-2+y)
# the turnaround is the one measure of a face: half the way between its irises and their row, and how much taller it is than the large front picture
SHEET=dict(m=dict(half=52.76,eye=197.1,tall=1.021),f=dict(half=53.06,eye=202.3,tall=1.007))
# the points of the mesh those outlines belong to, from the nose outward
UP=[6841,6838,6785,6784,6790,6793,6796]; LOW=[6856,6837,6834,6831,6828,6825,6820,6817,6814]; LIPUP=[362,7118,7117,7116,11938,11966,11943,7135,7123,7128,11942,7129]; LIPLOW=[5337,11940,11939,7130,7131,7133,11941,7122]
SEAMUP=[474,7229,7228,7227,7226,11964,7225]; MOUTHUP=[571,7312,7313,7306,7307,11951,7308,7300,7299,7303,10396,7301]; MOUTHLOW=[574,7309,7310,7311,7305,7304,10379]; SEAMLOW=[523,7264,7265,7231]; WING=[11672,11673,7099,7080]; UPMID=[134,135,131,5063,164,201,291,5134,294,5054,297,302,307,312,317,343,5072,5342,362,455,466,467,509,468,474]
def along(L,n):
    """n points spread evenly over a line of points."""
    L=np.array(L,float); d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(L,axis=0),axis=1))]; t=np.asarray(n)*d[-1]; return np.stack([np.interp(t,d,L[:,i]) for i in range(2)],1)
def share(Q,ids): p=Q[ids][:,[0,2]]; d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]; return d/d[-1]
def solve(E,deg,w,r,x,k=.35,n=1500):
    """The smoothest movement that still goes where it is pulled (conjugate gradients on a plate that bends)."""
    lap=lambda v:v-(np.bincount(E[0],v[E[1]],len(v))/deg); lapT=lambda v:v-np.bincount(E[0],(v/deg)[E[1]],len(v)); K=lambda v:k*lapT(lap(v))+w*v
    m=1/(k*(1+1/deg)+w); s=r-K(x); z=m*s; p=z.copy(); q=s@z; stop=1e-14*max(r@(m*r),1e-12)
    for _ in range(n):
        if q<stop: break
        g=K(p); a=q/(p@g); x=x+a*p; s=s-a*g; z=m*s; q2=s@z; p=z+q2/q*p; q=q2
    return x
def frame(P,b): e=P[members(b,'helper-l-eye')].mean(0); return np.array([0,e[1],e[2]]),e[0]
def fit(P,b,sex,log=print):
    """Moves the points `P` of the body `b` until its head has the outlines of the picture."""
    R=REF[sex]; c,u=frame(P,b); Q=(P-c)/u; pu=R['eye'][0]-R['mid']; px=lambda q:np.stack([(np.asarray(q,float)[...,0]-R['mid'])/pu,(R['eye'][1]-np.asarray(q,float)[...,1])/pu],-1)
    F=[list(p.vertices) for p in b.data.polygons]; body=members(b,'body'); H=body[Q[body,2]>-6]; at=-np.ones(len(P),int); at[H]=np.arange(len(H)); n=len(H); X=Q[H]
    fs=[at[q] for q in F if (at[q]>=0).all()]; E=np.unique(np.concatenate([np.c_[np.r_[v,np.roll(v,-1)],np.r_[np.roll(v,-1),v]] for v in fs]),axis=0).T; deg=np.maximum(np.bincount(E[0],minlength=n),1); D=np.zeros((n,3)); mir=np.array([np.argmin(((X-x*[-1,1,1])**2).sum(1)) for x in X])
    hold=.0006+.6*S(-4.2,-5.4,X[:,2])+.3*S(1.6,3.2,X[:,1])   # neck and back of the head stay
    M=R['marks']; ks=['nasion','tip','sub','liptop','seam','lipbot','mento','chin','menton']; ys=np.array([M[k][0] for k in ks],float); yf=np.array([M[k][1] for k in ks],float); side=np.array(R['side'],float)
    sx=side[:,1]; sz=(R['eye'][1]-np.interp(side[:,0],np.r_[100,ys],np.r_[100,yf]))/pu; mid=[v for v in H if abs(Q[v,0])<2e-3 and Q[v,1]<0]; up=[v for v in UPMID]
    lowmid=sorted([v for v in mid if Q[v,2]<Q[5337,2]+1e-6 and Q[v,2]>-4.3 and Q[v,1]<-.2],key=lambda v:-Q[v,2]); top=[v for v in mid if .0<Q[v,2]<2.2 and Q[v,1]<-.4]
    nas=min((v for v in mid if -.4<Q[v,2]<.4 and Q[v,1]<-.5),key=lambda v:-Q[v,1]); off=Q[nas,1]-np.interp(R['marks']['nasion'][0],side[:,0],sx)/pu; dep=lambda z:np.interp(-np.asarray(z),-sz,sx/pu+off); zz=lambda k:(R['eye'][1]-M[k][1])/pu
    log('FIT start',sex,'u',round(u,4),'n',n,'nasion',nas)
    Y=X.copy()
    for turn in range(7):
        T={}   # point -> (x,y,z,wx,wy,wz)
        def pull(v,x=None,y=None,z=None,w=1.):
            t=T.setdefault(int(v),[0,0,0,0,0,0])
            for i,a in enumerate((x,y,z)):
                if a is not None: t[i]=float(a); t[i+3]=w
        q=Y
        def line(ids,L,w=1.,ends=None):
            s=share(Q,ids); s=(ends[0]+s*(ends[1]-ends[0])) if ends else s
            for v,p in zip(ids,px(along(L,s))): pull(v,x=p[0],z=p[1],w=w)
        line([6844]+UP+[6799],R['up'],ends=(.09,.985)); line(LOW,R['low'],ends=(.06,.95)); line(LIPUP,R['lipup']); line(LIPLOW,R['liplow'],ends=(0,.93)); line(WING,R['wing'])
        for ids,g,bk in ((SEAMUP,-.02,0),(SEAMLOW,.012,.06)):
            se=px(R['seam']); 
            for v in ids: pull(v,z=np.interp(Y[at[v],0],se[:,0],se[:,1])+g,y=Q[v,1]-Q[474,1]+dep(zz('seam'))-.09+bk)   # a shallower notch than in the picture, or the shade in the game opens the mouth
        for ids,e in ((MOUTHUP,R['lipup']),(MOUTHLOW,R['liplow'])):   # behind the lips, or it shows at the corners of the mouth
            eg=px(e)
            for v in ids: x=min(Q[v,0],eg[-1,0]*.97); pull(v,x=x,z=np.interp(x,se[:,0],se[:,1])*.65+np.interp(x,eg[:,0],eg[:,1])*.35,y=Q[v,1]+.30,w=.8)
        ni=px(R['nostril']); hole=[v for v in H if abs(X[at[v],0]-.24)<.07 and abs(X[at[v],2]-(-1.42 if sex=='f' else -1.56))<.1 and X[at[v],1]>-.98]; cen=X[at[hole]].mean(0)
        for v in hole: pull(v,x=X[at[v],0]-cen[0]+ni[0],z=X[at[v],2]-cen[2]+ni[1]+.02,w=.35)
        # the middle line: heights between the marks, depths from the side picture
        kn=[(nas,'nasion'),(5134 if sex=='f' else 294,'tip'),(317,'sub'),(362,'liptop'),(474,'seam')]; hz=[Q[v,2] for v,_ in kn]; tz=[zz(k) for _,k in kn]
        for v in up: z=np.interp(-Q[v,2],[-h for h in hz],tz); pull(v,x=0,z=z,y=dep(z),w=1) if v!=474 else None
        lz=[Q[v,2] for v in lowmid]; end=min(lz); front=[v for v in lowmid if Q[v,1]<Q[lowmid[0],1]+.35]; a0,a1=Q[5337,2],min(Q[v,2] for v in front)
        for v in front: z=np.interp(-Q[v,2],[-a0,-a1],[zz('lipbot'),zz('menton')]); pull(v,x=0,z=z,y=dep(z) if z>zz('menton')+.1 else None)
        for v in (493,494,513,495,496,492): z=np.interp(-Q[v,2],[-Q[493,2],-Q[5337,2]],[zz('seam')-.03,zz('lipbot')]); pull(v,x=0,z=z,y=dep(z))
        for v in top: pull(v,x=0,y=dep(Q[v,2]))
        # the outline of the jaw: what of the mesh stands on the edge now is pulled to the edge of the picture
        N=np.zeros_like(Y)
        for v in fs:
            nn=np.cross(Y[v[1]]-Y[v[0]],Y[v[2]]-Y[v[0]]); N[v]+=nn
        N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9); rim=np.where((np.abs(N[:,1])<.33)&(Y[:,0]>.12)&(Y[:,1]<2.2)&(Y[:,2]<-1.35)&(Y[:,2]>-4.6)&((N[:,0]>.25)|(N[:,2]<-.5))&(Y[:,0]<2.6))[0]; jw=px(along(R['jaw'],np.linspace(0,1,60)))
        far=0
        for i in rim:
            d=np.linalg.norm(jw-Y[i,[0,2]],axis=1); k=d.argmin()
            if d[k]<.55 and int(H[i]) not in T: pull(H[i],x=jw[k,0],z=jw[k,1],w=.12); far=max(far,d[k])
        for v in list(T):   # both sides
            m=int(H[mir[at[v]]])
            if m!=v: t=T[v]; T[m]=[-t[0],*t[1:]]
        
        for ax in range(3):
            w=np.zeros(n); r=np.zeros(n)
            for v,t in T.items(): i=at[v]; w[i]=t[ax+3]; r[i]=t[ax+3]*(t[ax]-X[i,ax])
            D[:,ax]=solve(E,deg,w+hold,r,D[:,ax])
        Y=X+D; err=[np.linalg.norm([(Y[at[v],a]-t[a])*(t[a+3]>.5) for a in range(3)]) for v,t in T.items()]
    log('FIT end',sex,'mean',round(float(np.mean(err)),4),'worst',round(float(np.max(err)),3),int(list(T)[int(np.argmax(err))]),'jaw off',round(float(far),3))
    # what is no skin follows the skin nearest to it; the eyeballs only move and grow as a whole
    out=Q.copy(); out[H]=Y; rest=np.setdiff1d(np.where(Q[:,2]>-6)[0],H)
    for i in rest: d=((X-Q[i])**2).sum(1); k=np.argpartition(d,6)[:6]; w=1/(d[k]+1e-4); out[i]=Q[i]+(D[k]*w[:,None]).sum(0)/w.sum()
    for s,g in ((1,'helper-l-eye'),(-1,'helper-r-eye')):
        i=members(b,g); o=Q[i].mean(0); out[i]=Q[i]-o+np.array([s*1.,o[1],0])
    from cast import cast; return cast(P,out*u+c,b,sex,log)
# The turnaround of the shaved head (faces/m_turn.png, faces/f_turn.png), cells of 512 pixels: half the distance between the eyes, then in each cell the pixel where the point between the eyes lies (from the side: where the nose ends, from above: the tip of the nose)
TURN=dict(m=dict(half=52.,front=(258,199),left=(598-512,199),right=(1449-1024,199),half_=(212,192),back=(256,199),top=(258,455),above=61.),f=dict(half=53.5,front=(263,203),left=(608-512,203),right=(1441-1024,203),half_=(218,193),back=(257,203),top=(255,445),above=61.))
EAR=dict(m=(262,179,345,279),f=(273,191,357,289)); CELL=dict(front=(0,0),left=(512,0),right=(1024,0),half=(0,512),back=(512,512),top=(1024,512))
def turned(sex,v,sheet='_turn'):
    """What in the cell `v` of the turnaround is the person."""
    import bpy,os
    n=sex+sheet; I=bpy.data.images.get(n) or bpy.data.images.load(os.path.join(os.path.dirname(os.path.abspath(__file__)),'faces',n+'.png')); I.name=n; A=np.empty(len(I.pixels),np.float32); I.pixels.foreach_get(A); A=A.reshape(I.size[1],I.size[0],4)[::-1,:,:3]; x,y=CELL[v]; A=blur(A[y:y+512,x:x+512].astype(float),1); return np.abs(A-np.median(np.r_[A[:60,:20].reshape(-1,3),A[:60,-20:].reshape(-1,3)],0)).sum(-1)>.12
def across(c):
    """Whether the four corners `c` are folded from the second to the fourth: along the shorter way, and where both are alike the same on the left as on the right."""
    c=np.asarray(c,float); a=np.linalg.norm(c[0]-c[2]); b=np.linalg.norm(c[1]-c[3]); x=np.abs(c[:,0]); return x[1]+x[3]<x[0]+x[2] if abs(a-b)<.02*(a+b) else b<a
def sample(I,x,y):
    h,w=I.shape[:2]; x=np.clip(x,0,w-1.01); y=np.clip(y,0,h-1.01); i,j=x.astype(int),y.astype(int); f,g=(x-i)[...,None],(y-j)[...,None]; return (I[j,i]*(1-f)+I[j,i+1]*f)*(1-g)+(I[j+1,i]*(1-f)+I[j+1,i+1]*f)*g
def even(I,R,tone):
    """The picture without the shade at its edges, and where in it there is bare skin: no hair, no background."""
    lum=I.mean(-1); red=I[...,0]-I[...,2]; h,w=lum.shape; yy,xx=np.mgrid[0:h,0:w]; pu=R['eye'][0]-R['mid']; a=np.abs(xx-R['mid'])/pu; z=(R['eye'][1]-yy)/pu
    bare=((lum>tone.mean()*.72)&(red>.1)).astype(float); skin=S(.8,1.,blur(S(.985,1.,blur(bare[...,None],7)),9))   # well clear of any hair, with a soft edge
    part=blur((((a<1.8)&(z<.95)&(z>-.42))|((a<1.84)&(z<.9)&(z>.42))|((a<.72)&(z<=-.42)&(z>-1.75))|((a<.92)&(z<=-1.95)&(z>-2.9))).astype(float)[...,None],7)*(xx<760)[...,None]   # brows, eyes, nose and mouth are kept whatever they look like
    q=I[::4,::4]; m=skin[::4,::4]*(1-.999*part[::4,::4]); low=blur(q*m,11)/np.maximum(blur(m,11),1e-4); low=np.where(blur(m,11)>.02,low,tone); low=blur(low,4); i,j=yy/4.,xx/4.; low=sample(low,j,i); return np.clip(I*(1+(tone/np.maximum(low,.05)-1)*(.92)),0,1),np.maximum(skin,part)
def lay(A,W,N,P,b,sex,I):
    """Lays the picture `I` (rows from the top, 0 to 1) on the skin picture `A`. `W` and `N` are place and direction of each texel on the fitted body `P`."""
    R=REF[sex]; c,u=frame(P,b); pu=R['eye'][0]-R['mid']; q=(np.nan_to_num(W,nan=99.)-c)/u; x,y,z=np.moveaxis(q,-1,0); a=np.abs(x); ok=~np.isnan(W[...,0]); C=A[...,:3].copy()
    # the whole body takes the tone of the neck in the picture
    neck=np.median(I[700:750,int(R['mid'])-60:int(R['mid'])+60].reshape(-1,3),0); cheek=np.median(I[430:470,480:530].reshape(-1,3),0); tone=neck*.35+cheek*.65; on=ok&(z<-4.1)&(z>-6)&(a<1.4)&(y<3); mine=np.median(C[on],0); C*=tone/mine; log=('TONE',tone.round(3),mine.round(3)); print(*log)
    I,skin=even(I,R,tone); I=np.concatenate([I,skin],-1)
    l=lens(y); fx=R['mid']+a*l*pu; fy=R['eye'][1]-z*l*pu/SHEET[sex]['tall'];   # as the camera of the picture saw it
    front=sample(I,fx,fy)
    f=-N[...,1]; t=S(1.0,1.9,a); wf=(S(-.1,.2,f)*(1-t)+S(.05,.8,f)*t);wf=np.maximum(wf,S(1.0,.85,a)*S(-3.0,-2.85,z)*S(-1.6,-1.75,z)*S(-.75,-.35,f)*(y<.75))*front[...,3]*S(-3.95,-3.55,z); wf=np.maximum(wf,S(1.9,1.82,a)*S(.35,.5,z)*S(.98,.88,z)*(y<2.6)*front[...,3]); wf=wf*(1-S(1.35,1.8,a)*S(-.25,-.6,z)); front=front[...,:3]
    # between them, and beyond, the old skin in the tone of the new
    soft=blur((C*ok[...,None]).astype(float),12)/np.maximum(blur(ok[...,None].astype(float),12),1e-3); near=S(-6.5,-4.6,z)*ok; base=C+(tone-soft)*(near*.95)[...,None]
    bald=(S(.0,.4,z)*S(1.2,2.2,y)+S(.75,1.05,a)*S(-3.7,-3.3,z)*S(1.4,1.1,z)*S(2.4,1.9,y)+S(1.2,1.7,z)+S(3.4,4.2,y)*S(-2.8,-1.6,z)).clip(0,1)*.92*ok; base=base*(1-bald[...,None])+tone*bald[...,None]
    # what turns away inside the lips is red, inside the nose dark
    li=S(-1,2,fy-np.interp(fx,*np.array(R['lipup'],float).T))*S(1,-2,fy-np.interp(fx,*np.array(R['liplow'],float).T))*(a*pu<R['lipup'][-1][0]-R['mid']+2)*(y<1.2); red=np.median(I[int(R['liplow'][0][1])-25:int(R['liplow'][0][1])-10,int(R['mid'])-20:int(R['mid'])+20,:3].reshape(-1,3),0); base=base*(1-li[...,None])+red*.75*li[...,None]
    no=(np.abs(fx-R['nostril'][0])<17)&(np.abs(fy-R['nostril'][1])<16)&(y<.6); base=np.where(no[...,None],[.2,.1,.08],base)
    D=base*(1-wf)[...,None]+front*wf[...,None]
    # where the face turns to the side it takes the side picture: from the front alone the cheek was a smear under the eye, and the jaw had no edge
    import bpy; turned(sex,'left'); T=bpy.data.images[sex+'_turn']; B=np.empty(len(T.pixels),np.float32); T.pixels.foreach_get(B); X0,Y0=CELL['left']; B=B.reshape(T.size[1],T.size[0],4)[::-1][Y0:Y0+512,X0:X0+512,:3].astype(float); M=turned(sex,'left').astype(float)
    t=TURN[sex]; h=t['half']; V=(P-c)/u; body=members(b,'body'); mid=V[body][(abs(V[body,0])<.01)&(V[body,2]<0)&(V[body,2]>-2.4)]; tip=mid[:,1].min(); l=SHEET[sex]['half']*(FARU-2.35)/np.maximum(FARU-a,1); sx=t['left'][0]+(y-tip)*l; sy=SHEET[sex]['eye']-z*l
    yy,xx=np.mgrid[0:512,0:512]; dep=(xx-t['left'][0])/h; hi=(t['left'][1]-yy)/h; M=S(.9,1.,blur(M[...,None],4)[...,0]); plain=M*(1-S(2.75,2.5,dep)*S(-.75,-.5,hi)*S(1.4,1.2,hi))*(1-S(1.35,1.1,dep))[...]; low=blur(B*plain[...,None],22)/np.maximum(blur(plain[...,None],22),1e-3); B=np.clip(B*(1+(tone/np.maximum(low,.05)-1)*.8),0,1); B=tone+(B-tone)*plain[...,None]   # brow and eye come from the front: twice they would be there double
    ws=S(.5,.85,np.abs(N[...,0]))*S(1.0,1.45,a)*S(-3.6,-3.2,z)*S(1.6,1.1,z)*S(3.3,2.7,y-tip)*sample(M[...,None],sx,sy)[...,0]*ok*(1-S(1.75,1.55,a)*S(-.4,-.25,z)*S(.35,.2,z))*(1-S(1.98,1.86,a)*S(.3,.45,z)*S(1.05,.92,z)); D=D*(1-ws[...,None])+sample(B,sx,sy)*ws[...,None]
    # away from brows, eyes, nose and mouth the skin has one tone: what is left of the shade in the picture ended in a line down the cheek
    keep=np.max([S(2.05,1.75,a)*S(-.75,-.45,z)*S(1.35,1.05,z),S(1.94,1.84,a)*S(.3,.45,z)*S(1.05,.92,z),S(1.05,.75,a)*S(-2.0,-1.8,z)*S(-.3,-.6,z),S(1.25,.95,a)*S(-3.1,-2.8,z)*S(-1.6,-1.9,z)],0)*(y<2.6); ear=(a>1.9)&(z<.5)&(z>-1.9)&(y>1.8)&(y<3.8); free=((1-keep)*ok*~ear*S(-6.5,-4.6,z))[...,None]; low=blur(D*free,14)/np.maximum(blur(free,14),1e-3); D=D+(tone-low)*free*(.85-.5*ws[...,None])
    low=blur(D*free,5)/np.maximum(blur(free,5),1e-3); D=D+(tone-low)*free*(.85*(1-ws*S(-1.7,-2.3,z)))[...,None]   # and no seam where one picture ends and the next begins
    # the skin between brows, eyes, nose and mouth has the tone of the rest, or a face seems to lie on the face
    dl=D.mean(-1)/tone.mean(); dr=(D[...,0]-D[...,1])/(tone[0]-tone[1]); own=ok*S(.62,.74,dl)*S(1.35,1.2,dl)*S(1.75,1.45,dr)*(y<2.6)*S(-3.9,-3.6,z)*S(1.6,1.3,z); w=blur(own[...,None],9); low=blur(D*own[...,None],9)/np.maximum(w,1e-3); D=D*(1+(tone/np.maximum(low,.05)-1)*S(.02,.15,w)*(.95*own)[...,None])
    pinna=S(2.45,2.65,a)*(z>-2.2)*(z<.6)*(y>1.2); D=D+(tone*(D.mean(-1)/tone.mean()).clip(.45,1.12)[...,None]-D)*(.55*pinna)[...,None]   # no red blots in the ear
    # inside the opening of the eye there is lid, not the eye of the picture
    U=np.array(R['up'],float); Lo=np.array(R['low'],float); inside=S(-.4,.8,fy-np.interp(fx,U[:,0],U[:,1]))*S(.4,-.8,fy-np.interp(fx,Lo[:,0],Lo[:,1]))*(fx>U[0,0]+1)*(fx<U[-1,0]-.5)*(y<.3); D=D*(1-inside[...,None])+tone*np.array([.80,.66,.62])*inside[...,None]
    # what the light of the game takes away: the line of the lashes, the red of the lips, and at the corners of the mouth no smudge
    up=np.interp(fx,U[:,0],U[:,1]); end=U[-1]; k=S(U[0,0]-1,U[0,0]+14,fx)*S(end[0]+(9 if sex=='f' else 4),end[0]-1,fx); wing=np.where(fx>end[0],-(fx-end[0])*.35,0); th=(1.7 if sex=='f' else 1.3)*(.6+.6*S(U[0,0],end[0],fx)); lash=np.exp(-((fy-up-wing+.9)/th)**2)*k*(y<.3)*S(.9,.7,np.abs(z)); D=D*(1-lash[...,None]*.82)+np.array([.10,.07,.06])*lash[...,None]*.82
    lu=np.array(R['lipup'],float); ll=np.array(R['liplow'],float); se=np.array(R['seam'],float); co=lu[-1]; mouth=S(-1.5,1.5,fy-np.interp(fx,lu[:,0],lu[:,1]))*S(1.5,-1.5,fy-np.interp(fx,ll[:,0],ll[:,1]))*S(co[0]+1,co[0]-3,fx)*(y<.6)
    upper=mouth*S(1.5,-2.5,fy-np.interp(fx,se[:,0],se[:,1])); rosy=np.array([.97,.92,.98] if sex=='f' else [.97,.93,.95]); D=D*(1+(rosy-1)*mouth[...,None])*(1+.08*upper[...,None])
    smudge=.6*np.exp(-(((fx-co[0]-4)/9)**2+((fy-co[1])/8)**2))*(1-mouth)*(y<.6); D=D*(1-smudge[...,None])+tone*.93*smudge[...,None]
    # the light of the game is warmer than that of the picture: measured on forehead, cheek and chin (.scratch/marks.py)
    cool=np.array([1.03,1.06,1.07] if sex=='m' else [1.02,1.06,1.06]); A[...,:3]=np.clip(np.where(ok[...,None],D,C)*cool,0,1); return A
