# A hairstyle cut out of its sheet: python tools/hero/wig.py <m_name|f_name> ...  ->  .scratch/wigs/<name>.npz and .png
# The six drawn cells look at one head through known cameras (lens.py). What all six outlines allow is the solid of the hair; its outside is the piece the
# game wears, and each spot of it is painted from the cells that look at it most squarely, so no seam shows. The sheets show invented people (assets/provenance.yaml).
import sys,os,json,cv2,numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter,map_coordinates
import lens
HERE=os.path.dirname(os.path.abspath(__file__)); VIEWS=list(lens.CELLS); FRAME=dict(near=(.86,36,72),wide=(.64,92,62))   # how the shaved heads were laid into the cells before hair was drawn: size, left, top
WIDE={'m_sangtu','m_chonggak','m_long','m_bun','f_daenggi','f_jjok','f_eonjun','f_hush','f_long','f_wave','f_ponytail','f_bun','f_twins'}
TIED={'m_sangtu','m_chonggak','m_bun','f_daenggi','f_jjok','f_eonjun','f_ponytail','f_bun','f_twins'}
LOCKS={'f_twins'}   # hair in front of the shoulders
FADED={'m_buzz','m_sports'}   # skin shows through what is shaved
BARE={'f_wave','m_long','m_sangtu','m_chonggak','m_bun','f_daenggi','f_jjok','f_eonjun'}   # combed off the forehead
WISPY={'f_long','f_bob','f_ponytail','f_bun','f_twins'}   # a thin fringe through which the forehead shows: its fine hairs are drawn a little fuller
CURTAIN={'m_leaf','f_hush','m_gail','m_comma'}   # hair that falls beside a bare forehead, with one clean edge
PARTED={'m_chonggak','f_daenggi','f_jjok','f_eonjun'}   # a parting is skin that must show
S=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((np.asarray(x,float)-a)/(b-a),0,1)); unit=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
TIPS=(lambda g:(lambda a:(a-a.min())/np.ptp(a))(gaussian_filter(g.normal(size=2400),1.1)*1.0+gaussian_filter(g.normal(size=2400),4.5)*2.6))(np.random.default_rng(5))   # hair does not end in a cut line beside the face: fine locks of uneven length, told by the way round the head
def pick(I,xy,order=1): return map_coordinates(I,[xy[...,1],xy[...,0]],order=order,mode='nearest')
def sdf(m,far=60): a=cv2.distanceTransform(m.astype(np.uint8),cv2.DIST_L2,5); b=cv2.distanceTransform(1-m.astype(np.uint8),cv2.DIST_L2,5); return np.clip(np.where(m>0,a-.5,.5-b),-far,far)
def splat(P,F,q,n=512,per=1.6,extra=None):
    """What a camera sees of a mesh: depth, face and the place on it for each pixel (dense points, nearest wins)."""
    xy,z=lens.project(P,q); T=xy[F]; e1,e2=T[:,1]-T[:,0],T[:,2]-T[:,0]; ar=np.abs(e1[:,0]*e2[:,1]-e1[:,1]*e2[:,0])/2; k=np.maximum((ar*per*2.2).astype(int)+3,3); f=np.repeat(np.arange(len(F)),k); i=np.arange(len(f))-np.repeat(np.cumsum(k)-k,k); u=(i*.7548776662+.5)%1; v=(i*.5698402910+.5)%1; s=u+v>1; u=np.where(s,1-u,u); v=np.where(s,1-v,v); B=np.stack([1-u-v,u,v],1).astype(np.float32); X=(xy[F[f]]*B[...,None]).sum(1); Z=(z[F[f]]*B).sum(1); c=np.floor(X).astype(int); ok=((c>=0)&(c<n)).all(1); f,B,Z,c=f[ok],B[ok],Z[ok],c[ok]
    if extra is not None: keep=extra(f,B); f,B,Z,c=f[keep],B[keep],Z[keep],c[keep]
    o=np.argsort(Z); D=np.full((n,n),-1e3,np.float32); W=np.full((n,n),-1); at=c[o,1],c[o,0]; D[at]=Z[o]; W[at]=o; return D,W,f,B
class Sheet:
    def __init__(s,name):
        s.name=name; s.sex=name[0]; s.D=cv2.imread(f'{HERE}/cuts/{name}.png'); k,x0,y0=FRAME['wide' if name in WIDE else 'near']; s.k=k; s.base=cv2.imread(f'{HERE}/cuts/base_{"wide" if name in WIDE else "near"}_{s.sex}.png'); L=json.load(open(f'{HERE}/faces/lens.json'))[s.sex]; s.P,s.F=lens.head(s.sex); s.q={}; s.hair={}; s.im={}; s.red={}; s.bg={}; s.body={}
        for v,(x,y) in lens.CELLS.items():
            t,d=s.base[y:y+512,x:x+512],s.D[y:y+512,x:x+512]; q=list(L[v]); q[2]*=k; q[3]=q[3]*k+x0; q[4]=q[4]*k+y0; lum=lambda I:cv2.cvtColor(I,cv2.COLOR_BGR2GRAY).astype(np.float32); lt,ld=lum(t),lum(d)
            # did the drawing slip? told by the skin that shows in both
            sk=(lens.person(t)>0)&(cv2.dilate((ld<95).astype(np.uint8),np.ones((13,13)))==0); sk[:20]=False; sk[int(q[4]+q[2]*4.2):]=False; M=np.float32([[1,0,0],[0,1,0]]); r=0
            if sk.sum()>1500 and v!='back':
                try: r,M=cv2.findTransformECC(cv2.GaussianBlur(lt,(0,0),1.5),cv2.GaussianBlur(ld,(0,0),1.5),M,cv2.MOTION_TRANSLATION,(3,60,1e-4),sk.astype(np.uint8),5)
                except cv2.error: pass
            M[0,2],M[1,2]=np.clip(M[:,2],-8,8); q[3]+=float(M[0,2]); q[4]+=float(M[1,2]); s.q[v]=q; under=cv2.warpAffine(t,M,(512,512),borderMode=cv2.BORDER_REPLICATE); lu=cv2.GaussianBlur(lum(under),(0,0),1.2)
            core=cv2.erode((cv2.GaussianBlur(ld,(0,0),1)<80).astype(np.uint8),np.ones((3,3)))>0; tone=np.percentile(ld[core],70); a=np.clip((lu-ld)/np.maximum(lu-tone,28),0,1); b,g,r_=[d[...,i].astype(np.float32) for i in range(3)]; red=S(35,70,r_-np.maximum(g,b))*(s.name in('m_chonggak','f_daenggi'))*(np.arange(512)[:,None]>q[4]+q[2]*4); a=np.maximum(np.where(ld<80,1,a),red)
            br=lum(under)<88; br=cv2.dilate(br.astype(np.uint8),np.ones((5,5)))>0; solid=cv2.morphologyEx((a>.5).astype(np.uint8),cv2.MORPH_OPEN,np.ones((3,3))); n_,lab,st,_=cv2.connectedComponentsWithStats(solid); keep=np.zeros(n_,bool)
            for i in range(1,n_): m=lab==i; keep[i]=st[i,4]>60 and (m&~br).sum()>.45*st[i,4]
            big=cv2.dilate(keep[lab].astype(np.uint8),np.ones((9,9)))>0; fine=(cv2.dilate(keep[lab].astype(np.uint8),np.ones((75,75)))>0)&(np.arange(512)[:,None]<s.q[v][4]+(1.8 if name in FADED else -.15)*s.q[v][2])&(np.abs(np.arange(512)[None]-s.q[v][3])<(9 if name in FADED else 2.2)*s.q[v][2]) if v in('front','three') or name in FADED else big; a=a*(big|(fine&(a>.12))); a=np.where(br&(np.abs(cv2.GaussianBlur(ld,(0,0),1)-cv2.GaussianBlur(lum(under),(0,0),1))<26),0,a); s.hair[v]=a; s.im[v]=d; s.red[v]=red*big; s.body[v]=lens.person(under)>0; print('SLIP',name,v,'agree',round(float(r),3),'moved',M[:,2].round(1),flush=True) if abs(M[:,2]).max()>2 else None
        s.scale=np.mean([s.q[v][2] for v in('front','left','right','back')])
    def veil_at(s,V):
        """Where the front cell alone knows the hair: over the forehead, close to the skin."""
        d,_=s.tree.query(V); return S(.75,.35,d)*(V[:,1]<.9)*S(2.,1.5,np.abs(V[:,0]))*S(-1.,-.6,V[:,2])*S(3.2,2.6,V[:,2])
    def allow(s,X,tied=False):
        """How deep points lie inside what every cell allows, in halves of the way between the eyes."""
        out=np.full(len(X),9.,np.float32); tree=cKDTree(s.P); dn,i=tree.query(X,workers=4); Q=s.P[s.F]; N=np.zeros_like(s.P); fn=np.cross(Q[:,1]-Q[:,0],Q[:,2]-Q[:,0]); [np.add.at(N,s.F[:,j],fn) for j in range(3)]; N=unit(N); s.N=N; s.tree=tree; out_=((X-s.P[i])*N[i]).sum(1); skin=np.where(abs(out_)>dn*.3,np.sign(out_)*dn,out_); s.skin=skin; loose=.05+.10*np.exp(-(np.maximum(skin,0)/.18)**2)
        raw={}
        for v in VIEWS:
            q=s.q[v]; D,W,f,B=splat(s.P,s.F,q); D=cv2.morphologyEx(D,cv2.MORPH_CLOSE,np.ones((3,3))); hair=cv2.morphologyEx((s.hair[v]>(.15 if s.name in FADED else .45)).astype(np.uint8),cv2.MORPH_CLOSE,np.ones((5,5)))>0; hair|=(cv2.morphologyEx(cv2.GaussianBlur((s.hair[v]>.16).astype(np.float32),(0,0),2),cv2.MORPH_CLOSE,cv2.getStructuringElement(2,(31,31)))>.2)&(np.arange(512)[:,None]<q[4]) if v in('front','three','top') else False;   # a thin fringe is a sheet whose picture lets the skin through
            xy,z=lens.project(X,q); px=q[2]*lens.FAR/(lens.FAR-z); d=pick(gaussian_filter(sdf(hair),.8),xy)/px; raw[v]=np.where(xy[:,1]>508,-9,d); body=pick(s.body[v].astype(np.float32),xy)>.5; dep=pick(D,xy,0); behind=np.where(dep>-900,dep-z,-9); d=np.where(body&(behind>.04),np.maximum(d,np.minimum(behind-.04,.6)),d); d=np.where(xy[:,1]>508,9,d); tol=loose+(.08 if v=='top' else 0)+(.25*S(.5,.8,skin) if tied and v in('top','three') else 9*S(.4,.6,skin) if tied and v=='right' and s.name!='f_twins' else 0); out=np.minimum(out,d+tol)   # the two sides draw a knot or a plait in two places: the left one counts
            if v=='three':   # the other half of the head is taken for much the same from this side
                Xm=X*[-1,1,1]; xy,z=lens.project(Xm,q); d2=pick(gaussian_filter(sdf(hair),.8),xy)/px; body=pick(s.body[v].astype(np.float32),xy)>.5; behind=pick(D,xy,0)-z; d2=np.where(body&(behind>.04),np.maximum(d2,np.minimum(behind-.04,.6)),d2); out=np.minimum(out,np.where(xy[:,1]>508,9,d2+tol+.28))
        s.raw=raw; s.ny=ny=N[i][:,1]; seen=np.maximum(np.where(ny<.35,raw['front'],-9),np.where(ny>-.35,raw['back'],-9)); out=np.minimum(out,seen+.06+9*S(-2.7,-2.1,X[:,2]))   # on shoulders and chest only what is drawn there counts
        s.drape=np.minimum(seen+.04,np.where((X[:,2]<-3.4)&(skin>-.6),.75-skin,-9))   # what lies on the shirt lies as it is drawn from the front or from behind, whatever the sides say
        side=np.full(len(X),-9.)
        for v in('left','right'): c=lens.axes(s.q[v][0],0)[0]; side=np.maximum(side,np.where((N[i]@c)>.45,raw[v],-9))
        s.temple=np.minimum(np.minimum(side,.2-skin),np.minimum((1.6-X[:,1])*.6,(X[:,2]+.9)*.6))   # it thins out, for where it broke off a ledge stayed
        s.veil=np.minimum(np.minimum(raw['front']+.03,.2-skin),np.minimum(np.minimum((.95-X[:,1])*.6,(X[:,2]+1.2)*.6),(1.85-np.abs(X[:,0]))*.6)); return out   # hair over the forehead lies close to it, however little of it the other cells show
def nets(G,lo,h):
    """The surface where a field on a grid passes zero, as four-cornered faces with points in between (surface nets)."""
    s=G>0; e=[]; c=np.zeros((*[n-1 for n in G.shape],3)); k=np.zeros([n-1 for n in G.shape])
    for ax in range(3):
        o=[a for a in range(3) if a!=ax]
        for i in(0,1):
            for j in(0,1):
                a=[slice(None,-1)]*3; a[o[0]]=slice(i,G.shape[o[0]]-1+i); a[o[1]]=slice(j,G.shape[o[1]]-1+j); b=list(a); a[ax]=slice(0,-1); b[ax]=slice(1,None); g0,g1=G[tuple(a)],G[tuple(b)]; x=(g0>0)!=(g1>0); t=np.where(x,g0/np.where(x,g0-g1,1),0); c[...,ax]+=np.where(x,t,0); c[...,o[0]]+=x*i; c[...,o[1]]+=x*j; k+=x
    on=k>0; idx=np.full(on.shape,-1); idx[on]=np.arange(on.sum()); V=(np.argwhere(on)+c[on]/k[on][:,None])*h+lo; F=[]
    for ax in range(3):
        o=[(ax+1)%3,(ax+2)%3]; a=[slice(1,-1)]*3; a[ax]=slice(0,-1); b=[slice(1,-1)]*3; b[ax]=slice(1,None); x=np.argwhere(s[tuple(a)]!=s[tuple(b)]); x=x+np.array([0 if i==ax else 1 for i in range(3)]); p=s[tuple(x.T)]; u=np.eye(3,dtype=int); f=np.stack([idx[tuple((x-u[o[0]]*i-u[o[1]]*j).T)] for i,j in((0,0),(1,0),(1,1),(0,1))],1); f=np.where(p[:,None],f,f[:,::-1]); F.append(f)
    return V,np.concatenate(F)
def normals(V,F): N=np.zeros_like(V); T=V[F]; n=np.cross(T[:,2]-T[:,0],T[:,3]-T[:,1]) if F.shape[1]==4 else np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]); [np.add.at(N,F[:,j],n) for j in range(F.shape[1])]; return unit(N)
def tris(F): return np.concatenate([F[:,[0,1,2]],F[:,[0,2,3]]])
def wig(name,h=.2):
    s=Sheet(name); lo=np.array([-5.2,-3.4,-11.5 if name in WIDE else -7.2]); hi=np.array([5.2,8.2,6.4]); n=((hi-lo)/h).astype(int)+1; g=np.stack(np.meshgrid(*[np.arange(k)*h for k in n],indexing='ij'),-1).reshape(-1,3)+lo; G=s.allow(g,name in TIED).reshape(n); skin=s.skin.reshape(n); G=np.clip(G,-1.2,1.2); hug=S(.95,.55,skin) if name in TIED else 1.
    # six outlines leave upright edges behind the ears, where none of them looks: hair on a head is round there
    if name in TIED:
        if name!='f_eonjun': knot=(g[:,2]<-1.2)|((abs(g[:,0])<1.1)&((g[:,2]>3.1)|(g[:,1]>3.2)) if name!='f_twins' else False); G=np.minimum(G,np.where(knot,9,.36-s.skin).reshape(n))
    else:
        x,y,z=[np.arange(k)*h+l for k,l in zip(n,lo)]; on=G>0; y0=2.4; back=y>y0
        for k in range(n[2]):
            if z[k]<-4.2 or not on[:,back,k].any(): continue
            wx=np.abs(x[on[:,back,k].any(1)]).max()+.1; by=y[on[:,:,k].any(0)].max()-y0+.1; t=float(S(-2.6,-4.2,z[k])); p_=2.15+3*t; rho=((np.abs(x)[:,None]/wx)**p_+(np.maximum(y-y0,0)[None]/by)**p_)**(1/p_); G[:,:,k]=np.minimum(G[:,:,k],np.where(back[None]&(skin[:,:,k]>.3),(1-rho)*min(wx,by),9))
    if name in TIED: G+=np.where((g[:,2]<-2.2).reshape(n)&(G>-.3),.10,0)   # a plait is thin: evening it out would shrink it
    G=gaussian_filter(G,.75 if name in TIED or name in WIDE else 1.05)+(.03 if name in TIED else .07); G=np.maximum(G,s.veil.reshape(n)); G=np.maximum(G,s.temple.reshape(n))
    if name in LOCKS:
        # hair in front of the shoulders is one sheet: from beside the neck forwards over the chest, cut out by the front cell alone; behind it only the back counts
        y=np.arange(n[1])*h+lo[1]; z=np.arange(n[2])*h+lo[2]; inside=skin<0; yb=np.where(inside.any(1),y[inside.argmax(1)],9.)+9*S(-4.6,-3.8,z)[None]
        # how far forward it hangs at each height is what the side cell shows
        L=np.maximum(s.raw['left'],s.raw['right']).reshape(n)[(n[0]-1)//2+9]>0; f0=np.where(L.any(0),y[L.argmax(0)],np.nan); k=np.nonzero(~np.isnan(f0))[0]; f0=gaussian_filter(np.interp(np.arange(n[2]),k,f0[k]),2.); yc=np.minimum(f0[None]+.45,yb-.42); yc=gaussian_filter(yc,(1.5,2)); yc=np.minimum(yc,yb-.36); at=np.abs(y[None,:,None]-yc[:,None,:]); t=S(-2.2,-3.,z)[None,None]
        lock=np.minimum(s.raw['front'].reshape(n)-.03,.46-at); lock=np.where(z[None,None]<-2.2,lock,-9); behind=np.minimum(np.minimum(G,y[None,:,None]-(yc[:,None,:]+.1)),np.where(skin<.45,np.where(z[None,None]<-3.2,-.3,9),9)); behind=np.maximum(behind,np.where((y[None,:,None]>2.2)&(s.ny.reshape(n)>.4),s.drape.reshape(n),-9)); G=np.maximum(np.where(t>0,G*(1-t)+behind*t,G),gaussian_filter(np.maximum(lock,-1.2),.6))
    elif name in WIDE: G=np.maximum(G,gaussian_filter(np.maximum(s.drape.reshape(n),-1.2),.6))
    low=min(-(np.nonzero((s.hair[v]>.5).sum(1)>3)[0].max()-s.q[v][4])/s.q[v][2] for v in('front','left','right','back')); G[:,:,:max(0,int((low-.1-lo[2])/h))]=-1; G[[0,-1]]=-1; G[:,[0,-1]]=-1; G[:,:,-1]=-1; G[:,:,0]=-1
    V,F=nets(G,lo,h); f_=lambda X:map_coordinates(G,((X-lo)/h).T,order=1,mode='nearest')
    # even out the steps of the grid, then back onto the surface
    E=np.unique(np.sort(np.concatenate([F[:,[i,(i+1)%4]] for i in range(4)]),1),axis=0); deg=np.bincount(E.ravel(),minlength=len(V))[:,None]
    def smooth(A,k=.5): B=np.zeros_like(A); np.add.at(B,E[:,0],A[E[:,1]]); np.add.at(B,E[:,1],A[E[:,0]]); return A+(B/np.maximum(deg,1)-A)*k
    for _ in range(3): V=smooth(smooth(V,.55),-.5)
    N=normals(V,F); inn=f_(V-N*.12)-f_(V+N*.12); 
    if np.median(inn)<0: F=F[:,::-1]; N=-N
    T=tris(F); see={}; w=np.zeros((len(V),len(VIEWS))); face_=np.zeros(len(V))
    for i,v in enumerate(VIEWS):
        q=s.q[v]; D,_,_,_=splat(V,T,q); D=cv2.dilate(cv2.morphologyEx(D,cv2.MORPH_CLOSE,np.ones((3,3))),np.ones((3,3))); xy,z=lens.project(V,q); c,_,_=lens.axes(q[0],q[1]); eye=unit(lens.MID+c*lens.FAR-V); sq=(N*eye).sum(1); face_=np.maximum(face_,sq*(1-S(.12,.4,pick(D,xy,0)-z))); vis=1-S(.12,.4,pick(D,xy,0)-z); see[v]=(xy,z); w[:,i]=np.clip(sq,0,1)**5*vis*(xy[:,1]<509)*(1 if v!='top' else .75)*(1 if v!='three' else .55)
    fw=w[T].sum(1)
    for _ in range(2): w=smooth(w,.6)
    if name in TIED: w[:,2]*=1-.9*S(.4,.7,s.tree.query(V)[0])
    vl=np.clip(s.veil_at(V),0,1); w[:,0]+=vl*w[:,0]*8; hl=S(.7,.4,s.tree.query(V)[0])*S(-1.5,-.5,V[:,2])*S(1.9,1.4,V[:,1]); at_=S(1.35,1.75,np.abs(V[:,0])); w[:,0]*=1-.97*hl*at_; w[:,3]*=1-.95*hl; w[:,5]*=1-.95*hl; w[:,1]*=1-.97*hl*(1-at_); w[:,2]*=1-.97*hl*(1-at_)   # the hairline is drawn by one cell at each place: the front one over the forehead, the side one at the temple
    eye=unit(lens.MID+lens.axes(s.q['front'][0],s.q['front'][1])[0]*lens.FAR-V); D,_,_,_=splat(V,T,s.q['front']); D=cv2.dilate(cv2.morphologyEx(D,cv2.MORPH_CLOSE,np.ones((3,3))),np.ones((3,3))); xy,z=see['front']; sf=S(.28,.42,(N*eye).sum(1))*(1-S(.12,.4,pick(D,xy,0)-z))*S(2.3,1.5,V[:,1])*S(-3.,-1.6,V[:,2])*S(3.9,3.3,V[:,2])
    if name in BARE|FADED: sf*=0
    for _ in range(4): sf=smooth(sf[:,None],.6)[:,0]
    w[:,0]=np.maximum(w[:,0],sf*w.sum(1)*6)
    lone=w.max(1)<.004; W=w/np.maximum(w.sum(1,keepdims=True),1e-9)
    # paint: every spot of every cell takes the mix of all cells that see it, so neighbours painted from different cells agree
    A={v:np.dstack([cv2.cvtColor(s.im[v],cv2.COLOR_BGR2GRAY).astype(np.float32),s.hair[v],s.red[v]]) for v in VIEWS}
    for v in VIEWS:   # beyond the hair its own colour goes on, for pixels that slip past the edge
        m=(s.hair[v]>.97)&((A[v][...,0]<62)|(cv2.erode((s.hair[v]>.9).astype(np.uint8),np.ones((7,7)))>0)); lab=cv2.distanceTransformWithLabels(1-m.astype(np.uint8),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL)[1]; ys,xs=np.nonzero(m); lut=np.zeros(lab.max()+1,int); lut[lab[ys,xs]]=np.arange(len(ys)); j=lut[lab]; A[v][...,0]=np.where(m,A[v][...,0],cv2.GaussianBlur(A[v][...,0][ys[j],xs[j]],(0,0),1.2))
    edge={v:gaussian_filter(sdf(s.hair[v]>(.3 if name not in TIED and v in('left','right') or v=='front' and s.sex=='f' else .5),40),1.) for v in VIEWS}
    base={v:np.dstack([cv2.GaussianBlur(A[v][...,0],(0,0),9)]) for v in VIEWS}; out=np.zeros((1024,1536,3),np.float32); held={}; body_=np.median(np.concatenate([A[v][...,0][s.hair[v]>.9] for v in VIEWS]))*.8
    for v in VIEWS:
        q=s.q[v]; D,Wp,f,B=splat(V,T,q,per=3); x,y=lens.CELLS[v]; hit=Wp>=0; ff=f[Wp[hit]]; bb=B[Wp[hit]]; p=(V[T[ff]]*bb[...,None]).sum(1); ww=(w[T[ff]]*bb[...,None]).sum(1)+1e-9; sharp=ww**3; sharp/=sharp.sum(1,keepdims=True); soft=ww/ww.sum(1,keepdims=True); hi_=np.zeros(len(p)); lo_=np.zeros(len(p)); al=np.zeros(len(p)); rd=np.zeros(len(p))
        for i,u in enumerate(VIEWS): xy,_=lens.project(p,s.q[u]); b=pick(base[u],xy) if base[u].ndim==2 else pick(base[u][...,0],xy); hi_+=sharp[:,i]*(pick(A[u][...,0],xy)-b); lo_+=soft[:,i]*b; a_=pick(A[u][...,1],xy); al=np.maximum(al,np.where(sharp[:,i]>.12*sharp.max(1),a_,0)); rd+=sharp[:,i]*pick(A[u][...,2],xy)
        dark=(w[T[ff]]*bb[...,None]).sum((1,2))<.006; hi_[dark]=0; lo_[dark]=body_; al[dark]=1   # what no cell sees is plain hair
        gz=(face_[T[ff]]*bb).sum(1); al=np.maximum(al,S(.62,.5,gz)*(p[:,2]>.8))   # on the crown the edge of one cell is the middle of the hair
        # near the face a spot is hair if the cell that looks at it says so: the front one for what faces forward, the side one for what faces sideways
        nn=(N[T[ff]]*bb[...,None]).sum(1); c_=[lens.axes(s.q[u][0],0)[0] for u in('front','left','right')]; e_=[pick(edge[u],lens.project(p,s.q[u])[0])/s.q[u][2] for u in('front','left','right')]; left=p@c_[1]>0; wf=S(.1,.6,nn@c_[0])+1e-3; ws=S(.1,.6,np.where(left,nn@c_[1],nn@c_[2]))+1e-3; mix=(e_[0]*wf+np.where(left,e_[1],e_[2])*ws)/(wf+ws); band=(p[:,1]<1.7)&(p[:,2]>-1.)&(p[:,2]<2.5)&(np.abs(p[:,0])>1.)&~dark&(name not in FADED); al=np.where(band,S(-.1,.06,mix) if name in TIED else S(-.05,.04,mix),al)
        front=(sf[T[ff]]*bb).sum(1)   # what the front cell sees is just as it draws it
        al=np.where((p[:,2]>(2.5 if name in BARE|FADED else 3.1))&((name not in PARTED)|(np.abs(p[:,0])>.3)),1,al)
        cell=A[v].copy(); cell[hit]=np.stack([hi_+lo_,al,rd],1); fill=(cv2.dilate(hit.astype(np.uint8),np.ones((3,3)))>0)&~hit; bl=cv2.blur(cell*hit[...,None],(5,5))/np.maximum(cv2.blur(hit.astype(np.float32),(5,5)),1e-3)[...,None]; cell[fill]=bl[fill]
        if True:   # small gaps with hair all round are where two cells do not agree, not skin
            z_=np.full((512,512),-9.); z_[hit]=p[:,2]; gap=((cell[...,1]<.55)&((hit|fill))).astype(np.uint8); n_,lb,st,_=cv2.connectedComponentsWithStats(gap,connectivity=4); hairy=((cell[...,1]>=.55)&(hit|fill)); ring=lambda m:cv2.dilate(m.astype(np.uint8),np.ones((3,3)))>0
            for i in range(1,n_):
                if st[i,4]>900: continue
                m=lb==i; e=ring(m)&~m
                if hairy[e].mean()>.9 and (name not in PARTED or np.median(z_[m])<0) and np.median(z_[m])>(1.5 if v in('front','three') else -9): cell[m,1]=1
        if front.max()>0: fa=pick(np.maximum(s.hair['front']**(.7 if name in WISPY else 1.15),1-cv2.dilate(s.body['front'].astype(np.float32),np.ones((5,5)))),lens.project(p,s.q['front'])[0]); cell[hit,1]=front*fa+(1-front)*cell[hit,1]
        if name not in FADED:   # nor are thin slits beside the fringe, where the front and the side do not quite meet
            fr=np.zeros((512,512),bool); fr[hit]=((p[:,1]<1.2)&(np.abs(p[:,0])<1.35))|((name in PARTED)&(np.abs(p[:,0])<.35))|((front>.4)&(np.abs(p[:,0])<1.8)); al_=cv2.morphologyEx(cell[...,1].astype(np.float32),cv2.MORPH_CLOSE,cv2.getStructuringElement(2,(17,17))); go=(hit|fill)&~fr; cell[go,1]=np.maximum(cell[go,1],S(.5,.8,al_[go]))
        held[v]=(hit,ff,bb,fill)
        out[y:y+512,x:x+512]=cell
    if name in CURTAIN|{'f_long','f_twins','f_ponytail'}:   # where hair ends beside the face is settled once on the shape itself, not in each cell apart: one clean edge, no scraps, no holes
        from scipy.sparse import coo_matrix as coo; from scipy.sparse.csgraph import connected_components as parts
        ws_=w**2+1e-9; av=sum(ws_[:,i]*pick(cv2.GaussianBlur(out[lens.CELLS[v][1]:lens.CELLS[v][1]+512,lens.CELLS[v][0]:lens.CELLS[v][0]+512,1],(0,0),1.5),np.clip(see[v][0],0,511)) for i,v in enumerate(VIEWS))/ws_.sum(1); av[lone]=1
        for _ in range(5): av=smooth(av[:,None],.7)[:,0]
        for side in (False,True):   # first the scraps go, then the holes are closed
            on=(av>.5)!=side; e=E[on[E[:,0]]&on[E[:,1]]]; n_,lb=parts(coo((np.ones(len(e)),(e[:,0],e[:,1])),shape=(len(V),)*2),directed=False); small=on&(np.bincount(lb,minlength=n_)[lb]<150); av[small]=float(side)
        for _ in range(3): av=smooth(av[:,None],.6)[:,0]
        # the inner side of a lock ends where its outer side does, or it shows beyond the edge as shards
        hit,ff,bb,_=held['front']; fr=np.full((512,512),1.,np.float32); fr[hit]=(av[T[ff]]*bb).sum(1); Df,_,_,_=splat(V,T,s.q['front']); xy,z=see['front']; deep=pick(Df,xy,0)-z; inner=(deep>.06)&(deep<1.3)&(V[:,1]<2.1)&(V[:,2]>-1.8)&(V[:,2]<2.9); av=np.where(inner,np.minimum(av,pick(cv2.erode(fr,np.ones((5,5))),xy)),av)
        t_=(np.ones(len(V)) if name in CURTAIN else S(1.2,1.5,np.abs(V[:,0])))*S(3.6,3.2,V[:,1])
        for v in VIEWS:
            hit,ff,bb,fill=held[v]; x,y=lens.CELLS[v]; c=out[y:y+512,x:x+512,1]; pp=(V[T[ff]]*bb[...,None]).sum(1); u_=(np.arctan2(pp[:,0],1.2-pp[:,1])*2.2+20)/.02; cut=.40*np.interp(u_,np.arange(len(TIPS)),TIPS)*S(-1.9,-1.2,pp[:,2])*S(2.4,1.6,pp[:,2])*S(2.3,1.6,pp[:,1]); a_=S(.42+cut,.58+cut,(av[T[ff]]*bb).sum(1)); k_=(t_[T[ff]]*bb).sum(1); c[hit]=c[hit]*(1-k_)+a_*k_; on=hit.astype(np.float32); c[fill]=(cv2.blur(c*on,(5,5))/np.maximum(cv2.blur(on,(5,5)),1e-3))[fill]
        rim=(av[T].min(1)<.97)&(V[T].mean(1)[:,1]<2.4)&(V[T].mean(1)[:,2]>-1.6)&(V[T].mean(1)[:,2]<3.4); fw[rim]*=[dict(front=30.,left=4.,right=4.).get(v,.05) for v in VIEWS]   # that edge is painted by one cell as far as it goes: at every change from one to the next a jag was left
    for v in VIEWS:   # and no pinholes: a gap of a few spots with hair all round is a fault of the drawing
        hit,ff,bb,fill=held[v]; x,y=lens.CELLS[v]; c=out[y:y+512,x:x+512,1]; on=hit|fill; z_=np.full((512,512),-9.); z_[hit]=(V[T[ff]]*bb[...,None]).sum(1)[:,2]; n_,lb,st,_=cv2.connectedComponentsWithStats(((c<.6)&on).astype(np.uint8),connectivity=8)
        for i in range(1,n_):
            if st[i,4]>260 or name in FADED: continue
            m=lb==i; e=(cv2.dilate(m.astype(np.uint8),np.ones((3,3)))>0)&~m
            if ((c[e]>=.6)&on[e]).mean()>.88 and (v!='front' or np.median(z_[m])>1.6) and (name not in PARTED or v in('left','right')): c[m]=1
    best=fw.argmax(1); near=np.array([lens.axes(s.q[v][0],s.q[v][1])[0] for v in VIEWS]); fn=unit(np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]])); blind=fw.max(1)<.004; best=np.where(blind,(fn@near.T).argmax(1),best); uv=np.zeros((len(T),3,2)); al=np.zeros((len(T),3))
    for i,v in enumerate(VIEWS): m=best==i; xy=see[v][0][T[m]]; uv[m]=xy+np.array(lens.CELLS[v]); al[m]=pick(cv2.dilate(out[lens.CELLS[v][1]:lens.CELLS[v][1]+512,lens.CELLS[v][0]:lens.CELLS[v][0]+512,1],np.ones((9,9))),np.clip(xy,0,511))
    m3=V[T].mean(1); thin=sf[T].min(1)>.4; keep=(al.max(1)>np.where(thin|(name in FADED),.08,.3))&~((m3[:,2]<-2.)&(np.abs(m3[:,0])<1.3)&(m3[:,1]<1.2))&~(blind&(s.tree.query(V[T].mean(1))[0]<.25))
    # the side of a lock that lies towards the face is left out: the outer side is drawn from both sides, and the inner one showed beyond its edge as shards
    dn_,at_=s.tree.query(m3); keep&=~(((fn*s.N[at_]).sum(1)<-.1)&(fn@near[VIEWS.index('front')]<0)&(dn_<1.2)&(m3[:,1]<2.3)&(m3[:,2]>-1.8)&(m3[:,2]<3.2)&(name not in TIED|{'m_comma','f_bob'}))
    # scraps that hang on nothing are taken away
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    mid=uv.mean(1); m=keep&((pick(out[...,1],mid)>(.1 if name in FADED else .4))|(thin&(pick(cv2.blur(out[...,1],(9,9)),mid)>.1))|blind); t=T[m]; nc,lb=connected_components(coo_matrix((np.ones(len(t)*2),(np.r_[t[:,0],t[:,1]],np.r_[t[:,1],t[:,2]])),shape=(len(V),)*2),directed=False); big=np.bincount(lb[t[:,0]],minlength=nc)>=max(60,.02*len(t)); keep&=big[lb[T]].any(1)
    print('WIG',name,'points',len(V),'faces',len(T),'->',int(keep.sum()),'unseen',int((blind&keep).sum()),flush=True)
    os.makedirs('.scratch/wigs',exist_ok=True); np.savez(f'.scratch/wigs/{name}.npz',V=V,T=T[keep],uv=uv[keep],shade=np.where(blind[keep],.75,1),q=np.array([s.q[v] for v in VIEWS])); cv2.imwrite(f'.scratch/wigs/{name}.png',np.dstack([out[...,0],out[...,2]*255,out[...,0],out[...,1]*255]).clip(0,255).astype(np.uint8)); return s
if __name__=='__main__':
    for n in sys.argv[1:]: wig(n)
