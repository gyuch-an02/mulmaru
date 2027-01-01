"""Grows moustaches and beards on the head of the man: strips with a few dozen hairs painted on each, rooted in the skin and hanging down.
`grow(name)` gives places in head units, corners, uv in the picture and the picture itself; comb.py puts them on the body like the hair."""
import os,numpy as np,cv2
from scipy.spatial import cKDTree
S=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); W_,H_,N_=128,384,6
def picture(rng):
    """Six strips side by side: hairs close at the root, each with its own bend and length."""
    k=3; out=np.zeros((H_,W_*N_,4),np.uint8)
    for c in range(N_):
        a=np.zeros((H_*k,W_*k),np.uint8); L=np.full((H_*k,W_*k),128,np.uint8)
        for _ in range(15):
            x=rng.uniform(.1,.9); to=.5+(x-.5)*rng.uniform(.25,1.05)+rng.normal(0,.05); long=rng.uniform(.45,1)**.7; b=rng.normal(0,.05); t=np.linspace(0,1,24); X=(x+(to-x)*t**1.5+b*np.sin(t*np.pi*rng.uniform(1,1.8)))*W_*k; Y=t*long*(H_-6)*k; g=int(rng.uniform(70,205))
            for i in range(23): w=max(1,int(round(k*(4.2-3.*t[i])))); p,q=(int(X[i]),int(Y[i])),(int(X[i+1]),int(Y[i+1])); cv2.line(a,p,q,255,w,cv2.LINE_AA); cv2.line(L,p,q,g,w+k*2)
        out[:,c*W_:(c+1)*W_,0]=cv2.resize(L,(W_,H_),interpolation=cv2.INTER_AREA); out[:,c*W_:(c+1)*W_,3]=cv2.resize(a,(W_,H_),interpolation=cv2.INTER_AREA)
    out[...,3]=(out[...,3]*S(0,40,np.arange(H_))[:,None]).astype(np.uint8); return out   # they come out of the skin softly
def grow(name,seed=7):
    Z=np.load(os.path.join(os.path.dirname(os.path.abspath(__file__)),'faces/m_skin.npz')); P,F=Z['P'].astype(float),Z['F']; rng=np.random.default_rng(seed); fn=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]); area=np.linalg.norm(fn,axis=1)/2; vn=np.zeros_like(P); [np.add.at(vn,F[:,i],fn) for i in range(3)]; vn/=np.maximum(np.linalg.norm(vn,axis=1,keepdims=True),1e-9); tr=cKDTree(P)
    lip=lambda p:S(-1.66,-1.78,p[:,2])*S(-2.36,-2.12,p[:,2])*S(1.22,.95,abs(p[:,0]))*S(-.25,-.4,p[:,1])*np.where(abs(p[:,0])<.86,S(-2.0,-1.9,p[:,2]),1)*(1-.6*S(.12,.04,abs(p[:,0])))
    chin=lambda p:np.maximum(S(-2.72,-2.84,p[:,2])*S(1.0,.62,abs(p[:,0])),S(-2.5,-2.56,p[:,2])*S(.3,.16,abs(p[:,0])))*S(.35,.0,p[:,1])*S(-3.75,-3.35,p[:,2])
    jaw=lambda p:S(.75,1.,abs(p[:,0]))*S(1.75,1.35,p[:,1])*S(.12,-.28,p[:,2]+2.62-.62*(p[:,1]+.1))*S(-3.75,-3.4,p[:,2])*S(-1.6,-1.9,p[:,2])
    # where, how many, how long (head units, one is 29 mm), how far the wind of growth goes outwards, how stiff
    SETS=dict(short=[(lip,520,(.12,.3),'lip'),(chin,800,(.14,.34),'chin'),(jaw,900,(.12,.26),'jaw')],lip=[(lip,210,(.35,.8),'lip')],chin=[(chin,300,(.6,1.6),'chin')],full=[(lip,230,(.4,1.05),'lip'),(chin,340,(.8,2.5),'chin'),(jaw,300,(.3,.8),'jaw')]); V=[];T=[];UV=[]
    for where,many,(lo,hi),kind in SETS[name.split('_')[1]]:
        c=P[F].mean(1); w=area*(c[:,2]<-1.2)*(c[:,2]>-4)*(c[:,1]<2.2); f=rng.choice(len(F),many*60,p=w/w.sum()); r=rng.dirichlet((1,1,1),len(f)); p=(P[F[f]]*r[...,None]).sum(1); k=rng.random(len(p))<where(p); assert k.sum()>=many,(name,k.sum()); p=p[k][:many]; n=vn[F[f]][k][:many].mean(1); n/=np.linalg.norm(n,axis=1,keepdims=True); m=len(p); s=np.sign(p[:,0]+1e-6)
        long=rng.uniform(lo,hi,m)*(1 if kind!='chin' else 1-.45*S(.2,.9,abs(p[:,0]))); out=np.minimum(abs(p[:,0])/.9,1)
        if kind=='lip': d=np.stack([s*(.35+.9*out),-.12+0*s,-.75+0*s],1); fall=.10; lift=.30
        elif kind=='chin': d=np.stack([-p[:,0]*.25,-.25+0*s,-1+0*s],1); fall=.16; lift=.42
        else: d=np.stack([-s*.10,-.35+0*s,-1+0*s],1); fall=.12; lift=.28
        d+=rng.normal(0,.13,d.shape); d-=n*(d*n).sum(1,keepdims=True); d/=np.linalg.norm(d,axis=1,keepdims=True); d+=n*lift; q=p-n*.03; side=np.cross(d,n)+n*rng.normal(0,.28,(m,1)); side/=np.linalg.norm(side,axis=1,keepdims=True); fine='short' in name; wide=rng.uniform(.05,.10,m)*(.3 if fine else 1); cell=rng.integers(0,N_,m); flip=rng.random(m)<.5; K=3 if fine else 6; at=len(V) and sum(map(len,V)); rows=[]
        for i in range(K):
            t=i/(K-1); b=side*(wide*(.55+.45*min(1,t*5))*(1-.45*t))[:,None]; rows.append(np.stack([q-b,q+b],1)); u=np.stack([cell+.04,cell+.96],1)*W_; u=np.where(flip[:,None],u[:,::-1],u); UV.append(np.stack([u,np.full_like(u,4+t*(H_-8))],2).reshape(-1,2))
            d/=np.linalg.norm(d,axis=1,keepdims=True); q=q+d*(long/(K-1))[:,None]; d=d+[0,0,-fall*2]; e,j=tr.query(q); o=((q-P[j])*vn[j]).sum(1); q=q+vn[j]*np.clip(.035+.05*t-o,0,.3)[:,None]*(e<.6)[:,None]   # it lies on the skin, never in it
        G=np.stack(rows); V.append(G.reshape(-1,3)); g=lambda i,j,e:at+(i*m+j)*2+e; i,j=np.meshgrid(np.arange(K-1),np.arange(m),indexing='ij'); i,j=i.ravel(),j.ravel(); t=np.r_[np.c_[g(i,j,0),g(i,j,1),g(i+1,j,1)],np.c_[g(i,j,0),g(i+1,j,1),g(i+1,j,0)]]; Q=G.reshape(-1,3); a,b_,c_=(Q[t[:,z]-at] for z in range(3)); fl=(np.cross(b_-a,c_-a)*n[np.r_[j,j]]).sum(1)<0; t[fl]=t[fl][:,::-1]; T.append(t)
    V,T,UV=np.concatenate(V),np.concatenate(T),np.concatenate(UV); return V,T,UV[T],picture(rng)
if __name__=='__main__':
    for n in ('beard_short','beard_lip','beard_chin','beard_full'): V,T,uv,im=grow(n); assert np.isfinite(V).all() and T.max()<len(V) and uv.min()>=0; print(n,len(V),len(T),V.min(0).round(2),V.max(0).round(2))
