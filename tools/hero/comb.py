"""Puts the hair that wig.py cut on the body of the game: python tools/hero/comb.py [names]
Reads .scratch/wigs/<name>.npz|png and assets/models/hero.glb, writes assets/models/hair/<name>.bin and .webp.
A .bin is a length, a JSON head and packed numbers: places, uv, weight of the chest, corners and how each shape of the skin moves the hair on it."""
import sys,os,json,struct,glob,numpy as np,cv2
from PIL import Image
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter,map_coordinates
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from wig import S,normals,WIDE
GLB='assets/models/hero.glb'; WORN=dict(m=('asian',),f=('asian','female','asian_f')); CLEAR=.012; HANG={'f_daenggi','m_chonggak'}; BEHIND={'f_long','f_wave','m_long','f_hush'}
def read(*names):
    r=open(GLB,'rb').read(); n=struct.unpack('<I',r[12:16])[0]; j=json.loads(r[20:20+n]); B=r[28+n:]; CT={5126:'f4',5123:'u2',5125:'u4',5121:'u1'}; NC=dict(SCALAR=1,VEC2=2,VEC3=3,VEC4=4,MAT4=16)
    def acc(i): a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; return np.frombuffer(B,CT[a['componentType']],a['count']*NC[a['type']],v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(a['count'],-1)
    pk=B[j['bufferViews'][j['scenes'][0]['extras']['shapes']].get('byteOffset',0):]; out=[]
    for name in names:
        p=[m for m in j['meshes'] if m['name']==name][0]['primitives'][0]; P=acc(p['attributes']['POSITION']).astype(float); D={}
        for k,st,at,c,b in p['extras']['shapes']: X=np.zeros_like(P); X[np.frombuffer(pk,'u2',c,at)]=np.frombuffer(pk,'i2' if b==2 else 'i1',c*3,at+c*2).reshape(-1,3)*st; D[k]=X
        out.append((P,acc(p['indices']).reshape(-1,3).astype(int),D))
    return out
def place(sex,X):
    """How the head the hair was cut on lies on the body `X` of the game: size, turn, way. The head must fit to a millimetre."""
    Z=np.load(os.path.join(os.path.dirname(os.path.abspath(__file__)),f'faces/{sex}_skin.npz')); Q=Z['P'].astype(float); Y=np.stack([Q[:,0],Q[:,2],-Q[:,1]],1); h=Q[:,2]>-2.5; t=cKDTree(X); c=Z['u']/1.06; R=np.eye(3); off=np.array([0,X[:,1].max()-c*Y[:,1].max(),X[X[:,1]>X[:,1].max()-.25][:,2].max()-c*Y[h,2].max()])
    for it in range(150):
        d,i=t.query(c*Y[h]@R.T+off); k=d<=np.percentile(d,80); a,b=Y[h][k],X[i[k]]; ma,mb=a.mean(0),b.mean(0); U,s,Vt=np.linalg.svd((a-ma).T@(b-mb)); R=Vt.T@np.diag([1,1,np.linalg.det(Vt.T@U.T)])@U.T; c=s.sum()/((a-ma)**2).sum() if it>40 else c; off=mb-c*R@ma
    d,_=t.query(c*Y[h]@R.T+off); assert np.percentile(d,95)<.0015,('the hair was cut on another head',np.percentile(d,95)); return c,R,off
def crop(Q,uv,T):
    """The six cells cut to the hair and laid side by side in rows; uv follow."""
    H,W=Q.shape[:2]; parts=[]; out_uv=uv.copy(); cid=(uv[:,:,1].mean(1)//512).astype(int)*3+(uv[:,:,0].mean(1)//512).astype(int); cid[cid==7]=6   # the fringe is two cells wide
    for k in range(9):
        m=cid==k
        if not m.any(): continue
        x0,y0=np.maximum(np.floor(uv[m].reshape(-1,2).min(0)).astype(int)-4,[k%3*512,k//3*512]); x1,y1=np.minimum(np.ceil(uv[m].reshape(-1,2).max(0)).astype(int)+5,[1024 if k==6 else k%3*512+512,k//3*512+512]); parts.append((k,m,x0,y0,x1,y1))
    parts.sort(key=lambda p:p[3]-p[5]); w=max(sum(p[4]-p[2] for p in parts[i::2]) for i in(0,1)); rows=[[],[]]; wide=[0,0]
    for p in parts: r=int(wide[1]<wide[0]); rows[r].append(p); wide[r]+=p[4]-p[2]
    w=-(-max(wide)//4)*4; hs=[max((p[5]-p[3] for p in r),default=0) for r in rows]; h=-(-(sum(hs)+12)//4)*4; img=np.zeros((h,w,4),np.uint8)   # twelve rows below for silver
    for r,y in zip(rows,(0,hs[0])):
        x=0
        for k,m,x0,y0,x1,y1 in r: img[y:y+y1-y0,x:x+x1-x0]=Q[y0:y1,x0:x1]; out_uv[m]=uv[m]-[x0,y0]+[x,y]; x+=x1-x0
    return img,out_uv
def rod(a,b,r,n=8):
    """A pin from `a` to `b` with a bead at one end."""
    d=(b-a)/np.linalg.norm(b-a); s=np.cross(d,[0,1,0]); s/=np.linalg.norm(s); u=np.cross(s,d); V=[];T=[]
    prof=[(0,.2),(.02,.6),(.5,.8),(.88,1),(.9,2.2),(.95,3),(.99,2.2),(1,.1)]
    for t,k in prof: V+=[a+(b-a)*t+r*k*(np.cos(q)*s+np.sin(q)*u) for q in np.arange(n)*2*np.pi/n]
    for i in range(len(prof)-1): 
        for j in range(n): p,q=i*n+j,i*n+(j+1)%n; T+=[(p,q,q+n),(p,q+n,p+n)]
    return np.array(V),np.array(T)
THICK=dict(f_wave=.055,f_hush=.045,f_long=.034,m_long=.045,f_ponytail=.034,f_daenggi=.026,m_chonggak=.024)   # and how deep it may lie on the back
LENGTH=dict(f_long=1.3,f_wave=1.25,m_long=1.15)   # how much longer than drawn it is below the nape: the sheets end at the shoulder blades
def whole(T,uv,n,least=None):
    """The one piece that is the hair, without scraps."""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    lb=connected_components(coo_matrix((np.ones(len(T)*2),(np.r_[T[:,0],T[:,1]],np.r_[T[:,1],T[:,2]])),shape=(n,n)),directed=False)[1]; c=np.bincount(lb[T[:,0]]); k=c[lb[T[:,0]]]>=(least or c.max()); return T[k],uv[k]
def lay(V,A,neck,longer,thick,loose,T_):
    """Hair down the back touches it: its inner side is laid on the shirt at every spot, and hangs straight down from where the back stands out furthest."""
    V=V.copy(); k=V[:,1]<neck; V[k,1]=neck+(V[k,1]-neck)*longer; H=.01; xs=np.arange(-.22,.221,H); ys=np.arange(neck+.06,V[:,1].min()-.03,-H); B=A[A[:,2]<.02]; tb=cKDTree(B[:,:2]); back=np.full((len(ys),len(xs)),np.nan); inn=back.copy(); out=back.copy(); hv=V[V[:,1]<neck+.08]; th=cKDTree(hv[:,:2])
    for a,y in enumerate(ys):
        for b,x in enumerate(xs):
            e=tb.query_ball_point((x,y),.016); back[a,b]=B[e,2].min() if e else np.nan; e=th.query_ball_point((x,y),.018); inn[a,b],out[a,b]=np.percentile(hv[e,2],(92,3)) if len(e)>3 else (np.nan,np.nan)
    def full(G,sig): w=~np.isnan(G); return gaussian_filter(np.where(w,G,0),sig)/np.maximum(gaussian_filter(w.astype(float),sig),1e-9)   # holes take what lies round them
    hole=np.isnan(back); back=np.where(hole,full(back,3.),back); on=ys<neck+.02; back[on]=np.minimum.accumulate(back[on],0); back=full(back,1.2); inn,out=[full(np.where(np.isnan(G),full(G,2.5),G),1.2) for G in (inn,out)]
    low=V[:,1]<neck+.07; c=np.stack([(ys[0]-V[low,1])/H,(V[low,0]-xs[0])/H]); b,i,o=[map_coordinates(G,c,order=1,mode='nearest') for G in (back,inn,out)]; T=np.minimum(i-o,thick)*(.2+.8*S(V[:,1].min()+.02,neck-.03 if loose else V[:,1].min()+.09,V[low,1])); f=np.clip((i-V[low,2])/np.maximum(i-o,1e-4),0,1); 
    import cv2; G=.003; y0=V[:,1].min()-.03; px=lambda p:np.stack([(p[:,0]+.25)/G,(p[:,1]-y0)/G],1); mask=np.zeros((int((neck+.12-y0)/G),int(.5/G)),np.uint8); q=px(V)[T_[V[T_][:,:,1].min(1)<neck+.12]]; [cv2.fillConvexPoly(mask,np.round(t).astype(np.int32),1) for t in q]   # its edges thin out until they lie on the cloth
    edge=map_coordinates(cv2.distanceTransform(cv2.morphologyEx(mask,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8)),cv2.DIST_L2,5)*G,px(V[low]).T[::-1],order=1,mode='nearest'); e=np.clip(edge/(.022 if loose else .014),0,1); z=b-.004-T*np.sqrt(1-(1-e)**2)*(.35+.65*f)
    V[low,2]+=(z-V[low,2])*S(neck+.06,neck-.03,V[low,1]); return V
def tail(V,T,uv,X,F,A,neck,c,off):
    """A ponytail: what was carved of it was sucked into the nape and carried the band in its middle. The cap stays; from the band down a bundle of locks rises, turns over and falls straight until it lies on the back. Gives the run along the tail too (0 on the cap)."""
    hn=normals(X,F); _,same=np.unique(X.round(5),axis=0,return_inverse=True); same=same.reshape(-1); sm=np.zeros((same.max()+1,3)); np.add.at(sm,same,hn); hn=sm[same]; hn/=np.linalg.norm(hn,axis=1,keepdims=True)+1e-9; hd=(X[:,1]>off[1]-3.2*c)&(np.abs(X[:,0])<2.7*c); H,HN=X[hd],hn[hd]; mid=(H[:,1].max()-.10,(H[:,2].min()+H[:,2].max())/2); t=cKDTree(H); k=np.abs(H[:,0])<.012; way=np.array([.80,-.60]); i=np.nonzero(k)[0][((H[k][:,1:]-mid)@way).argmax()]; P0=np.array([0,H[i,1],H[i,2]])
    m=V[T].mean(1); d=t.query(m)[0]; keep=(d<.009)|(m[:,2]>P0[2]-.006)|(np.abs(m[:,0])>.044)&(d<.021); T,uv=whole(T[keep],uv[keep],len(V)); m=V[T].mean(1)
    # hair drawn to the band lies ever flatter
    d,i=t.query(V); g=np.linalg.norm(V-P0,axis=1); k=V[:,1]>P0[1]-.07; lim=np.where(k,.0045+.30*np.maximum(g-.010,0),9); V=H[i]+(V-H[i])*np.minimum(1,lim/np.maximum(d,1e-6))[:,None]
    # the scalp behind the tail was never carved: close it with the skin itself, lifted a little
    fm=X[F].mean(1); nape=np.percentile(m[(np.abs(m[:,0])>.03)&(np.abs(m[:,0])<.06)&(m[:,2]<mid[1]-.03)][:,1],2); side=lambda p:np.interp(p[...,1],[nape,nape+.03,nape+.06],[.040,.047,.060]); line=lambda p:nape+.010+.45*np.maximum(np.abs(p[...,0])-.018,0); q=(fm[:,2]<mid[1]-.035)&(X[F][:,:,1]>line(X[F])).any(1)&(np.abs(X[F][:,:,0])<side(X[F])).any(1); u,C=np.unique(F[q],return_inverse=True); C=C.reshape(-1,3); L=X[u]+hn[u]*.0042; L[:,1]=np.maximum(L[:,1],line(L)); L[:,0]=np.clip(L[:,0],-side(L),side(L)); bk=V[:,2]<mid[1]-.02; kb=(m[:,1]>line(m))|(m[:,2]>mid[1]-.02); kb&=~((m[:,2]<mid[1]-.02)&(m[:,1]<nape+.045)); T,uv=whole(T[kb],uv[kb],len(V),60); V[bk,1]=np.maximum(V[bk,1],line(V[bk]))
    Vs,Ts,UV,run=[V,L],[T,C+len(V)],[uv],[np.zeros(len(V)+len(L))]; p=L[C]; UV.append(np.stack([512+300+36*np.clip(np.abs(p[...,0])/.07,0,1),512+120+90*np.clip((X[:,1].max()-p[...,1])/.2,0,1)],-1)); n=len(V)+len(L)
    # the line it follows: out of the band, over, down, along the back
    B=A[(A[:,2]<.02)&(np.abs(A[:,0])<.05)]; ys=np.arange(P0[1]+.02,neck-.17,-.01); deep=np.array([B[np.abs(B[:,1]-y)<.012][:,2].min() if (np.abs(B[:,1]-y)<.012).any() else np.nan for y in ys]); deep[ys>neck+.03]=np.nan; out=np.concatenate([H[np.abs(H[:,0])<.03][:,2],[0]]).min()
    end=neck-.115; drop=lambda y:np.interp(y,ys[::-1],np.where(np.isnan(deep),9,deep)[::-1]); fall=out-.016; rest=np.nanmin(deep[ys>end+.03])-.011; fall=max(fall,rest); rest=min(rest,fall); g=np.array([.86,-.5]); g/=np.linalg.norm(g)
    K=[P0[1:]-g*.004,P0[1:]+g*.016,[P0[1]+.008,P0[2]*.5+fall*.5-.004],[P0[1]-.022,fall-.007],[P0[1]-.06,fall-.005],[P0[1]-.11,fall],[neck+.03,fall*.6+rest*.4],[neck-.04,rest],[end,min(rest+.006,drop(end)-.008)]]; K=np.array(K); from scipy.interpolate import PchipInterpolator as Pi
    w=np.r_[0,np.cumsum(np.linalg.norm(np.diff(K,axis=0),axis=1))]; w/=w[-1]; fine=np.linspace(0,1,60); path=gaussian_filter(np.stack([Pi(w,K[:,a])(fine) for a in (0,1)],1),[2.2,0],mode='nearest'); size=np.linalg.norm(np.diff(path,axis=0),axis=1).sum()
    wide=Pi([0,.05,.14,.35,.65,.88,1],[.0095,.014,.024,.032,.034,.024,.005]); thick=Pi([0,.05,.14,.35,.65,.88,1],[.0095,.014,.022,.026,.022,.014,.004]); rng=np.random.default_rng(4); M,R_=14,34
    for j,(ax,az,rr,lon) in enumerate([(0,0,.80,.97),(-.50,.05,.52,.94),(.50,.0,.52,.98),(-.26,-.42,.56,1.),(.28,-.42,.56,.93),(-.25,.42,.56,.95),(.25,.42,.56,.90)]):
        a=np.linspace(0,1,R_)**.9*lon; c0=np.stack([np.interp(a,fine,path[:,0]),np.interp(a,fine,path[:,1])],1); tg=np.gradient(c0,axis=0); tg/=np.linalg.norm(tg,axis=1,keepdims=True); nz=np.stack([tg[:,1],-tg[:,0]],1); nz*=np.sign((nz@np.array([.3,1.])).mean())   # across the tail, in its own plane
        W_,D_=wide(a),thick(a); sh=rr*np.where(a/lon>.8,np.sqrt(np.clip(1-((a/lon-.8)/.2)**2*.97,0,1)),1); sx=.10*np.sin(a*5+j*1.9)*S(.1,.4,a); th=np.arange(M+1)*2*np.pi/M; cx=(ax+sx)[:,None]*W_[:,None]+np.cos(th)*(W_*sh)[:,None]; cz=az*D_[:,None]+np.sin(th)*(D_*sh)[:,None]
        ring=np.stack([cx,c0[:,:1]+cz*nz[:,:1],c0[:,1:]+cz*nz[:,1:]],-1); back=drop(ring[...,1])-.004; ring[...,2]=np.where(ring[...,1]<neck+.03,np.minimum(ring[...,2],back),ring[...,2]); I=np.arange(R_*(M+1)).reshape(R_,M+1); f=[]; Vs.append(ring.reshape(-1,3)); run.append(np.repeat(a*size,M+1))
        at=np.stack([np.broadcast_to(512+257+10*ax+20*np.cos(th),cx.shape),np.broadcast_to((512+178+280*a)[:,None],cx.shape)],-1).reshape(-1,2)
        for y in range(R_-1):
            for x in range(M): p0,p1,p2,p3=I[y,x],I[y,x+1],I[y+1,x+1],I[y+1,x]; f+=[(p0,p1,p2),(p0,p2,p3)]
        f=np.array(f); z=ring.reshape(-1,3); nr=np.cross(z[f[:,1]]-z[f[:,0]],z[f[:,2]]-z[f[:,0]]); ctr=np.repeat(z.reshape(R_,M+1,3)[:,:M].mean(1)[:-1],M*2,0); f=f if ((nr*(z[f].mean(1)-ctr)).sum(1)>0).mean()>.5 else f[:,::-1]; Ts.append(f+n); UV.append(at[f]); n+=len(z)
    # the band
    b=np.linspace(0,2*np.pi,17); e=np.linspace(0,2*np.pi,9); o=path[2]; tg=path[4]-path[1]; tg/=np.linalg.norm(tg); u2=np.array([tg[1],-tg[0]]); z=np.array([[(.0128+.0042*np.cos(q))*np.cos(p),*(o+u2*(.0128+.0042*np.cos(q))*np.sin(p)+tg*.0052*np.sin(q))] for p in b for q in e]); f=np.array([t_ for i in range(16) for j in range(8) for t_ in ((i*9+j,i*9+9+j,i*9+10+j),(i*9+j,i*9+10+j,i*9+j+1))]); nr=np.cross(z[f[:,1]]-z[f[:,0]],z[f[:,2]]-z[f[:,0]]); ctr=np.array([[.0128*np.cos(p),*(o+u2*.0128*np.sin(p))] for p in (b[:-1]+b[1:])/2]); f=f if ((nr*(z[f].mean(1)-np.repeat(ctr,16,0))).sum(1)>0).mean()>.5 else f[:,::-1]
    Vs.append(z); Ts.append(f+n); UV.append(np.broadcast_to(np.array([768.,618.]),(len(f),3,2))); run.append(np.zeros(len(z)))
    return np.concatenate(Vs),np.concatenate(Ts),np.concatenate(UV),np.concatenate(run)
def net(ring,about=None):
    """Triangles over a grid of places, each turned away from `about` (or from the middle of its own row): the faces as (row, column) pairs and as corners."""
    R_,M_=ring.shape[:2]; i,j=[q.ravel() for q in np.meshgrid(np.arange(R_-1),np.arange(M_-1),indexing='ij')]; q=[(i,j),(i,j+1),(i+1,j+1),(i+1,j)]; at=np.concatenate([np.stack([np.stack(q[k],1) for k in o],1) for o in ((0,1,2),(0,2,3))]); f=at[...,0]*M_+at[...,1]; g=ring.reshape(-1,3)
    nr=np.cross(g[f[:,1]]-g[f[:,0]],g[f[:,2]]-g[f[:,0]]); ctr=ring[:,:-1].mean(1)[at[:,0,0]] if about is None else about; flip=((nr*(g[f].mean(1)-ctr)).sum(1)>0).mean()<.5; return (at[:,::-1],f[:,::-1]) if flip else (at,f)
# Hair drawn by hand lies in the ninth cell: where the lock of a plait, its loose end and its band, and the side of a bob are.
ONE=dict(f_daenggi=(.37,.76,1.,.080),m_chonggak=(.30,.78,.80,.066))   # one plait down the back: how long, where it is tied, how thick, how long a turn
PLAIT,TUFT,BAND,SIDE=(1172,1030,64,192),(1244,1030,48,192),(1172,1232,16,12),(1032,1030,400,440)
def plaits(name,V,T,uv,X,F,A,N,neck,c,R,off):
    """Two plaits, or one down the back (`ONE`): what was carved of them was a smooth pipe with a rag behind it. The cap ends at the nape; from behind each ear three locks wind round each other, over the shoulder and down the chest, to a band and a loose end."""
    to=lambda K:c*np.stack([K[:,0],K[:,2],-K[:,1]],1)@R.T+off; back=lambda P:((P-off)@R/c)*[1,1,-1]   # x, up, back in the units of the carving
    m=back(V[T].mean(1)); line=lambda p:np.where(p[...,2]>3.8,-1.95+.30*np.abs(p[...,0]),np.interp(p[...,2],[.6,1.2,2.,2.8,3.4,3.8],[-9,-.25,.08,.28,.12,-1.2])) if name not in ONE else np.where(p[...,2]>1.,-2.7+.85*np.abs(p[...,0]),-9.); keep=(back(V[T])[...,1]>line(back(V[T]))).any(1); T,uv=whole(T[keep],uv[keep],len(V)); V=V.copy(); p=back(V); k=p[:,1]<line(p); p[k,1]=line(p[k]); V[k]=c*(p[k]*[1,1,-1])@R.T+off
    H=X[(X[:,1]>off[1]-3.6*c)&(np.abs(X[:,0])<2.7*c)]; d,i=cKDTree(H).query(V); p=back(V); lim=np.where(p[:,2]>3.,np.interp(p[:,1],[-2.1,-1.2,-.3,.6],[.003,.012,.026,.06]),9); V=H[i]+(V-H[i])*np.minimum(1,lim/np.maximum(d,1e-6))[:,None]; p=back(V); k=k|(p[:,1]<line(p)); p[k,1]=line(p[k]); V[k]=c*(p[k]*[1,1,-1])@R.T+off   # one clean line over the ears and the nape
    Vs,Ts,UV,run,n=[V],[T],[uv],[np.zeros(len(V))],len(V); t=cKDTree(A); J=90; fine=np.linspace(0,1,J); cell=lambda b,u,v:np.stack([b[0]+1+(b[2]-2)*u,b[1]+1+(b[3]-2)*v],-1)
    long_,tied,fat,turn=ONE.get(name,(0,.86,1.,.060))
    for sd in (-1,1) if name not in ONE else (0,):
        K=to(np.array([[1.6,3.9,-.2],[1.95,4.0,-1.2],[2.35,3.95,-2.4],[2.5,3.4,-3.5],[2.55,2.5,-4.9],[2.5,1.5,-6.3],[2.45,.7,-7.8],[2.4,.3,-9.4],[2.35,.1,-11.]])*[sd,1,1])
        if name in ONE: B=np.r_[A,V]; B=B[np.abs(B[:,0])<.02]; y=np.arange(0,min(1.6*long_,off[1]-1.35*c-1.03),.01); z=np.array([B[np.abs(B[:,1]-(off[1]-1.35*c-q))<.012,2].min() for q in y]); z=gaussian_filter(z,1.5,mode='nearest')+.016*S(.05,.0,y); K=np.stack([0*y,off[1]-1.35*c-y,z],1); w=np.r_[0,np.cumsum(np.linalg.norm(np.diff(K,axis=0),axis=1))]; K=K[w<long_]
        w=np.r_[0,np.cumsum(np.linalg.norm(np.diff(K,axis=0),axis=1))]; path=np.stack([np.interp(fine,w/w[-1],K[:,a]) for a in range(3)],1); path=gaussian_filter(path,(3,0),mode='nearest')
        for it in range(40):   # it lies on the neck, the collar and the shirt
            d,i=t.query(path,k=8); g=1/(d+.002)**2; g/=g.sum(1,keepdims=True); nr=(N[i]*g[...,None]).sum(1); nr/=np.linalg.norm(nr,axis=1,keepdims=True); o=((path-(A[i]*g[...,None]).sum(1))*nr).sum(1); push=np.clip(np.interp(fine,[0,.05,.14],[-.004,.004,.0165 if name not in ONE else .0125*fat])-o,0,.01)*(d[:,0]<.05); path=path+gaussian_filter(nr*push[:,None],(2,0),mode='nearest'); path[6:]=gaussian_filter(path,(1.2,0),mode='nearest')[6:]
        s_=np.r_[0,np.cumsum(np.linalg.norm(np.diff(path,axis=0),axis=1))]; size=s_[-1]; path=np.stack([np.interp(fine*size,s_,path[:,a]) for a in range(3)],1); tg=np.gradient(path,axis=0); tg/=np.linalg.norm(tg,axis=1,keepdims=True); nr=(N[t.query(path,k=12)[1]]).mean(1); nr=gaussian_filter(nr,(7,0),mode='nearest'); nr-=tg*(nr*tg).sum(1,keepdims=True); nr/=np.linalg.norm(nr,axis=1,keepdims=True); ac=np.cross(nr,tg)
        def add(ring,box,u,v,s):
            nonlocal n
            at,f=net(ring); Vs.append(ring.reshape(-1,3)); Ts.append(f+n); UV.append(cell(box,u[at[...,1]],v(at))); run.append(np.repeat(s,ring.shape[1])); n+=ring.shape[0]*ring.shape[1]
        M=8; th=np.arange(M+1)*2*np.pi/M; u=np.arange(M+1)/M; turns=round(size*tied/turn); rows=turns*12+1; e=np.linspace(0,tied,rows); on=lambda Y,q:np.stack([np.interp(q,fine,Y[:,a]) for a in range(3)],1); P,nn,aa=on(path,e),on(nr,e),on(ac,e); big=np.interp(e,[0,.12,.45,tied-.03,tied],[.75,1.40,1.36,1.0,.68])*fat
        for j in range(3):
            ph=2*np.pi*(np.arange(rows)/12+j/3); q=P+aa*(.0072*big*np.sin(ph))[:,None]+nn*(.0042*big*np.sin(2*ph))[:,None]; tt=np.gradient(q,axis=0); tt/=np.linalg.norm(tt,axis=1,keepdims=True); l=np.cross(nn,tt); l/=np.linalg.norm(l,axis=1,keepdims=True); o=np.cross(tt,l); ring=q[:,None]+l[:,None]*(np.cos(th)[None]*.0072*big[:,None])[...,None]+o[:,None]*(np.sin(th)[None]*.0050*big[:,None])[...,None]
            first=(4*j)%12; add(ring,PLAIT,u,lambda at:((first+at[...,0].min(1,keepdims=True))%12+at[...,0]-at[...,0].min(1,keepdims=True))/12,e*size)
        e=np.linspace(tied-.012,1,9); P,nn,aa=on(path,e),on(nr,e),on(ac,e); big=np.interp(e,[tied-.012,tied+.015,tied+.05,.96,1],[.0055,.0078,.0108,.0078,.0015] if name not in ONE else [.0055,.0078,.0105,.0150,.0135])*fat; add(P[:,None]+aa[:,None]*(np.cos(th)*big[:,None])[...,None]+nn[:,None]*(np.sin(th)*big[:,None]*.75)[...,None],TUFT,u,lambda at:at[...,0]/8,e*size)
        e=tied+np.array([-.010,-.009,-.003,.003,.009,.010]); P,nn,aa=on(path,e),on(nr,e),on(ac,e); big=np.array([.0035,.0084,.0094,.0094,.0084,.0035])*fat; add(P[:,None]+aa[:,None]*(np.cos(th)*big[:,None])[...,None]+nn[:,None]*(np.sin(th)*big[:,None]*.85)[...,None],BAND,u,lambda at:at[...,0]/5,e*size)
    return np.concatenate(Vs),np.concatenate(Ts),np.concatenate(UV),np.concatenate(run)
def sides(V,T,uv,X,zc,c,off):
    """The sides of a bob: carved, they ended beside the face in rags. They are taken back behind a smooth line from the brow to the jaw, and a sheet of drawn hair lies over the cut, its front edge on the cheek."""
    H=X[(X[:,1]>off[1]-4.6*c)&(np.abs(X[:,0])<2.45*c)]; way=lambda p:np.degrees(np.arctan2(np.abs(p[...,0]),p[...,2]-zc)); up=lambda p:(p[...,1]-off[1])/c; line=lambda e:np.interp(e,[-3.8,-3.1,-2.4,-1.7,-1.,-.3,.4,1.,2.4],[74,77,75,69,60,50,43,39,37]); m=V[T].mean(1); k=(way(m)>line(up(m))+13)|(up(m)>.75); T,uv=whole(T[k],uv[k],len(V))
    N_,M_=30,16; e=np.linspace(2.4,-3.72,N_); b=np.linspace(0,1,M_); wy=line(e)[:,None]+(108-line(e))[:,None]*b; P=V[np.unique(T)]; rad=lambda Q:np.hypot(Q[:,0],Q[:,2]-zc)
    def far(Q,at,w0,w1):   # how far out it reaches, at each height and way round
        t=cKDTree(np.c_[way(Q)/9,up(Q)/.22]); nb=t.query_ball_point(np.c_[wy.ravel()/9,np.repeat(e,M_)/.22],1.); r=rad(Q); g=np.array([np.percentile(r[q],at) if len(q)>2 else np.nan for q in nb]).reshape(N_,M_); g[(wy<w0[:,None])|(wy>w1)]=np.nan
        for row in g:
            ok=~np.isnan(row)
            if ok.any(): row[~ok]=np.interp(b[~ok],b[ok],row[ok])
        ok=~np.isnan(g).any(1); return np.stack([np.interp(-e,-e[ok],g[ok,j]) for j in range(M_)],1)
    hair=far(P,94,line(e)+17,120); face=far(H[up(H)>-2.6],80,line(e)-9,82); r=S(0,.42,b)**.8; r=(face+.004)*(1-r)+(hair+.0025*S(1.,.7,b))*r; r=r-.0035*S(.3,1.3,e)[:,None]-.012*(S(-2.9,-3.72,e)**1.5)[:,None]; r=np.where(e[:,None]>.6,hair+.001-.007*S(1.3,2.4,e)[:,None],r); r=gaussian_filter(r,(2.2,.8),mode='nearest')
    V=V.copy(); p=V[:]; q=np.interp(up(p),e[::-1],np.arange(N_)[::-1]); lw=line(up(p)); g=(way(p)-lw)/(108-lw)*(M_-1); most=map_coordinates(r,[q,g],order=1,mode='nearest')-.003; now=rad(p); k=(g>-1)&(g<M_-1)&(up(p)<2.3)&(up(p)>-3.9)&(now>most); z=1-S(M_-4,M_-1,g[k])*.9; z=z*S(2.3,1.7,up(p[k])); f_=1+(most[k]/now[k]-1)*z; V[k,0]*=f_; V[k,2]=zc+(V[k,2]-zc)*f_   # what was carved stays under the sheet
    m=V[T].mean(1); k=~((up(m)<-2.6)&((rad(m)<.078)|(way(m)<80))); T,uv=T[k],uv[k]; low=e[:,None]+.55*(1-b)[None]**2*S(-2.6,-3.72,e)[:,None]; a=np.radians(wy); Vs,Ts,Us,n=[V],[T],[uv],len(V)
    for sd in (1,-1):
        G=np.stack([sd*np.sin(a)*r,off[1]+low*c,zc+np.cos(a)*r],-1); at,f=net(G,about=np.array([0,off[1],zc])); Vs.append(G.reshape(-1,3)); Ts.append(f+n); n+=N_*M_; Us.append(np.stack([SIDE[0]+1+(SIDE[2]-2)*b[at[...,1]],SIDE[1]+1+(SIDE[3]-2)*at[...,0]/(N_-1)],-1))
    return np.concatenate(Vs),np.concatenate(Ts),np.concatenate(Us)
def lining(V,T,uv,X,c,off):
    """Between the curl of the comma and the lock under it one saw daylight: a sheet of hair lies behind both."""
    H=X[(X[:,1]>off[1]-.5*c)&(np.abs(X[:,0])<2.45*c)]; zc=(H[:,2].min()+H[:,2].max())/2-.01; way=lambda p:np.degrees(np.arctan2(p[:,0],p[:,2]-zc)); rad=lambda p:np.hypot(p[:,0],p[:,2]-zc); w=np.linspace(0,72,14); e=np.linspace(2.5,.85,9); W,E_=np.meshgrid(w,e); q=np.c_[W.ravel()/8,E_.ravel()/.3]
    def out(P,at,near): nb=cKDTree(np.c_[way(P)/8,(P[:,1]-off[1])/c/.3]).query_ball_point(q,near); return np.array([np.percentile(rad(P)[n],at) if len(n) else np.nan for n in nb]).reshape(W.shape)
    hair=out(V[np.unique(T)],45,1.3); hair=np.where(np.isnan(hair),np.nanmedian(hair),hair); r=np.maximum(gaussian_filter(hair,1)-.003,out(H,90,1.3)+.004); a=np.radians(W); G=np.stack([np.sin(a)*r,off[1]+E_*c,zc+np.cos(a)*r],-1); at,f=net(G,about=np.array([0,off[1],zc]))
    return np.r_[V,G.reshape(-1,3)],np.r_[T,f+len(V)],np.r_[uv,np.stack([TUFT[0]+1+(TUFT[2]-2)*at[...,1]/13,TUFT[1]+50+(TUFT[3]-60)*at[...,0]/8],-1)]
def draw(Q,name):
    """Paints the hair of the plaits or of the sides of the bob, as bright as the carved hair round it."""
    rng=np.random.default_rng(23); g=Q[:1024,:,2][Q[:1024,:,3]>220].astype(float); mean=g.mean()
    def put(box,lu,al,red=False): x,y,w,h=box; Q[y:y+h,x:x+w]=np.dstack([0*lu if red else lu,0*lu+255*red,lu,al*255]).clip(0,255).round().astype(np.uint8)
    def lines(w,h,many,wide,along,slant=0):
        I=np.full((h*3,w*3),.62,np.float32)
        for _ in range(many):
            x=rng.uniform(-.1,1.1)*w*3; y0=rng.uniform(-.5,1)*h*3; l=along*h*3*rng.uniform(.6,1.3); y=np.linspace(y0,y0+l,14); u=x+slant*w*3*(y-y0)/l+np.sin(np.linspace(0,rng.uniform(1,4),14)+rng.uniform(0,6))*w*.05; [cv2.line(I,(int(u[q]),int(y[q])),(int(u[q+1]),int(y[q+1])),float(v_),max(1,int(wide*rng.uniform(.6,1.4))),cv2.LINE_AA) for v_ in [rng.uniform(.45,1.55)] for q in range(13)]
        return cv2.resize(I,(w,h),interpolation=cv2.INTER_AREA)
    if name not in('f_bob','f_blunt'):
        x,y,w,h=PLAIT; th=(np.arange(w)/(w-1))[None]*2*np.pi; ph=(np.arange(h)/(h-1))[:,None]*2*np.pi; top=np.sin(2*ph)*np.sign(np.sin(th)); lie=.48+.72*S(-.75,.55,top); edge=.45+.55*np.abs(np.sin(th))**.7; put(PLAIT,mean*1.05*lines(w,h,900,3,.5)*lie*edge*(1+.35*np.exp(-((np.abs(np.sin(th))-1)/.25)**2)*(top>0)),np.ones((h,w)))
        x,y,w,h=TUFT; put(TUFT,mean*lines(w,h,420,3,.9)*(.55+.45*S(0,.2,np.arange(h)/h))[:,None],np.ones((h,w)),name in ONE); put(BAND,np.full((BAND[3],BAND[2]),mean*.8 if name in ONE else 12.),np.ones((BAND[3],BAND[2])),name in ONE)
    else:
        x,y,w,h=SIDE; k=2; I=np.zeros((h*k,w*k,2),np.float32); u=np.arange(w)/w; v=(np.arange(h)/h)[:,None]
        for i in range(2600):   # one hair at a time, along the front edge; the first of them stand alone
            b=rng.uniform(.0,1.) if i>420 else rng.uniform(.0,.16); b=b if b>.05 or rng.random()<.35 else b+.06; end=1-abs(rng.normal())*.022-(.02 if b<.1 else 0); t=np.linspace(0,1,26); p=b+rng.normal()*.018*(t-.4)+np.sin(t*rng.uniform(1,4)+rng.uniform(0,6))*.006; l=rng.uniform(.55,1.5) if i>900 else rng.uniform(.5,.85); th=rng.uniform(1.4,3.2) if i>900 else (6 if b>.08 else 2)
            for q in range(25): cv2.line(I,(int(p[q]*w*k*8),int(t[q]*end*h*k*8)),(int(p[q+1]*w*k*8),int(t[q+1]*end*h*k*8)),(float(l),1.),max(1,int(th*(1-t[q]**6*.6))),cv2.LINE_AA,3)
        al=cv2.resize(I[...,1],(w,h),interpolation=cv2.INTER_AREA); lu=cv2.resize(I[...,0],(w,h),interpolation=cv2.INTER_AREA)/np.maximum(al,1e-3); al=np.clip(al*(1+1.2*S(.05,.16,u)),0,1); rag=gaussian_filter(rng.normal(size=(1,w)),(0,1.5)); rag=rag/np.abs(rag).max(); al=al*S(1.,.72,u+.06*rag)*S(.02,.30,v+.05*rag); put(SIDE,mean*np.where(al>.02,lu,.6)*(.72+.28*S(.0,.14,u))*(1+.28*np.exp(-((v-.36)/.13)**2))*(1-.28*S(.75,1,v)),al)
    return Q
# The fringe is one smooth sheet with the drawn fringe on it, as the hair on the back is. Locks set one by one looked like the teeth of a comb.
WISPS=dict(thin=(4,(60,70),(20,8),(66,78),(.26,.08),.0060,.003),full=None)   # how many fine locks before the ear; from, to: ways round the head, degrees up from the brow, ways, heights from the chin (0) to the crown (1); width and distance from the skin
WEARS=dict(f_ponytail='thin',f_bun='thin',f_twins='thin',f_long='full',f_bob='full')
FAR=dict(f_bob=46)   # how far round the head, in degrees, the carved hair gives way: a bob keeps its sides
PART=(.0,.27); KNOT={'f_ponytail','f_bun'}   # from where to where down the sheet the parting runs; hair combed back to a band has none
ROUND=([0,8,18,28,38,52,64,76,84],[.965,.955,.925,.865,.775,.68,.60,.545,.53])   # for hair whose sides stay as carved
LINE=([0,8,18,30,42,54,64,76,84],[.965,.955,.925,.85,.74,.645,.585,.54,.53])   # the hairline: above it the cap, below it only locks
def strands(Q):
    """Draws three locks of fine hairs, thinning to their ends, where the sheet of the front shows a face."""
    rng=np.random.default_rng(11); w,h=44,236; P=np.zeros((h*4,w*3*4,2),np.float32)
    for j in range(3):
        for _ in range(20):
            x=(j+.5+np.clip(rng.normal()*.19,-.42,.42))*w*4; x1=(j+.5)*w*4+(x-(j+.5)*w*4)*rng.uniform(.5,1.1)+rng.normal()*5; top=rng.choice([0,0,0,rng.uniform(0,.2)]); end=rng.uniform(.55,1.); y=np.linspace(top,end,30); u=x+(x1-x)*y**1.3+np.sin(y*rng.uniform(2,5)+rng.uniform(0,6))*2.5; l=rng.uniform(.55,1.25)*46
            for a in range(29): t=max(1,round(3.2*(1-y[a]/end)**.45)); q=[(int(u[b]),int(y[b]*(h*4-1))) for b in (a,a+1)]; cv2.line(P,q[0],q[1],(l,1.),t,cv2.LINE_AA)
    al=cv2.resize(P[...,1],(w*3,h),interpolation=cv2.INTER_AREA); lu=cv2.resize(P[...,0],(w*3,h),interpolation=cv2.INTER_AREA)/np.maximum(al,1e-3); lu=np.where(al>.04,lu,46); x0,y0=1032,1030; C=Q[y0:y0+h,x0:x0+w*3]; C[...,0]=C[...,2]=lu.clip(0,255); C[...,1]=0; C[...,3]=(np.clip(al*1.25,0,1)*255); return x0,y0,w,h
def hairs(W,Hh,edge,full,part):
    """The fringe drawn hair by hair, left to right round the head (-edge to edge degrees) and from the crown down. Every hair has its root: along the parting, where the scalp shows between them, or with `part` False in the one point where the fringe leaves the hair combed back. From there it lies down to its side and falls; few cross the brow, many the temples. Hairs lean together in small bunches and each ends where it likes. Gives lightness, how much it covers and where the scalp shows."""
    rng=np.random.default_rng(17); k=2; I=np.full((Hh*k,W*k,2),(26.,0.),np.float32); px=W*k/(2*edge); seat=np.arange(-edge,edge,2.6); seat=seat+rng.uniform(-.9,.9,len(seat)); far=PART[1]
    def draw(d,long_,lum,thick,bunch=1.):
        root=(PART[0]+(far-PART[0])*np.clip(1-abs(d)/62,0,1)**.8 if part else far-.05*min(abs(d)/30,1)*1.)+rng.normal()*(.022 if part else .012); root=np.clip(root,0,far+.02); x0=np.sign(d)*(np.interp(root,(0,far),(4.6,1.5))*rng.uniform(.0,1.4) if part else abs(rng.normal())*1.6); long_=max(long_,root+.12); t=np.linspace(0,1,34)**1.35; v=root+(long_-root)*t; b=seat[np.abs(seat-d).argmin()]
        x=x0+(d-x0)*(1-(1-t)**(2.1+abs(d)/32))+bunch*(b-d)*rng.uniform(.05,.5)*t**1.6+np.sign(d)*np.clip((abs(d)-18)/30,0,1)*7*t**2.2+np.sign(d)*rng.uniform(0,3.5)*t**2.6+rng.normal()*1.5*t**2+np.sin(t*rng.uniform(2,6)+rng.uniform(0,6))*.22*t
        l=lum*(.62+.38*np.clip(t/.10,0,1))*(1+.5*np.exp(-((t-.36-rng.normal()*.03)/.12)**2)); P=np.stack([(x+edge)*px,v*Hh*k],1)   # dark at the root, a band of light where it bends
        for a in range(33): w_=thick*min(1,.45+t[a]*6)*(1-t[a]**2.4); cv2.line(I,tuple(int(q) for q in (P[a]*8).round()),tuple(int(q) for q in (P[a+1]*8).round()),(float(l[a]),float(1-.75*S(.72,1.,t[a]))),max(1,int(round(w_))),cv2.LINE_AA,3)
    thin=lambda d:S(edge-1,edge-20,abs(d))   # towards the ear fewer and fewer, so that no edge shows where they meet the hair behind
    for d in rng.permutation([d for d in np.r_[rng.uniform(-edge,-20,560),rng.uniform(20,edge,560)] if rng.random()<thin(d)]): draw(d,.34+.0052*min(abs(d),60)+rng.uniform(-.06,.10),rng.uniform(15,26)+14*S(edge-34,edge-14,abs(d)),rng.uniform(4,7),.4)   # the hair underneath, in its shadow
    many=lambda d:np.interp(abs(d),[0,16,30,44,60],[7.,8.5,13.,16.,15.] if full else [5.,6.5,11.,15.,15.]); todo=[(d+rng.uniform(),0) for d in np.arange(-edge-8,edge+8,1.) for _ in range(rng.poisson(many(d)*thin(d)))]+[(d,1) for d in rng.choice((-1,1),260)*rng.uniform(16,50,260)]
    for n_ in rng.permutation(len(todo)):
        d,short=todo[n_]; long_=rng.uniform(.88,1.) if rng.random()<.86 else rng.uniform(.72,.9)   # cut to one length: ends at every height are a saw
        if short: long_=.45+.30*rng.random()**1.6+abs(d)*.0050
        draw(d,long_,rng.uniform(30,70),rng.uniform(1.2,2.5))
    c=np.maximum(I[...,1],1e-3); z=lambda a:cv2.resize(a,(W,Hh),interpolation=cv2.INTER_AREA); al=z(I[...,1]); lu=z(I[...,0]*c)/np.maximum(z(c),1e-3); v,x=np.meshgrid(np.linspace(0,1,Hh),np.linspace(-edge,edge,W),indexing='ij'); wide=np.interp(v,(0,far),(4.4,1.5))*np.sqrt(np.clip(1-(v/far*1.15-.15)**2,.02,1)) if part else 1.1; bare=S(1.25,.75,np.abs(x)/wide+.25*gaussian_filter(rng.normal(size=(Hh,1)),(5,0))*6)*(S(far,far-.1,v)*S(-.01,.04,v)*.8 if part else S(.03,.0,np.abs(v-far))*.7)*(1-.75*al); low=np.maximum(S(.24,.56,v)*S(46,34,np.abs(x)),S(.58,.84,v)); veil=gaussian_filter(al,(6,7))*.42*S(1.,.72,v); al=al*.85; al=al*(1-low)+np.maximum(np.minimum(al*.8,.48),veil)*low   # over the brow nothing is solid: single hairs with soft edges, and the haze of the finer ones between them, or they stand there like wire
    return np.where(al>.02,lu,26),al,bare
def fringe(name,V,T,uv,X,F,Q,c,R,off):
    """What was carved over the brow came out as a helmet: it is taken back to the hairline, and one sheet swells from the crown over the forehead, painted hair by hair. Gives also which spots are the sheet, and the picture with the sheet under it."""
    hd=(X[:,1]>off[1]-4.5*c)&(np.abs(X[:,0])<2.45*c); H=X[hd]; zc=(H[H[:,1]>off[1]][:,2].min()+H[H[:,1]>off[1]][:,2].max())/2-.01; top=H[:,1].max(); nose=H[H[:,2].argmax()]; chin=nose[1]-(top-nose[1])*.52; tall=top-chin
    way=lambda p:np.degrees(np.arctan2(p[...,0],p[...,2]-zc)); line=lambda p:chin+tall*np.interp(np.abs(way(p)),*(ROUND if name in FAR else LINE)); t=cKDTree(H); far=FAR.get(name,80)
    near=np.abs(way(V))<far; m=V[T]; low=chin+tall*.37; cut=near[T].all(1)&((m[...,1]<line(m))&(m[...,1]>low)).all(1); T,uv=T[~cut],uv[~cut]; T0,_=whole(T,uv,len(V),200); big=np.zeros(len(V),bool); big[np.unique(T0)]=True; ok=big[T].all(1)|~near[T].all(1)|(uv[...,1]>1024).all(1); T,uv=T[ok],uv[ok]   # scraps go in front only: the scalp behind a tail is small pieces too
    u=np.unique(T); k=np.zeros(len(V),bool); k[u]=True; k&=(np.abs(way(V))<far+4)&(V[:,1]>line(V)-.016); V=V.copy(); V[k,1]=np.maximum(V[k,1],line(V[k])); d,i=t.query(V); over=V[:,1]-line(V); lim=.0022+.62*np.maximum(over,0); k&=d>lim; V[k]=H[i[k]]+(V[k]-H[i[k]])*(lim/np.maximum(d,1e-6))[k,None]   # towards the hairline it lies down on the skin
    O=np.array([0,chin+.60*tall,zc]); el_=np.radians(np.arange(-70,89,2.)); az_=np.radians(np.arange(-110,111,2.)); EL,AZ=np.meshgrid(el_,az_,indexing='ij'); ray=np.stack([np.sin(AZ)*np.cos(EL),np.sin(EL),np.cos(AZ)*np.cos(EL)],-1)
    def shell(P,at): P=P-O; pr=np.linalg.norm(P,axis=1); nb=cKDTree(P/pr[:,None]).query_ball_point(ray.reshape(-1,3),.06); g=np.array([np.percentile(pr[q],at) if len(q) else np.nan for q in nb]).reshape(EL.shape); return gaussian_filter(np.where(np.isfinite(g),g,np.nanmedian(g)),1.2)
    out_,skin_=shell(np.r_[H,V[u]],92),shell(H,70); ball=lambda a,e,m_:map_coordinates(m_,[(np.degrees(e)+70)/2,(np.degrees(a)+110)/2],order=1,mode='nearest')   # how far out the head and the cap reach, seen from inside the head: a height has no meaning on the crown, a direction has
    def fall(a,el0,end,lift,sink,n):
        """One line down the head at the way `a` (from, to): over the cap first, swelling over the forehead, by the skin lower down."""
        e=np.linspace(0,1,n); yy=ball(0*el_+a[1],el_,skin_)*np.sin(el_); el=el0+(np.interp(end*tall-.60*tall,yy,el_)-el0)*e; w=a[0]+(a[1]-a[0])*e**1.2; down=S(.30,.90,e); rr=ball(w,el,out_)*(1-down)+ball(w,el,skin_)*down+np.where(e<.16,np.interp(e,[0,.16],[-.003,.002]),np.interp(e,[.16,.32,.52,.7,.84,1],[.002/lift,.8,1,.8,.35,.05])*lift)+.002*down-sink; r=rr*np.cos(el); y=rr*np.sin(el)
        for b in range(r.argmax()+1,n): r[b]=max(r[b],r[b-1]-np.interp(abs(np.degrees(w[b])),[22,46],[.0018,.02])*16/n-.008*S(.52,.8,e[b])*16/n)   # it hangs, it does not follow the brow inwards; only the ends turn in, as off a roller
        r=gaussian_filter(r,.8*n/16,mode='nearest'); return np.stack([np.sin(w)*r,O[1]+y,zc+np.cos(w)*r],1)
    if name=='f_bob': V,T,uv=sides(V,T,uv,X,zc,c,off)
    edge=min(far+13,80); N_,M_=22,41; deg=np.linspace(-edge,edge,M_); end=np.interp(np.abs(deg),[0,24,44,60,80],[.515,.50,.42,.40,.45]); G=np.stack([fall(np.radians((a_*.9,a_)),np.radians(np.interp(abs(a_),[0,30,80],[70,66,46])),e_,np.interp(abs(a_),[0,25,60],[.021,.019,.006]),.0045*S(edge-12,edge,abs(a_)),N_) for a_,e_ in zip(deg,end)],1); G=gaussian_filter(G,(.6,1.,0),mode='nearest'); G-=(G-O)/np.linalg.norm(G-O,axis=2,keepdims=True)*(.009*S(.2,.0,np.linspace(0,1,N_)))[:,None,None]   # the roots go in under the cap, or the lifted sheet stands open behind
    if name in KNOT:   # hair drawn back tight stands in a step behind the brow: the first rows lie on it, or one sees daylight between
        C_=V[u]; out=(G-O)/np.linalg.norm(G-O,axis=2,keepdims=True); go=C_[cKDTree(C_).query(G)[1]]-G-out*.007; G=G+S(.36,.1,np.linspace(0,1,N_))[:,None,None]*gaussian_filter(go,(.7,1.5,0),mode='nearest')
    W,Hh=1012,504; part=name not in KNOT; lu,al,bare=hairs(W,Hh,edge,WEARS[name]=='full',part); deg_,v_=np.meshgrid(np.linspace(-edge,edge,W),np.linspace(0,1,Hh)); comb_=gaussian_filter(np.random.default_rng(3).normal(size=W),1.3); comb_=comb_/np.abs(comb_).max()*.05; al=al*S(.0,.07,v_+comb_*.5)*S(edge,edge-3,np.abs(deg_))   # it grows out of the cap
    Q=np.vstack([Q,np.zeros((512,Q.shape[1],4),Q.dtype)]); Q[1028:1028+Hh,4:4+W]=np.dstack([bare*255,bare*255,lu*(1-bare)+150*bare,np.maximum(al,bare)*255]).clip(0,255).round().astype(np.uint8)
    at=lambda i_,j_:np.stack([4+j_*(W-1)/(M_-1),1028+i_*(Hh-1)/(N_-1)],-1); ii,jj=np.meshgrid(np.arange(N_-1),np.arange(M_-1),indexing='ij'); ii,jj=ii.ravel(),jj.ravel(); q=[(ii,jj),(ii+1,jj),(ii+1,jj+1),(ii,jj+1)]; f=np.concatenate([np.stack([a_*M_+b_ for a_,b_ in (q[x] for x in o)],1) for o in((0,1,2),(0,2,3))]); U=np.concatenate([np.stack([at(*q[x]) for x in o],1) for o in((0,1,2),(0,2,3))]); g=G.reshape(-1,3); fn=np.cross(g[f[:,1]]-g[f[:,0]],g[f[:,2]]-g[f[:,0]])
    if (fn*(g[f].mean(1)-O)).sum(1).mean()<0: f,U=f[:,::-1],U[:,::-1]
    Vs,Ts,Us,n=[V,g],[T,f+len(V)],[uv,U],len(V)+len(g); wisp=WISPS[WEARS[name]]; rng=np.random.default_rng(sum(map(ord,name)))
    if wisp:
        x0,y0,w,h=strands(Q); count,a0,f0,a1,f1,wide,lift=wisp; J=16
        for sd in (1,-1):
            for j in range(count):
                q=(j+.5+rng.uniform(-.35,.35))/count; mix=lambda z:z[0]+(z[1]-z[0])*q; p=fall(np.radians((sd*mix(a0),sd*mix(a1))),np.radians(mix(f0)),mix(f1)+rng.uniform(-.03,.03),lift,0,J); tg=np.gradient(p,axis=0); tg/=np.linalg.norm(tg,axis=1,keepdims=True); nr=p-O; nr[:,1]=0; nr/=np.linalg.norm(nr,axis=1,keepdims=True); ac=np.cross(tg,nr); ac/=np.linalg.norm(ac,axis=1,keepdims=True); g=np.stack([p-ac*wide/2,p+ac*wide/2],1).reshape(-1,3); b=rng.integers(3); e=np.linspace(0,1,J); U=np.stack(np.broadcast_arrays(x0+w*(b+np.array([.03,.97])),(y0+1+(h-2)*e)[:,None]),-1).reshape(-1,2); f=np.array([t_ for k_ in range(J-1) for t_ in ((k_*2,k_*2+1,k_*2+3),(k_*2,k_*2+3,k_*2+2))]); fn=np.cross(g[f[:,1]]-g[f[:,0]],g[f[:,2]]-g[f[:,0]]); f=f if (fn*(g[f].mean(1)-O)).sum(1).mean()>0 else f[:,::-1]; Vs.append(g); Ts.append(f+n); Us.append(U[f]); n+=len(g)
    V2=np.concatenate(Vs); return V2,np.concatenate(Ts),np.concatenate(Us),np.arange(len(V2))>=len(V),Q
PARTED={'f_daenggi','f_jjok','f_eonjun','m_chonggak'}; FRINGED={'m_dandy','m_perm','m_leaf','m_wolf','m_sports','f_pixie'}   # whose hair over the brow stays as it was carved
def rims(T,n):
    """The open edges of a shape: pairs of corners, and which edge line each corner belongs to (-1: none)."""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    d=np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]); _,i,k=np.unique(np.sort(d,1),axis=0,return_inverse=True,return_counts=True); b=d[k[i.reshape(-1)]==1]; lb=connected_components(coo_matrix((np.ones(len(b)),(b[:,0],b[:,1])),shape=(n,n)),directed=False)[1]; on=np.full(n,-1); u=np.unique(b); on[u]=lb[u]; return b,on
def trim(name,V,T,uv,Q,X,F,c,R,off):
    """Carved hair ends where a pixel of some picture ended: a torn edge. It is peeled back to where hair is seen, small holes are closed and the edge is drawn out smooth."""
    Q=np.vstack([Q,np.zeros((512,Q.shape[1],4),Q.dtype)]) if len(Q)==1024 else Q.copy(); back=lambda P:((P-off)@R/c)*[1,1,-1]; uv=uv.copy(); V=V.copy(); H=X[(X[:,1]>off[1]-4.6*c)&(np.abs(X[:,0])<2.7*c)]; HN=normals(X,F)[(X[:,1]>off[1]-4.6*c)&(np.abs(X[:,0])<2.7*c)]; skin=cKDTree(H)
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    lb=connected_components(coo_matrix((np.ones(len(T)*2),(np.r_[T[:,0],T[:,1]],np.r_[T[:,1],T[:,2]])),shape=(len(V),)*2),directed=False)[1]; n_=np.bincount(lb[T[:,0]],minlength=len(V)); mid=back(V[T].mean(1)); k=(n_[lb[T[:,0]]]>500)|(mid[:,1]<-6); T,uv=T[k],uv[k]
    near_=dict(m_comma=.04,m_gail=.04,f_blunt=.05,f_hush=.05,f_wave=.04,m_long=.04).get(name,.022); long_=name in BEHIND
    def mine(P):   # the part of the edge that is meant: on the head, not the hair hanging over the brow, not a tail
        p=back(P)
        if name in('m_buzz','m_sports'): return (p[...,1]<-.9)&(p[...,2]>1.5)   # shaved sides fade out by themselves
        w=np.degrees(np.arctan2(np.abs(p[...,0]),3.0-p[...,2])); return ((p[...,1]>-3.9)&(skin.query(P)[0]<near_)|long_&(p[...,1]<-1))&((p[...,1]<2.35)|(np.abs(p[...,0])>.45)|(name not in PARTED))&((p[...,1]>-.5)|(name!='f_blunt'))&((w>44)|(p[...,1]>1.9) if name in FRINGED else True)
    def seen(U): q=np.concatenate([U,U.mean(1,keepdims=True),(U+np.roll(U,1,1))/2],1); return (Q[...,3][q[...,1].astype(int).clip(0,Q.shape[0]-1),q[...,0].astype(int).clip(0,Q.shape[1]-1)]>127).mean(1)
    for _ in range(7):
        b,on=rims(T,len(V)); k=~((on[T]>=0).any(1)&(seen(uv)<.5)&mine(V[T].mean(1)))
        if k.all(): break
        T,uv=T[k],uv[k]
    for w_ in (2,1):   # what is narrower than two faces is a rag: taken off ring by ring and grown back, only the broad part returns
        core=np.ones(len(T),bool)
        for _ in range(w_): on=np.zeros(len(V),bool); b,_o=rims(T[core],len(V)); on[b]=True; core&=~on[T].any(1)
        for _ in range(w_+1): on=np.zeros(len(V),bool); on[T[core]]=True; core|=on[T].any(1)
        k=core|~mine(V[T].mean(1)); T,uv=T[k],uv[k]
    T,uv=whole(T,uv,len(V),300)
    b,on=rims(T,len(V)); size=np.zeros(len(V)); np.add.at(size,on[b[:,0]],np.linalg.norm(V[b[:,0]]-V[b[:,1]],axis=1)); add,au=[],[]; at={(t[i],t[(i+1)%3]):(f,i) for f,t in enumerate(T.tolist()) for i in range(3)}
    for l in np.unique(on[on>=0]):   # a fan closes a small hole
        e=b[on[b[:,0]]==l]; ctr=V[np.unique(e)].mean(0)
        if size[l]>.24 or back(ctr)[1]<-3.9 or len(e)<3: continue
        near=[(uv[at[tuple(q)][0]][at[tuple(q)][1]],uv[at[tuple(q)][0]][(at[tuple(q)][1]+1)%3]) for q in e.tolist()]; V=np.vstack([V,ctr])
        for q,(u0,u1) in zip(e,near): add.append((q[1],q[0],len(V)-1)); au.append((u1,u0,(u0+u1)/2))
    if add: T=np.r_[T,np.array(add)]; uv=np.concatenate([uv,np.array(au)])
    b,on=rims(T,len(V)); ok=(on>=0)&mine(V); u=np.nonzero(ok)[0]; b=b[ok[b].all(1)]; n=len(V); deg=np.maximum(np.bincount(b.ravel(),minlength=n),1)[:,None]; V0=V.copy()
    for it in range(30):   # drawn out smooth along itself
        g=np.zeros_like(V); np.add.at(g,b[:,0],V[b[:,1]]); np.add.at(g,b[:,1],V[b[:,0]]); k=np.bincount(b.ravel(),minlength=n)==2; V[k]+=(g[k]/deg[k]-V[k])*.5
    move=V-V0; far=np.linalg.norm(move,axis=1,keepdims=True); move*=np.minimum(1,.017/np.maximum(far,1e-9)); E=np.unique(np.sort(np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]),1),axis=0); dg=np.maximum(np.bincount(E.ravel(),minlength=n),1)[:,None]; fix=ok[:,None]; m=move.copy()
    for _ in range(9): g=np.zeros_like(m); np.add.at(g,E[:,0],m[E[:,1]]); np.add.at(g,E[:,1],m[E[:,0]]); m=np.where(fix,move,g/dg*.9)
    V=V0+m; d,i=skin.query(V[u]); out=((V[u]-H[i])*HN[i]).sum(1); V[u]+=HN[i]*(np.clip(.0022-out,0,.006))[:,None]
    # what is left is hair all through: its picture takes the nearest hair where it showed none
    K=np.zeros(Q.shape[:2],np.uint8); rim=(on[T]>=0).any(1); ring=np.zeros(len(V),bool); ring[T[rim]]=True; rim=ring[T].any(1)&mine(V[T].mean(1)); [cv2.fillConvexPoly(K,np.round(t).astype(np.int32),1) for t in uv[rim]]; K=cv2.dilate(K,np.ones((3,3),np.uint8))>0; from scipy.ndimage import distance_transform_edt
    full=cv2.erode((Q[...,3]>200).astype(np.uint8),np.ones((9,9),np.uint8))>0; _,(yy,xx)=distance_transform_edt(~full,return_indices=True); hole=K&~full; Q[hole]=Q[yy[hole],xx[hole]]; Q[hole,3]=255
    print('TRIM',name,'edge',len(u),'holes',len(set(t[2] for t in add))); return V,T,uv,Q
def grain(Q,thin):
    """Where no picture showed the hair the carving left spots of one single tone, mostly on the crown, which the game looks down upon: the hair round a spot is laid over it, mirrored at its edge. `thin`: the spots are lines."""
    from scipy.ndimage import distance_transform_edt; n_=0
    for cy in (0,512):
        for cx in (0,512,1024):
            C=Q[cy:cy+512,cx:cx+512]; g=C[...,2].copy(); on=C[...,3]>128; w=np.ones((5,5),np.uint8); low=np.bincount(g[on],minlength=256)[:45].argmax() if on.any() else 0; w3=w[:3,:3]; same=(((cv2.dilate(g,w)==cv2.erode(g,w))|thin&(g==low)&(cv2.dilate(g,w3)==cv2.erode(g,w3)))&on&(C[...,1]<40)).astype(np.uint8); n,lab,st,_=cv2.connectedComponentsWithStats(same); k=(cv2.dilate(np.isin(lab,[q for q in range(1,n) if st[q,4]>25]).astype(np.uint8),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(19,19) if thin else (15,15)))>0)&on
            if not k.any() or (on&~k).sum()<99: continue
            good=on&~k; _,(yy,xx)=distance_transform_edt(~good,return_indices=True); y,x=np.nonzero(k); y1,x1=yy[y,x],xx[y,x]; y2,x2=(2*y1-y).clip(0,511),(2*x1-x).clip(0,511); ok=good[y2,x2]; D=C.copy(); D[y,x,2]=D[y,x,0]=np.where(ok,g[y2,x2],g[y1,x1]); C[:]=D; n_+=len(y)
    print('GRAIN',n_); return Q
def comb(name,skin,top):
    s=name[0]; P,F,D=skin; X=P+sum(D[k] for k in WORN[s]); c,R,off=place(s,X); Z=np.load(f'.scratch/wigs/{name}.npz'); Q=grain(cv2.imread(f'.scratch/wigs/{name}.png',-1),name=='m_sports'); V,T,uv=Z['V'],Z['T'],Z['uv']; V=c*np.stack([V[:,0],V[:,2],-V[:,1]],1)@R.T+off
    if name in HANG:   # a piece of the cap's lid lay loose across the nape
        T,uv=whole(T,uv,len(V))
    u,T=np.unique(T,return_inverse=True); T=T.reshape(-1,3); V=V[u]
    # clear of the shoulders and of the shirt over them
    A=np.r_[X,top[0]+sum(top[2][k] for k in WORN[s] if k in top[2])]; N=np.r_[normals(X,F),normals(A[len(X):],top[1])]; up=(A[:,1]>1.0)&(np.abs(A[:,0])<.24); A,N=A[up],N[up]; neck=off[1]-3.6*c; run=None
    if name=='f_ponytail': Q[608:628,758:778]=(12,0,12,255); V,T,uv,run=tail(V,T,uv,X,F,A,neck,c,off); u,T=np.unique(T,return_inverse=True); T=T.reshape(-1,3); V,run=V[u],run[u]
    if name=='f_twins' or name in ONE: V,T,uv,run=plaits(name,V,T,uv,X,F,A,N,neck,c,R,off); u,T=np.unique(T,return_inverse=True); T=T.reshape(-1,3); V,run=V[u],run[u]
    E=np.unique(np.sort(np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]),1),axis=0); deg=np.maximum(np.bincount(E.ravel(),minlength=len(V)),1)[:,None]; tr=cKDTree(A)
    def even(B): O=np.zeros_like(B); np.add.at(O,E[:,0],B[E[:,1]]); np.add.at(O,E[:,1],B[E[:,0]]); return O/deg
    for _ in range(3 if name in WIDE and name not in HANG|BEHIND|{'f_twins'} else 0):   # a lock moves whole: every spot goes the way of the deepest one near it
        d,i=tr.query(V,k=6); w=1/(d+1e-3)**2; w/=w.sum(1,keepdims=True); n=(N[i]*w[...,None]).sum(1); n[:,0]=0; n[:,1]=np.maximum(n[:,1],1e-3); n/=np.linalg.norm(n,axis=1,keepdims=True); o=((V-(A[i]*w[...,None]).sum(1))*n).sum(1); need=np.where((V[:,1]<neck+.01)&(d[:,0]<.045),np.clip(CLEAR-o,0,.04),0); k=V[:,1]<neck+.05
        if need.max()<.001: break
        u,j=np.unique(np.round(V[k]/.008).astype(int),axis=0,return_inverse=True); j=j.reshape(-1); o_=np.argsort(need[k]); top_=np.zeros(len(u),int); top_[j[o_]]=np.nonzero(k)[0][o_]; m=need[top_]; way=n[top_]*m[:,None]; ct=u*.008; t2=cKDTree(ct); nb=t2.query_ball_point(ct,.02); way=np.array([way[e[int(m[e].argmax())]] for e in map(np.array,nb)]); way=np.array([way[e].mean(0) for e in t2.query_ball_point(ct,.024)]); g_,h_=t2.query(V[k],k=min(6,len(ct))); g_=1/(g_+.004); V[k]+=(way[h_]*g_[...,None]).sum(1)/g_.sum(1,keepdims=True)*S(neck+.045,neck,V[k][:,1])[:,None]
    if name in BEHIND:
        m=V[T].mean(1); q=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]); q/=np.linalg.norm(q,axis=1,keepdims=True)+1e-12
        V=lay(V,A,neck,LENGTH.get(name,1.),THICK.get(name,.024),name in BEHIND,T); k=(m[:,1]>neck-.01)|(q[:,2]<.05); lo=np.nonzero(m[:,1]<neck+.02)[0]; nb=cKDTree(m[lo]).query_ball_point(m[lo],.012 if name in BEHIND else .006); g=np.array([q[lo[e]].mean(0) for e in nb]); g/=np.linalg.norm(g,axis=1,keepdims=True)+1e-9
        good=(g[:,2]<-.3)&(g[:,1]>-.55); tg=cKDTree(m[lo[good]][:,:2]); under=np.array([any(m[lo[good]][e,1]<p[1]-.012) for p,e in zip(m[lo],tg.query_ball_point(m[lo][:,:2],.03))]); k[lo]&=(m[lo,1]>neck-.04)|(g[:,2]<-.3)&((g[:,1]>-.55)|under)   # only the side that is seen: the sides and the underside came out as rags below the ends
        # the ends: one line, a little uneven from lock to lock, and no curl standing out over the shoulder
        st=lo[(g[:,2]<-.6)&(g[:,1]>-.3)&(m[lo,1]<neck-.04)]; W=np.arange(-.2,.2,.004); ln=np.array([np.percentile(V[T[st[e]]][:,:,1],4) if (e:=np.abs(m[st,0]-x)<.006).sum()>4 else np.nan for x in W]); ok=~np.isnan(ln); rag=gaussian_filter(np.random.default_rng(7).normal(size=len(W)),1.2); ln=gaussian_filter(np.interp(W,W[ok],ln[ok]),2.)+rag/np.abs(rag).max()*.0025; cut=np.interp(V[:,0],W,ln); side=np.percentile(np.abs(V[T[st[m[st,1]>neck-.06]]][:,:,0]),98)
        k&=(V[T][:,:,1]>cut[T]+1e-5).any(1)&~((m[:,1]<neck+dict(f_wave=.045,f_ponytail=.012).get(name,-9))&(np.abs(m[:,0])>side+.006)); b_=V[:,1]<np.minimum(cut,neck-.03); V[b_,1]=cut[b_]
        T,uv=whole(T[k],uv[k],len(V),150 if name in BEHIND else 40)   # the inner side lies on the shirt, where nobody sees it: what little of it was drawn stuck out as rags
    if name in WEARS:
        V,T,uv,lock,Q=fringe(name,V,T,uv,X,F,Q,c,R,off); Q=draw(Q,name) if name in ('f_twins','f_bob') else Q; run=np.r_[run if run is not None else np.full(len(V)-lock.sum(),np.nan),np.zeros(lock.sum())]; u,T=np.unique(T,return_inverse=True); T=T.reshape(-1,3); V,run=V[u],run[u]; E=np.unique(np.sort(np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]),1),axis=0); deg=np.maximum(np.bincount(E.ravel(),minlength=len(V)),1)[:,None]
    # clear of the head too: where the hair begins it lies so close that the skin came through in jags. The ears stay free, hair goes behind them
    Hn=normals(X,F); hd=(X[:,1]>off[1]-1.5*c)&(np.abs(X[:,0])<2.25*c); th=cKDTree(X[hd]); hp,hn=X[hd],Hn[hd]
    for _ in range(3):
        d,i=th.query(V,k=8); w=1/(d+1e-3)**2; w/=w.sum(1,keepdims=True); n=(hn[i]*w[...,None]).sum(1); n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9); o=((V-(hp[i]*w[...,None]).sum(1))*n).sum(1); push=np.where((d[:,0]<.015)&(o>-.010),np.clip(.0024-o,0,.008),0)[:,None]*S(off[1]-1.3*c,off[1]-1.*c,V[:,1])[:,None]; soft=push
        for _ in range(3): soft=np.maximum(push,even(soft))
        V=V+n*soft
    if name=='f_blunt': H=X[(X[:,1]>off[1])&(np.abs(X[:,0])<2.45*c)]; V,T,uv=sides(V,T,uv,X,(H[:,2].min()+H[:,2].max())/2-.01,c,off)
    if name=='m_comma': V,T,uv=lining(V,T,uv,X,c,off)
    if name in ONE or name in('f_blunt','m_comma'): Q=draw(np.vstack([Q,np.zeros((512,Q.shape[1],4),Q.dtype)]),name)
    if name not in WEARS:
        k=uv[...,1].min(1)>1024; spare=T[k],uv[k]; V,T,uv,Q=trim(name,V,T[~k],uv[~k],Q,X,F,c,R,off); T,uv=np.r_[T,spare[0]],np.r_[uv,spare[1]]; run=run if run is None else np.r_[run,np.zeros(len(V)-len(run))]
    if name=='f_jjok':   # the silver pin through the knot
        k=V[(V[:,2]<np.percentile(V[:,2],3))].mean(0); L,U=rod(k+[-.055,-.004,.022],k+[.058,.010,.022],.0017); T=np.r_[T,U+len(V)]; V=np.r_[V,L]; uv=np.r_[uv,np.full((len(U),3,2),-1.)]
    pin=uv[:,0,0]<0; Q=Q.copy(); img,u2=crop(Q,uv[~pin],T[~pin]); uv=uv.copy(); uv[~pin]=u2; uv[pin]=[img.shape[1]/2,img.shape[0]-6]
    bare=img[...,:2].min(-1)>40; a=(img[...,3]>220)&~bare; red=img[...,1]>90;   # blue and red at once is the scalp in the parting
    g=img[...,2].astype(float)/255; k=a&~red; f=(.4**2.2/np.mean(g[k]**2.2))**(1/2.2); kr=a&red; fr=(.4**2.2/np.mean(g[kr]**2.2))**(1/2.2) if kr.sum()>40 else f; m=img[...,1:2]/255.; L=np.clip(g*(f*(1-m[...,0])+fr*m[...,0]),0,1); L=np.where(bare,g,L); out=np.dstack([L*255,img[...,1],np.where(bare,img[...,0],0),img[...,3]]).round().astype(np.uint8); out[-11:]=(150,0,255,255)
    os.makedirs('assets/models/hair',exist_ok=True); Image.fromarray(out,'RGBA').save(f'assets/models/hair/{name}.webp',quality=88,alpha_quality=90,exact=True,method=6)
    pack(name,V,T,uv,out,X,D,neck,lambda E:chains(name,V,E,X,c,off,neck,run)) if name in LONG else pack(name,V,T,uv,out,X,D,neck)
def beard(name,skin):
    """A moustache or a beard, grown in whiskers.py on the head as it was sculpted."""
    from whiskers import grow
    P,F,D=skin; X=P+sum(D[k] for k in WORN['m']); c,R,off=place('m',X); V,T,uv,g=grow(name); V=c*np.stack([V[:,0],V[:,2],-V[:,1]],1)@R.T+off; a=g[...,0].astype(float)/255; k=g[...,3]>200; a*=(.4**2.2/np.mean(a[k]**2.2))**(1/2.2); out=np.dstack([np.clip(a*255,0,255),0*a,0*a,g[...,3]]).round().astype(np.uint8); Image.fromarray(out,'RGBA').save(f'assets/models/hair/{name}.webp',quality=88,alpha_quality=90,exact=True,method=6); pack(name,V,T,uv,out,X,D,-9)
LONG=dict(f_long=8,f_wave=8,f_hush=8,m_long=8,f_twins=2,f_ponytail=1,f_daenggi=1,m_chonggak=1); TAIL={'f_twins','f_ponytail','f_daenggi','m_chonggak'}; JOINTS=5
def chains(name,V,E,X,c,off,neck,run=None):
    """Small bones for long hair, the way games do it: chains of joints down the locks. Joint 0 is where the lock is held. Gives the joints (x, y, z, how much they go with the chest), and for each spot four bones (0 the head) and their weights."""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import dijkstra
    hd=X[(X[:,1]>off[1]-1.6*c)&(np.abs(X[:,0])<2.6*c)]; zm=(hd[:,2].min()+hd[:,2].max())/2; tail=name in TAIL
    if name=='f_ponytail': held=(cKDTree(hd[hd[:,1]>off[1]-1.2*c]).query(V)[0]<.024)|(V[:,2]>zm)
    elif name=='f_twins': held=(V[:,1]>off[1]-1.9*c)
    elif tail: held=(V[:,1]>neck+.03)|(V[:,2]>zm)
    else: held=V[:,1]>off[1]-1.0*c
    if run is None or np.isnan(run).any():
        l=np.linalg.norm(V[E[:,0]]-V[E[:,1]],axis=1); G=coo_matrix((l,(E[:,0],E[:,1])),shape=(len(V),)*2).tocsr(); s=dijkstra(G,directed=False,indices=np.nonzero(held)[0],min_only=True); far=cKDTree(V[held]).query(V)[0]; s=np.where(np.isfinite(s),np.minimum(s,far*1.35),far); s[held]=0
        nb=cKDTree(V).query(V,k=24)[1]
        for _ in range(4): s=s[nb].mean(1)   # the inner and the outer face of a lock go together
        if run is not None: s=np.where(run==0,0,s)   # the locks over the brow stay
    else: s=np.maximum(run-.05,0)   # the turn above the fall stands by itself: a lock that started level was thrown over the head by every step
    low=s>.035; n=LONG[name]; rng=np.random.default_rng(3); Q=V[low]; an=np.arctan2(Q[:,0],Q[:,2]-zm)
    if n==1: lab=np.zeros(len(Q),int)
    elif n==2: lab=(Q[:,0]>0).astype(int)
    else:   # k-means round the head
        F=np.c_[np.sin(an),np.cos(an),Q[:,0]*6]; C=F[rng.choice(len(F),n,replace=False)]
        for _ in range(60): lab=cKDTree(C).query(F)[1]; C=np.array([F[lab==q].mean(0) if (lab==q).any() else C[q] for q in range(n)])
    L=[]
    for q in range(n):
        m=lab==q
        if m.sum()<60: continue
        top=np.percentile(s[low][m],97); J=[]
        for k in range(JOINTS):
            at=.02+(top-.02)*k/(JOINTS-1); w=np.exp(-((s[low][m]-at)/(top*.09))**2); J.append((Q[m]*w[:,None]).sum(0)/w.sum())
        L.append((np.array(J),top))
    S_=np.stack([np.clip((s-.02)/(top-.02)*(JOINTS-1),0,JOINTS-1) for _,top in L],1); D=np.stack([np.linalg.norm(V-np.stack([np.interp(S_[:,q],np.arange(JOINTS),J[:,a]) for a in range(3)],1),axis=1) for q,(J,_) in enumerate(L)],1); o=np.argsort(D,1); d=np.take_along_axis(D,o,1)+.004; B=np.zeros((len(V),4),int); W=np.zeros((len(V),4))
    third=1/d[:,2]**2 if len(L)>2 else 0; w2=np.stack([1/d[:,q]**2-third if q<len(L) else np.zeros(len(V)) for q in (0,1)],1); w2/=w2.sum(1,keepdims=True)
    for q in range(min(2,len(L))):   # the bone at joint k turns the piece below it
        u=np.take_along_axis(S_,o[:,q:q+1],1)[:,0]; k=np.clip(np.floor(u).astype(int),0,JOINTS-1); f=np.where(k<JOINTS-1,u-k,0)
        for a,(kk,ww) in enumerate(((k,1-f),(np.minimum(k+1,JOINTS-1),f))): B[:,q*2+a]=np.where(kk==0,0,1+o[:,q]*(JOINTS-1)+kk-1); W[:,q*2+a]=w2[:,q]*ww
    R=np.floor(W*255).astype(int); R[np.arange(len(V)),W.argmax(1)]+=255-R.sum(1)
    return [[[*map(lambda v:round(float(v),4),p),round(float(S(neck+.03,neck-.06,p[1:2])[0]),3)] for p in J] for J,_ in L],B.astype('u1'),R.astype('u1')
def pack(name,V,T,uv,out,X,D,neck,free=None):
    """Writes the numbers of one style."""
    s='f' if name[0]=='f' else 'm'; E=np.unique(np.sort(np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]),1),axis=0); deg=np.maximum(np.bincount(E.ravel(),minlength=len(V)),1)[:,None]
    def even(B): O=np.zeros_like(B); np.add.at(O,E[:,0],B[E[:,1]]); np.add.at(O,E[:,1],B[E[:,0]]); return O/deg
    # corners: one for each place and picture
    key=np.c_[T.reshape(-1),(uv.reshape(-1,2)*8).round().astype(int)]; K,first,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); inv=inv.reshape(-1); at=K[:,0]; UV=uv.reshape(-1,2)[first]/[out.shape[1],out.shape[0]]; W=V[at]
    # what the shapes of the skin do to the hair on it; the shapes everybody of this sex wears are taken out first
    d,i=cKDTree(X).query(V,k=24); w=1/(d+.004)**2; w/=w.sum(1,keepdims=True); M={k:(q[i]*w[...,None]).sum(1) for k,q in D.items()}; 
    for q in M: 
        for _ in range(2): M[q]=.5*M[q]+.5*np.where((deg>1),even(M[q]),M[q])
    W=W-sum(M[k][at] for k in WORN[s]); buf=bytearray(); rows=[]
    def put(a): o=len(buf); buf.extend(a.tobytes()); buf.extend(b'\0'*(-len(buf)%4)); return o
    head=dict(n=len(W),tris=len(T),tall=out.shape[0],wide=out.shape[1]); head['pos']=put(W.astype('<f4')); head['uv']=put(UV.astype('<f4')); head['chest']=put((S(neck+.03,neck-.06,(W+sum(M[k][at] for k in WORN[s]))[:,1])).astype('<f4')); locks=free and free(E); free and head.update(locks=locks[0],bones=put(locks[1][at]),weights=put(locks[2][at])); head['index']=put(inv.astype('<u2' if len(W)<65536 else '<u4'))
    for k,q in M.items():
        q=q[at]; on=np.nonzero(np.abs(q).max(1)>(1e-5 if k in WORN[s] else 8e-4))[0]
        if len(on): b=2 if k in WORN[s] else 1; st=np.abs(q).max()/(32767 if b==2 else 127); rows.append([k,st,put(np.frombuffer(on.astype('<u2').tobytes()+(q[on]/st).round().astype('<i2' if b==2 else 'i1').tobytes(),np.uint8)),len(on),b])
    head['shapes']=rows; js=json.dumps(head,separators=(',',':')).encode(); js+=b' '*(-(len(js)+4)%4); open(f'assets/models/hair/{name}.bin','wb').write(struct.pack('<I',len(js))+js+bytes(buf)); print('COMB',name,'corners',len(W),'faces',len(T),'picture',out.shape[1],'x',out.shape[0],'kB',(len(js)+len(buf))//1024,os.path.getsize(f'assets/models/hair/{name}.webp')//1024,flush=True)
if __name__=='__main__':
    B=read('skin','top')
    for n in sys.argv[1:] or ['beard_short','beard_lip','beard_chin','beard_full',*sorted(os.path.basename(f)[:-4] for f in glob.glob('.scratch/wigs/[mf]_*.npz'))]: beard(n,B[0]) if n.startswith('beard') else comb(n,*B)
