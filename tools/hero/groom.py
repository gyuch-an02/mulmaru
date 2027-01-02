# Hair laid as games lay it: thin cards with hairs drawn on them, each rooted in the scalp and combed along the head, layer over layer.
#   python tools/hero/groom.py f_ponytail   ->  assets/models/hair/<name>.bin and .webp
# The carved hair of wig.py was one closed shell: no layers, no grain, no soft hairline. Here the order is that of hair artists: a dark scalp,
# dense cards that cover it, looser ones that break them up, a hairline of short fine hairs, single hairs that stand off. Every way a hair runs is
# a curve on the sphere of directions round the middle of the head, so nothing can sink into it.
import sys,os,json,numpy as np
from PIL import Image
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter,map_coordinates,maximum_filter
from scipy.interpolate import PchipInterpolator as Pi
import comb as C
from comb import S,JOINTS
unit=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-12)
SIZE=(1024,1024); CELL=128   # eight strips side by side, hair running down each
# ---- the picture -------------------------------------------------------------------------------------------------------------------------------------
# hairs on a strip, how thick (pixels), how far its edges are ragged, how they gather
KINDS=dict(full=(150,1.5,.10,.15),full2=(135,1.5,.14,.25),loose=(62,1.35,.22,.45),loose2=(44,1.3,.25,.55),few=(20,1.1,.3,.60),veil=(52,1.0,.2,.30),wisp=(6,1.25,.5,.3),solid=None)
def picture(seed=3):
    """The strips: red is the light of each hair, alpha what it covers. Above .5 closed, below drawn soft (`cloth` in hero.ts)."""
    W,H=SIZE; L=np.full((H,W),90.); A=np.zeros((H,W)); rng=np.random.default_rng(seed); v=np.linspace(0,1,H)
    for k,(name,q) in enumerate(KINDS.items()):
        x0=k*CELL
        if q is None: L[:,x0:x0+CELL]=30+6*gaussian_filter(rng.normal(size=(H,CELL)),(40,.7))*9; A[:,x0:x0+CELL]=1; continue
        n,thick,rag,gather=q; l=np.zeros((H,CELL)); a=np.zeros((H,CELL)); over=np.argsort(rng.random(n)); nt=max(2,n//14); tufts=rng.uniform(-.8,.8,nt)
        for i in range(n):
            u=rng.uniform(-1,1)*(1-rag*.3); t=tufts[np.abs(tufts-u).argmin()]; deep=i/n; x=u+(t-u)*gather*S(.1,1.,v)**1.2+.05*np.sin(v*rng.uniform(3,8)+rng.uniform(0,6))*(.3+v)+.012*np.sin(v*rng.uniform(14,26)+rng.uniform(0,6)); x=np.clip(x,-.97,.97)
            start=rng.uniform(0,.06)+.08*rng.random()**1.5; stop=rng.uniform(.30,1.) if name=='veil' else 1-rng.random()**1.8*(.34 if n>40 else .16); w=thick*rng.uniform(.75,1.25)*np.interp(v,[start,start+.06,stop-.3,stop],[.55,1,1,.35]); op=S(start,start+.03,v)*(1-S(stop-.10,stop,v)); tone=np.clip((66+62*deep)*(1+rng.normal(0,.16)),30,190)*(1+.10*np.sin(v*rng.uniform(5,12)+rng.uniform(0,6)))
            px=(x+1)/2*(CELL-1)
            for d in range(-3,4):
                xi=np.round(px).astype(int)+d; ok=(xi>=1)&(xi<CELL-1)&(op>0); g=np.exp(-((xi-px)/w)**2)*op; r=np.nonzero(ok)[0]; c=xi[ok]; gg=g[ok]; l[r,c]=l[r,c]*(1-gg)+tone[ok]*gg; a[r,c]=1-(1-a[r,c])*(1-gg)
        sparse=n<30 or name=='veil'; l=l*(.78 if sparse else 1.); near=gaussian_filter(a,1.2)+1e-4; l=np.where(a>.02,l/np.maximum(a,.02),gaussian_filter(l,1.2)/near); L[:,x0:x0+CELL]=np.clip(l,20,200); a=a*S(-.02,.13,v)[:,None]; o=np.clip(a,0,.985); A[:,x0:x0+CELL]=np.where(a>.004,.05+.45*(.5-np.sin(np.arcsin(1-2*o)/3)),0); A[:,x0:x0+CELL]=np.minimum(A[:,x0:x0+CELL],.49) if sparse else np.where(a>.9,np.maximum(A[:,x0:x0+CELL],S(.86,.97,a)),A[:,x0:x0+CELL])   # single hairs are only ever drawn soft: cut at one half they came out as dashes
    return L,A
# ---- the head ----------------------------------------------------------------------------------------------------------------------------------------
class Head:
    """The skull as a distance for each way out of its middle, without the ears."""
    def __init__(s,X,F,O):
        s.O=O; H=X[(X[:,1]>1.44)]; H=H[~((np.abs(H[:,0])>.0735)&(H[:,1]>1.53)&(H[:,1]<1.625)&(H[:,2]<.048)&(H[:,2]>-.03))]; D=H-O; r=np.linalg.norm(D,axis=1); t=cKDTree(D/r[:,None]); s.az=np.radians(np.arange(-180,181,3.)); s.el=np.radians(np.arange(-60,91,3.)); EL,AZ=np.meshgrid(s.el,s.az,indexing='ij'); d,i=t.query(s.way(AZ,EL).reshape(-1,3),k=12); w=1/(d+.02)**3; R=((r[i]*w).sum(1)/w.sum(1)).reshape(EL.shape); R[-1]=R[-1].mean(); s.R=gaussian_filter(R,(1.2,1.2),mode=('nearest','wrap'))
    def way(s,az,el): return np.stack([np.sin(az)*np.cos(el),np.sin(el),np.cos(az)*np.cos(el)],-1)
    def polar(s,d): d=unit(d); return np.arctan2(d[...,0],d[...,2]),np.arcsin(np.clip(d[...,1],-1,1))
    def far(s,d): az,el=s.polar(d); return map_coordinates(s.R,[(np.degrees(el)+60)/3,(np.degrees(az)+180)/3],order=1,mode='nearest')
    def out(s,d):
        """Which way the skin faces there; not the same as away from the middle."""
        d=unit(d); a=unit(np.cross(d,np.array([0,1.,.013]))); b=np.cross(d,a); e=.05; n=np.cross(s.at(d+a*e,0)-s.at(d-a*e,0),s.at(d+b*e,0)-s.at(d-b*e,0)); return unit(n*np.sign((n*d).sum(-1,keepdims=True)))
    def at(s,d,h): d=unit(d); return s.O+d*(s.far(d)+h)[...,None]
class Cards:
    """Strips gathered: corners, faces, place in the picture, which way out, how far along the tail, and for the fringe how far down and across."""
    def __init__(s): s.V=[];s.T=[];s.U=[];s.run=[];s.b=[];s.more=[];s.n=0
    def lay(s,P,out,wide,kind,v=(0,1),run=None,brow=None,flip=False):
        """One strip along the points `P`, its face to `out`, `wide` (half, at each point)."""
        J=len(P); tg=unit(np.gradient(P,axis=0)); across=unit(np.cross(tg,out)); w=np.broadcast_to(wide,(J,))[:,None]; Z=np.stack([P-across*w,P+across*w],1).reshape(-1,3); k=list(KINDS).index(kind); a=np.arange(J-1)*2; f=np.concatenate([np.stack([a,a+1,a+3],1),np.stack([a,a+3,a+2],1)]).reshape(2,-1,3).transpose(1,0,2).reshape(-1,3)
        x=np.array([k*CELL+2.,k*CELL+CELL-2.]); x=x[::-1] if flip else x; y=np.interp(np.linspace(0,1,J),[0,1],v)*(SIZE[1]-6)+3; uv=np.stack([np.tile(x,J),np.repeat(y,2)],1); nr=np.cross(Z[f[:,1]]-Z[f[:,0]],Z[f[:,2]]-Z[f[:,0]]); 
        if (nr*np.repeat(out[:-1],2,0)).sum()<0: f=f[:,::-1]
        s.V.append(Z); s.T.append(f+s.n); s.U.append(uv[f]); s.n+=len(Z); s.run.append(np.repeat(np.zeros(J) if run is None else run,2)); s.b.append(np.full((J*2,2),np.nan) if brow is None else np.repeat(brow,2,0))
        # what the two sliders of the fringe do at their upper end: every hair a fifth longer along its own way, and every strip half as wide again
        q=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]; q/=q[-1]; far=q*1.22; end=(P[-1]-P[-3])/(q[-1]-q[-3]); L=np.stack([np.interp(far,q,P[:,k]) for k in range(3)],1)+np.maximum(0,far-1)[:,None]*end-P
        s.more.append(np.zeros((J*2,6)) if brow is None else np.c_[np.repeat(L,2,0),np.stack([-across*w*.55,across*w*.55],1).reshape(-1,3)])
    def mesh(s,Z,f,uv,run=0.): s.V.append(Z); s.T.append(f+s.n); s.U.append(uv); s.n+=len(Z); s.run.append(np.broadcast_to(np.asarray(run,float),(len(Z),)).copy()); s.b.append(np.full((len(Z),2),np.nan)); s.more.append(np.zeros((len(Z),6)))
    def all(s): return np.concatenate(s.V),np.concatenate(s.T),np.concatenate(s.U),np.concatenate(s.run),np.concatenate(s.b)
def arc(a,c,b,t):
    """A bow on the sphere from `a` by way of `c` to `b`."""
    t=t[:,None]; return unit((1-t)**2*a+2*t*(1-t)*c+t*t*b)
# ---- the styles --------------------------------------------------------------------------------------------------------------------------------------
# The hairline, read off the reference sheet with its own cameras (right half; the left is its mirror): from the spot over the forehead where all hair parts, round the temple, before the ear, over and behind it, to the nape.
LINE=np.array([[0,1.6880,.1120],[-.0195,1.6850,.1110],[-.0400,1.6765,.1010],[-.0560,1.6630,.0915],[-.0660,1.6455,.0835],[-.0715,1.6280,.0755],[-.0727,1.6110,.0680],[-.0730,1.5950,.0610],[-.0735,1.5950,.0540],[-.0735,1.6030,.0440],[-.0734,1.6080,.0330],[-.0720,1.6020,.0250],[-.0690,1.5870,.0200],[-.0630,1.5640,.0170],[-.0540,1.5430,.0110],[-.0370,1.5290,.0010],[-.0180,1.5270,-.0060],[0,1.5260,-.0070]])
SPOT=np.array([0,1.6910,.1070]); TIE=np.array([0,1.7040,.0040])
def groom(name,skin,top):
    sex=name[0]; P,F,D=skin; X=P+sum(D[k] for k in C.WORN[sex]); c,R,off=C.place(sex,X); A=np.r_[X,top[0]+sum(top[2][k] for k in C.WORN[sex] if k in top[2])]; A=A[(A[:,1]>1.)&(np.abs(A[:,0])<.24)]; neck=off[1]-3.6*c
    O=np.array([0,1.612,.047]); H=Head(X,F,O); K=Cards(); rng=np.random.default_rng(11); tie=unit(TIE-O); spot=unit(SPOT-O)
    if name in COMBS: L_=LINE+np.r_[COMBS[name]['down'],np.zeros((len(LINE)-9,3))]; w=np.r_[0,np.cumsum(np.linalg.norm(np.diff(L_,axis=0),axis=1))]; w/=2*w[-1]; L_=Pi(w,L_,axis=0); swept(H,K,rng,A,neck,lambda u:unit(L_(u)-O),name); return done(name,K,X,D,c,off,neck,H,A)
    file=name; name=name.removesuffix('_swept')   # parted hair without its fringe
    if name not in PARTED: comb(H,K,rng,neck,(lambda at:bun(H,K,np.random.default_rng(5),A,neck,X,at)) if name=='f_bun' else None); return done(name,K,X,D,c,off,neck,H,A)
    LN=LINE+np.interp(np.arange(len(LINE)),np.arange(7),[*PARTED.get(name,dict(down=(.001,.009,.011,.007,.003,0))).get('down'),0])[:,None]*[0,-1.,.28]
    if file!=name: LN=LINE+np.r_[LOW,np.zeros((len(LINE)-9,3))]
    L=np.r_[LN,LN[-2:0:-1]*[-1,1,1]]; w=np.r_[0,np.cumsum(np.linalg.norm(np.diff(np.r_[L,L[:1]],axis=0),axis=1))]; w/=w[-1]; Lc=np.r_[L,L[:1]]; line=lambda u:unit(np.stack([np.interp(np.mod(u,1),w,gaussian_filter(Lc[:,k],.6,mode='wrap') if 0 else Lc[:,k]) for k in range(3)],-1)-O)
    high=PARTED.get(name,{}).get('high',0); puff=.0045 if name=='f_bun' else 0.
    def swell(d):   # how far the combed hair stands off the skull: most on top, little at the edge of the face
        az,el=H.polar(d); return (1. if file==name else (.60 if name=='f_long' else .78)+(.40 if name=='f_long' else .22)*S(.02,.40,np.abs(unit(d)[...,0])))*(.0012+high*S(np.radians(15),np.radians(78),H.polar(d)[1])+puff*S(np.radians(5),np.radians(35),H.polar(d)[1])+.0085*S(np.radians(25),np.radians(75),el)+.0030*S(1.4,2.4,np.abs(az))*S(np.radians(70),np.radians(20),el))
    burn=w[7]; edge=lambda p,inn=0.:unit(unit(line(p*burn))*(1-inn)+tie*inn)   # down the temple: 0 the spot, 1 before the ear (the right half)
    over=unit(np.array([-.0790,1.6330,.016])-O); cap=unit(tie+np.array([0,.5,.2]))
    def bow(r,c0,c3,t): t=t[:,None]; return unit((1-t)**3*r+3*t*(1-t)**2*c0+3*t*t*(1-t)*c3+t**3*tie)
    if name in PARTED: return parted(name,H,K,rng,A,neck,X,D,F,c,off,line,edge,swell,burn,file)
def sliders(name,V,H,A):
    "Two more shapes: `flat`, the crown pressed to the skull, and `grow`, hanging hair a third longer, lying on the back or the chest it then reaches."
    d=unit(V-H.O); h=np.linalg.norm(V-H.O,axis=1)-H.far(d); flat=-d*(.62*np.maximum(0,np.minimum(h,.03)-.0042)*S(1.60,1.66,V[:,1]))[:,None]; grow=np.zeros_like(V)
    low=V[:,1]<1.55; Q=V[low].copy(); y=Q[:,1]; Q[:,1]=y-(1.55-y)*.27; gx=np.round(Q[:,0]/.006).astype(int); gy=np.round(Q[:,1]/.006).astype(int); seen={}
    for i,(a,b) in enumerate(zip(gx,gy)):
        if (a,b) not in seen: k=(np.abs(A[:,0]-a*.006)<.014)&(np.abs(A[:,1]-b*.006)<.014); seen[a,b]=A[k][:,2].min() if k.any() else 9
        back=seen[a,b]
        if name.startswith(('f_long','f_ponytail')) and Q[i,2]<.0: Q[i,2]=min(Q[i,2],back-.010+.25*min(0,Q[i,2]-back))
    grow[low]=Q-V[low]; return dict(flat=flat,grow=grow)
def front(H,x,y,h=0.):
    "How far forward the skin lies at `x`, `y`, or what stands `h` off it."
    z=.12
    for _ in range(30): d=np.array([x,y,z])-H.O; r=float(H.far(unit(d)[None])[0])+h; z=H.O[2]+np.sqrt(max(1e-8,r*r-d[0]**2-d[1]**2))*.5+(z-H.O[2])*.5
    return z
def tucked(H,seam):
    "Presses the outer fringe onto the hair beneath it, given as many points of that hair."
    tree=cKDTree(seam)
    def tuck(p,q):
        distance,idx=tree.query(p); n=unit(p-H.O)
        height=((p-seam[idx])*n).sum(1)
        p-=n*(np.maximum(0,height+.0006)*S(.75,.86,q)*S(.010,.004,distance))[:,None]
    return tuck
def beside(H,y,z,h=0.):
    "How far out to the side the skin lies at `y`, `z`, or what stands `h` off it."
    x=.07
    for _ in range(30): d=np.array([x,y,z])-H.O; r=float(H.far(unit(d)[None])[0])+h; x=np.sqrt(max(1e-8,r*r-d[1]**2-d[2]**2))*.5+x*.5
    return x
# The locks between the fringe and the ear, by style: how many, the heights their tips end at, how many hang on past the jaw and how far down those go.
SIDE=dict(f_ponytail=(17,1.606,1.545,3,1.487),f_bun=(17,1.606,1.540,5,1.480),f_twins=(23,1.606,1.552,0,0),f_long=(23,1.606,1.556,0,0),f_bob=(10,1.615,1.580,0,0))
def falls(H,K,tuck,name,s):
    "From the side of the fringe down to the lobe: each lock begins under the last of the fringe, sweeps back over the temple and turns down before the ear, the longer the nearer to it."
    from scipy.interpolate import CubicSpline
    n,high,low,far,deep=SIDE[name]; edge=(lambda z:np.interp(z,[.055,.083,.103,.114,.124],[1.600,1.600,1.623,1.646,1.664])) if name in('f_ponytail','f_bun') else (lambda z:np.interp(z,[.061,.068,.0755,.0835,.0915,.101],[1.595,1.611,1.628,1.6455,1.663,1.6765])-.016); rand=np.random.default_rng(140+s).uniform
    # Read off the sheets from the side: down from the parting, a wide sweep back over the temple, then round and down before the ear, the last of it a little forward again. Near straight lines looked like spikes.
    Y=np.array([1.690,1.665,1.645,1.625,1.608,1.592,1.575,1.555,1.535,1.510,1.480]); fore=np.array([124,126.5,124,115,102,89,79.5,73,71,77,87])*.001; aft=np.array([116,106,97,86,75,67,62.5,60.5,62,69.5,81])*.001; off=np.array([2.5,4.5,6.,6.,5.5,5.,4.,4.,4.,5.,6.])*.001
    if name in('f_twins','f_long'): aft-=np.array([0,4,8.5,11.5,11,9,6,4,4,4,4])*.001   # the parted hair leaves more of the temple open
    if name=='f_bob': fore-=.009*S(1.66,1.60,Y); aft-=.009*S(1.66,1.60,Y)   # along the front edge of the bob, not before it
    for i in range(n+far):
        long=i>=n; r=rand(.55,1.) if long else (i+rand(0,1))/n; tip=rand(deep,deep+.03) if long else high+(low-high)*r**1.3+rand(-.016,.010)
        if name=='f_bob': r*=.6
        z=fore+(aft-fore)*r+rand(-.0015,.0015)+np.linspace(0,1,11)*rand(-.003,.003); pull=(np.round(r*4)/4-r)*(fore-aft)*-1; z+=pull*S(1.63,1.55,Y)*.4   # the ends gather in a few points
        if long: z+=S(1.60,1.50,Y)*np.sin((1.60-Y)*rand(42,60)+rand(-.4,.4))*(.0055 if name=='f_bun' else .0025)   # what hangs free waves a little
        rim=edge(z); h=.0003+(off+rand(-.001,.0015))*S(rim+.003,rim-.016,Y)   # out from beneath the combed hair at its edge: laid over it they were a dark patch on the temple
        x=np.array([beside(H,y,a,b) for y,a,b in zip(Y[:9],z[:9],h)]); x=np.r_[x,x[8]-.001+rand(-.002,.003),x[8]-.003+rand(-.003,.005)]
        top=edge(z[3])+rand(.014,.022); J=20 if long else 15; y=top+(tip-top)*np.linspace(0,1,J); g=CubicSpline(-Y,np.c_[x*s,z])(-y); p=np.c_[g[:,0],y,g[:,1]]; t=np.linspace(0,1,J)
        K.lay(p,unit(p-H.O+[0,0,.02]),(rand(.0016,.0026) if long else rand(.0017,.0032))*np.interp(t,[0,.2,.5,.85,1],[.3,1.,1.,.7,.3]),'veil',(.04,1),brow=np.c_[t*0+s,.25+.75*t],flip=rand()<.5)
def fan(H,K,tuck,rise=0.,name='f_ponytail'):
    """The see-through fringe: a fan out of one spot of the parting, down to the brows in the middle and along the cheek at the sides."""
    from scipy.interpolate import CubicSpline
    rand=np.random.default_rng(91).uniform
    # One fan, measured in mm from the high part down to the brows and cheek.
    root=[0,1707,104]; knots=[0,.17,.36,.59,.81,1]
    guides=np.array([
      [root,[1,1702,124],[2,1680,144],[2,1652,156],[2,1623,154],[1,1595,151]],
      [root,[4,1702,122],[9,1680,142],[13,1653,155],[16,1622,153],[17,1595,149]],
      [root,[8,1702,122],[18,1681,140],[27,1652,151],[37,1627,145],[48,1600,138]],
      [root,[13,1703,121],[27,1681,137],[38,1654,141],[50,1631,132],[64,1590,117]],
      [root,[17,1704,119],[36,1679,130],[46,1652,131],[61,1624,117],[73,1573,101]],
      [root,[21,1705,118],[42,1682,121],[56,1656,116],[70,1625,101],[77,1560,82]],
      [root,[23,1705,114],[46,1684,113],[64,1660,105],[75,1627,92],[76,1580,72]],
      [root,[24,1706,108],[49,1687,103],[67,1664,95],[76,1634,79],[76,1592,55]]],float)
    for i,w in ((4,((1656,131.5),(1625,122),(1586,102))),(5,((1658,121),(1622,106),(1578,82))),(6,((1658,107),(1624,84),(1573,64))),(7,((1658,101),(1626,76),(1580,58)))):   # the sides bend: forward of the temple first, then back over it
        for k,(y,z) in zip((2,3,4),w): guides[i,k]=[1000*beside(H,y*.001,z*.001,.006 if k<4 else .004),y,z]
    for n,g in enumerate(guides):   # out of the parting, standing off the skin more and more, then falling
        for i,(y,h) in enumerate(((1692+rise,4.6),(g[1,1]-17,7.5),(g[2,1]-8,9.5-g[2,0]*.05),(g[3,1],8.5-g[3,0]*.05))):
            if n>3 and i>1: continue
            g[i,1]=y; g[i,2]=1000*front(H,g[i,0]*.001,y*.001,h*.001)
    top=guides[0,0]*.001
    ways=Pi([0,.14,.34,.52,.68,.83,.94,1.04],guides,axis=0)
    def roots(t):
        # Ease the fan into one point flush with the comb.
        p=K.V[-1].reshape(-1,2,3)
        middle=p.mean(1,keepdims=True)
        p[:]=middle+(p-middle)*(.085+.915*S(0,.13,t))[:,None,None]
        p[:,:,2]+=.003*S(.17,0,t)[:,None]
        y=top[1]-.35*(p[:,:,2]-top[2])-1.6*p[:,:,0]**2
        p[:,:,1]+=(y-p[:,:,1])*S(.185,.042,t)[:,None]
        # Use the spare strip below the elastic for the dense roots.
        u=K.U[-1][:2*np.searchsorted(t,.39)] if t[-1]==1 else K.U[-1]
        u[:,:,0]+=256
        u[:,:,1]=785+(u[:,:,1]-3)*.20
    def bang(q,w,end,drift=0.,cut=1.,to=None):
        g=ways(q)
        if to is not None: g=g+(ways(to)-g)*np.array([0,.1,.35,.7,.95,1])[:,None]; g[3:,0]+=np.array([2.0,2.6,-1.5])*S(.03,.2,q)*S(.74,.5,q)   # the tips gather, each lock bows outward and turns in at its end
        g[-1,1]+=end; g[-1,0]+=drift
        g[2:5,0]-=2*S(.92,1.04,q)
        if q<.57:
            extra=np.interp(q,[0,.115,.175,.264,.345,.457,.54,.57],[6,0,7,7,6,7,5,0])
            g[4:,1]-=extra*np.array([.48,1])
        g[3:5,0]+=np.array([1.5,2.2])*np.sin(q*18+s)*S(.68,.35,q)
        g[1:,2]+=rand(-1,1); g[2:5,0]+=rand(-1.9,1.9); g[4,0]+=rand(-1.9,1.9)
        t=np.linspace(0,cut,23); p=CubicSpline(knots,g)(t)*[s,1,1]*.001
        width=w*np.interp(t/cut,[0,.25,.62,.88,1],[.65,1.75,1.24,.95,.44])
        flip=rand()<.5
        if q>.959: return
        width*=1-.2*S(.78,.96,q)
        K.lay(p,unit(p-H.O),width,'veil',(.04,1),brow=np.c_[t*0+s*q,t],flip=flip)
        if q>.76:
            tuck(K.V[-1],q)
            p=K.V[-1].reshape(-1,2,3)
            p-=unit(p-H.O)*(.003*S(.79,.87,q)*S(.22,.39,t)*S(.91,.74,t))[:,None,None]
        roots(t)
    for s in (-1,1):
        # One even row from the middle to the temple, the locks a little closer and longer the farther out: a gap over the outer brow made a comb in the middle and a dark wedge beside it.
        for i in range(39):
            q=.012+.765*((i+rand(.2,.8))/39)**.86; n=round(q*16+.35*np.sin(i*2.3+s))/16
            bang(q,rand(.0011,.0021)*(1+.35*S(.35,.7,q)),rand(-7,7)*S(.75,.3,q),rand(-3,3),to=max(.012,q+(n-q)*rand(.25,.7)),cut=rand(.9,1.) if q<.5 else rand(.84,1.04))
        # Vary the depth of the fine hair at the roots.
        for i in range(15):
            q=(i+rand(0,1))*.069; g=ways(q); t=np.linspace(0,rand(.34,.59)+.17*q,10)
            p=CubicSpline(knots,g)(t)*[s,1,1]*.001
            if q>.75: continue
            K.lay(p,unit(p-H.O),.0058*(1-.7*t),'veil',flip=i%2)
            roots(t)
        # A shorter inner layer follows the skull into the fringe.
        for i in range(9):
            q=(i+.4)/11; t=np.linspace(0,.32+.08*np.cos(4*i+s)+.19*q,8)
            g=ways(q); g[1:4,2]-=[5,7,6]
            p=CubicSpline(knots,g)(t)*[s,1,1]*.001
            K.lay(p,unit(p-H.O),.0055*(1-.68*t),'veil',flip=i%2)
            roots(t)
        for i in range(22):
            q=.765+(i+rand(0,1))*.192/22   # closest over the temple, or bare skin shows from the front like a band
            bang(q,rand(.0018,.0036),rand(-3,3),rand(-2,2),cut=rand(.80,1.))
        rand(size=50)   # preserve the other temple's variation
        falls(H,K,tuck,name,s)
        # Single hairs between locks. Leave the very centre open.
        fine=np.random.default_rng(56+s).uniform
        for i,q in enumerate([.094,.185,.247,.31,.386,.482,.584]):
            g=ways(q+fine(-.015,.015)); g[2:5,0]+=fine(-2.4,2.4,3)
            g[2:,2]+=fine(0,2); g[-1,1]+=fine(-8,8)
            t=np.linspace(.145,fine(.94,1.025),16)
            p=CubicSpline(knots,g)(t)*[s,1,1]*.001
            K.lay(p,unit(p-H.O),.00096,'solid',brow=np.c_[t*0+s*q,t],flip=i%2)
            u=K.U[-1]; u[:,:,0]=935+(u[:,:,0]-898)*.4
            u[:,:,1]=21+u[:,:,1]*.10
def comb(H,K,rng,neck,knot=None):
    """One continuous comb from the whole hairline to the band, with the fringe a fan out of the parting; then the tail, or what `knot` lays at the band."""
    from scipy.interpolate import CubicSpline
    rand=rng.uniform; axis=unit(np.array([0,.80,-.60])); up=np.array([0,-axis[2],axis[1]])
    base=H.at(axis[None],.007)[0]
    # Root relative to 1.6 m, four half widths and the side bow, all in mm.
    rows=np.array([
      [0,106,115, 0,0,0,0, 9,0],
      [15,104,122, 21,21,19,14, 8,0],
      [27,94,126, 39,41,37,27, 5.5,0],
      [33,84,127, 53,55,51,38, 2.5,0],
      [46,64,124, 63,65,61,46, 0,0],
      [59,46,114, 71,73,68,51, -6,0],
      [70,23,103, 77,77,72,56, -11,-2],
      [76,-2,83, 80,80,74,57, -15,-4],
      [74,1,55, 80,78,70,53, -12,-5],
      [74,4,44, 79,75,65,48, -9,-6],
      [74,7,33, 77,72,61,45, -7,-10],
      [72,1,25, 74,67,57,42, -3,-13],
      [68,-13,20, 69,62,51,38, 0,-20],
      [60,-34,17, 59,54,46,34, 0,-28],
      [48,-52,12, 47,44,37,28, 0,-32],
      [34,-69,5, 33,31,26,20, 0,-35],
      [18,-75,0, 17,16,14,10, 0,-36],
      [0,-77,-2, 0,0,0,0, 0,-37]],float)
    # The crown keeps its curve, but its front edge comes down to the hairline and into the skin: the volume rises from the roots, it does not float over them.
    low=np.array([[0,1682,5.2],[15,1680.5,5.],[27,1675,4.4],[33,1670.5,3.8],[46,1660,4.5]]); shift=np.zeros((len(rows),2)); shift[:5]=[[y*.001-1.6-a[1]*.001,front(H,a[0]*.001,y*.001,h*.001)-a[2]*.001] for (x,y,h),a in zip(low,rows)]; shift=Pi(np.arange(len(rows)),shift,axis=0)
    profile=Pi(np.arange(len(rows)),rows,axis=0)
    basis=CubicSpline(np.linspace(0,1,6),np.eye(6))
    # Continue the same comb down to the ear, just inside its rim.
    rim=Pi([0,6.9,7.5,8,9,10,11,12,13,14,17],
           [0,0,.08,.17,.185,.15,.099,.055,.025,0,0])
    def flow(q,t,lift=0.,extend=True):
        q,t=np.broadcast_arrays(q,t); a=np.minimum(q%34,34-q%34); side=np.where(q%34<17,-1,1)
        if extend: t=t-rim(a)*S(.26,0,t)
        # Bend the first 25 mm along the fan on the same surface.
        sweep=.30*S(3,4.5,a)*S(7,5,a)-.49*a*S(2.95,1.35,a)
        data=profile(a)*.001; root=profile(a+sweep)[...,:3]*.001+[0,1.6,0]
        data[...,7]+=.48*(data[...,1]+1.6-root[...,1])
        angle=np.pi*a/17; end=base+.0115*(np.cos(angle)[...,None]*up+np.sin(angle)[...,None]*[1,0,0])
        # A quadratic in side view has a constant signed turn.
        data[...,7]=np.where(data[...,7]>0,data[...,7]*S(.08855,.090,root[...,1]-1.6),data[...,7])
        data[...,7]+=.217*S(7,15,a)*(end[...,1]-root[...,1])
        assert np.all((root[...,1]>base[1])|(end[...,1]-root[...,1]>=4*abs(data[...,7])))
        yz=(1-t[...,None])*root[...,1:]+t[...,None]*end[...,1:]+(4*t*(1-t))[...,None]*data[...,7:]
        widths=np.concatenate([root[...,:1],data[...,3:7],end[...,:1]],-1)
        x=(basis(t)*widths).sum(-1)
        x+=(data[...,0]-root[...,0])*(1-np.maximum(0,1-t/.21)**3)*basis(t)[...,0]
        x+=lift*S(0,.1,t)*S(1,.81,t)
        yz=yz+shift(a+sweep)*(np.maximum(0,1-np.maximum(t,0)/.46)**2.4)[...,None]
        x=np.where((t<0)&(rim(a)>0),root[...,0]+.009*t,x)
        return np.concatenate([(side*x)[...,None],yz],-1)
    # Root scatter follows the surface rather than lifting its edge.
    noise=np.random.default_rng(177)
    # The same surface carries the grain from the entire hairline to the tie.
    n,m=136,30; q,t=np.meshgrid(np.linspace(0,34,n+1),np.linspace(0,1,m))
    t=np.interp(t,[0,1/29,2/29,3/29,.32,1],[0,.021,.045,.073,.32,1])
    a=np.minimum(q,34-q)
    speed=np.linalg.norm(flow(q[0],.01,extend=False)-flow(q[0],0,extend=False),axis=-1)*100
    scatter=noise.uniform(0,.005,n)
    scatter=.6*scatter+.2*(np.roll(scatter,1)+np.roll(scatter,-1))
    jog=np.r_[scatter,scatter[0]]*(.65+.35*S(6,8,a))*S(0,1,a)/speed
    t+=jog*(1-t)
    P=flow(q,t); i=np.arange(q.size).reshape(q.shape)[:-1,:-1].ravel()
    f=(i[:,None,None]+np.array([[0,1,n+2],[0,n+2,n+1]])).reshape(-1,3)
    # Unequal widths keep the grain from repeating on every fourth card.
    col=i.repeat(2)[:,None]%(n+1)
    spans=noise.uniform(15,42,(n//4,4)).cumsum(1)
    edges=np.c_[np.zeros(n//4),116*spans/spans[:,-1:]]
    u=134+edges[col//4,f%(n+1)-col+col%4]
    dist=np.linalg.norm(P-P[:1],axis=-1)
    v=4+175*np.minimum(1,dist/.013)+837*(t-t[:1])/(1-t[:1])+(83+33*S(1.7,0,a))*S(7,5,a)*(1-t)**6
    # Give the fade a fixed length even where the comb speeds up.
    edge=4+225*np.minimum(1,dist/.010)+787*np.maximum(0,dist-.010)/(dist[-1:]-.010)
    v+=(edge-v)*S(6.6,7.4,a)
    uv=np.stack([u,v.ravel()[f]],-1)
    K.mesh(P.reshape(-1,3),f[:,::-1],uv[:,::-1])
    # Keep the fringe anchored to the comb above the ear extension.
    join=flow(q,t,extend=False)
    tri=join.reshape(-1,3)[f[(a.ravel()[f].max(1)<8)&(t.ravel()[f].max(1)<.19)]]
    r,h=np.tril_indices(14)
    seam=((np.c_[13-r,r-h,h]/13)@tri).reshape(-1,3)
    tuck=tucked(H,seam)
    # Lift fine strips sideways without changing their profiles.
    for count,kind,J in [(66,'loose',20),(42,'few',18),(44,'wisp',16)]:
        for i in range(count):
            a=(i+rand(.1,.9))*34/count; t=np.linspace(0,1,J)
            p=flow(a,t,rand(.0004,.0017)*np.sin(np.pi*a/17)**2)
            out=unit(p-H.O); width=rand(.0024,.0055)*(1-.88*t)
            K.lay(p,out,width,kind,(0,.68),flip=i%2)
    # Short wisps emerge at different heights around the ears and nape.
    for i in range(150):
        a=6.5+(i+rand(0,1))*21/150
        t=np.linspace(rand(-.003,.021),rand(.07,.15),7); p=flow(a,t)
        p+=unit(p-H.O)*(.0006-.002*S(.03,.13,t))[:,None]
        K.lay(p,unit(p-H.O),rand(.0017,.003),'loose',(.025,.50),flip=i%2)
    # Fine roots in front of the ear, tucked under the sweep.
    for side in (-1,1):
        for i in range(11):
            a=7.67+(i+rand(.1,.9))*1.12/11; t=np.linspace(0,1,10)
            p=flow(a,.085*t)
            p[:,1]-=rand(.001,.008)*(1-t)**2
            p[:,2]-=rand(.001,.004)*(1-t)**2
            p[:,0]=side*(.074-.001*t)
            K.lay(p,unit(p-H.O),rand(.0013,.0024),'loose',(.0,.56),flip=i%2)
    # Keep the original tail sequence independent of the comb.
    rng=np.random.default_rng(11); rng.bit_generator.advance(2116)
    tail_rand=rng.uniform
    fan(H,K,tuck,0.,'f_bun' if knot else 'f_ponytail')
    if knot: return knot(base)
    rand=tail_rand
    tail(H,K,base,axis,up,neck,rand)
def tail(H,K,base,axis,up,neck,rand):
    """The band round gathered hair, and the hair that falls from it down the back."""
    from scipy.interpolate import CubicSpline
    # A flattened elastic around the shared neck of the bundle.
    th=np.linspace(0,2*np.pi,33); cross=np.cos(th)[:,None]*up+np.sin(th)[:,None]*[1,0,0]
    z=np.concatenate([base+axis*y+cross*r for y,r in [(-.003,.010),(-.002,.0135),(0,.014),(.004,.014),(.006,.013),(.006,.009)]])
    i=np.arange(165).reshape(5,33)[:,:-1].ravel()
    f=(i[:,None,None]+np.array([[0,1,34],[0,34,33]])).reshape(-1,3)
    K.mesh(z,f,np.stack([924+f%33,180+f//33*110],-1))
    # Hair inside the elastic continues under the arch.
    core=np.concatenate([base+axis*y+cross*r for y,r in [(-.006,.012),(0,.012),(.007,.0118),(.011,.009)]])
    core-=np.tile(np.maximum(0,-np.cos(th))[:,None],(4,1))*np.repeat([.004,.004,.005,.006],33)[:,None]*up
    j=f[:192]
    K.mesh(core,j,np.stack([134+j%33*3,350+j//33*60],-1))
    # The arch is sampled more closely than the fall.
    path=np.array([base[1:]-.004*axis[1:],base[1:]+.007*axis[1:],base[1:]+[.013,-.019],
        [base[1]+.007,-.036],[1.676,-.049],[1.622,-.056],[1.550,-.057],[1.478,-.070],[1.403,-.097],[neck-.136,-.106]])
    w=np.r_[0,np.cumsum(np.linalg.norm(np.diff(path,axis=0),axis=1))]; size=w[-1]; curve=CubicSpline(w/size,path)
    width=Pi([0,.028,.10,.28,.56,.78,.94,1],[.011,.011,.021,.033,.037,.034,.020,.009])
    depth=Pi([0,.028,.10,.28,.56,.78,.94,1],[.011,.011,.018,.025,.026,.023,.013,.006])
    for r,n,kind in [(.32,7,'full'),(.60,20,'full'),(.81,30,'full'),(.96,36,'loose2'),(1.04,23,'few'),(1.09,14,'wisp')]:
        for i in range(n):
            end=rand(.94,1.04)-.024*r*r; t=np.r_[np.linspace(0,.154,13),np.linspace(.18,end,15)]
            if r==.96: t=np.r_[np.linspace(0,.154,19),t[13:]]
            a=2*np.pi*(i+rand(-.28,.28))/n; ang=a+rand(-.18,.18)*np.sin(6*t)
            tg=unit(curve(t,1)); normal=np.c_[-tg[:,1],tg[:,0]]; radial=np.c_[np.cos(ang),normal*np.sin(ang)[:,None]]
            limit=.835+.14*S(.2,.95,-np.sin(ang))
            shell=r-np.maximum(0,r-limit)*(1-S(.12,.27,t))
            p=np.c_[np.zeros(len(t)),curve(t)]+radial*shell[:,None]*np.c_[width(t),depth(t),depth(t)]
            p[:,0]+=.004*np.sin(t*8+a*3)*S(.1,.6,t)+rand(-.006,.006)*S(.68,1.,t)
            w=rand(.005,.008)*np.interp(t,[0,.08,.28,.78,1],[.35,.51,1,.95,.28])
            start=10 if r>1 else 0
            steps=np.r_[0:13:2,14:27:2,27] if r<.7 else np.arange(start,len(t))
            K.lay(p[steps],radial[steps],w[steps],kind,(.135+.865*start/27,1.),run=t[steps]*size,flip=i%2)
def done(name,K,X,D,c,off,neck,H=None,A=None):
    V,T,uv,run,b=K.all(); lu,al=picture(); k=al>.5; lu=np.clip(lu/255*(.4/np.mean((lu[k]/255)**2.2)**(1/2.2))*255,0,255); img=np.dstack([lu,0*lu,0*lu,al*255]).round().astype(np.uint8)
    solid=list(KINDS).index('solid'); img[-16:,solid*CELL:,0]=10
    if name in C.COMBED:
        v=np.linspace(0,1,1024)[:,None]
        img[:,:896,0]=np.clip((img[:,:896,0]*.78+27)*(.68+.38*S(.02,.29,v)-.12*S(.52,.71,v)+.12*S(.72,.9,v)),0,255)
        img[:,:128,3]=np.maximum(img[:,:128,3],(255*S(.043,.127,v)*(1-S(.67,.84,v))).astype('u1'))
        # The first part of the dense strip grows out of the skin.
        y,x=np.mgrid[:114,:128]
        fade=np.clip((y+10*np.sin(x*.41)+7*np.sin(x*1.53))/112,0,1)
        img[:114,:128,3]=np.where(fade<.99,255*(.045+.445*fade),255).astype('u1')
        img[:114,:128,0]=np.clip(77+7*np.sin(x*.8)+12*fade,0,255)
        # Individual dark and light hairs with staggered roots.
        x=np.arange(128)[None,:]; grain=np.random.default_rng(32)
        red=np.full((1024,128),85.); tips=np.zeros_like(red); ends=tips.copy(); ragged=np.random.default_rng(4)
        for i in range(80):
            u=(i+.5)*128/80; start=grain.uniform(.0,.126); bend=grain.uniform(1.2,4.5)
            center=u+bend*np.sin(v*grain.uniform(5,15)+grain.uniform(0,6))*np.sin(v*np.pi)
            line=np.exp(-((x-center)/grain.uniform(.68,1.25))**2)
            tips=np.maximum(tips,line*S(1.34*start,1.34*start+.04,v)); stop=ragged.uniform(.958,1.); ends=np.maximum(ends,line*(1-S(stop-.012,stop,v)))
            red+=line*(grain.uniform(64,157)-red)
        # Vary clump widths, with breaks in the darker lines.
        for u in np.cumsum(grain.uniform(6,23,12)):
            w=grain.uniform(3,14); phase=grain.uniform(0,6)
            red+=grain.uniform(-11,12)*np.exp(-((x-u-4*np.sin(8*v+phase))/w)**2)*np.sin(6*v+phase)
        red=118+(red-100)*(.7+.35*S(.17,.38,v))
        img[:,128:256,0]=np.clip(red*(.89+.14*S(.12,.41,v)-.22*S(.78,1,v)),0,255)
        alpha=np.minimum(np.maximum(.60*tips,S(.09,.235,v)),np.maximum(S(.972,.950,v),.9*ends))   # the last of it ends hair by hair
        img[:,128:256,3]=np.where(alpha>.96,255,255*(.04+.44*np.clip(alpha,0,1))).astype('u1')
        # Sparse raised hairs share the same range of tones.
        alpha=np.zeros_like(red); red.fill(94)
        for u in grain.uniform(5,123,15):
            center=u+grain.uniform(-6,6)*np.sin(v*5)
            line=np.exp(-((x-center)/grain.uniform(1.5,2.65))**2)
            start=grain.uniform(.0,.22)
            alpha+=line*S(start,start+.14,v)
            red+=line*(grain.uniform(80,158)-red)
        img[:,256:384,0]=red*(.76+.24*S(.20,.55,v))
        img[:,256:384,3]=(99*np.minimum(1,alpha)*(1-S(.73,.9,v))).astype('u1')
        img[:,896:,0]=60
        # Fourteen filaments, with enough coverage left in small mip levels.
        x=np.arange(CELL)[None,:]; alpha=np.zeros((1024,CELL)); tone=alpha.copy(); rng=np.random.default_rng(27)
        for i,u in enumerate(np.linspace(-46,46,14)):
            phase=rng.uniform(0,6); end=rng.uniform(.82,.985) if i%3 else .998
            bend=9*np.sin(8*v+phase)+4*np.sin(14*v+phase*.5)
            path=(u+bend)*(1-.42*np.sin(v*6)**2)*(1-.80*S(.68,1,v))
            if i in (1,12): path+=np.sign(u)*25*S(.38,.82,v)
            thick=rng.uniform(2.3,4.7)*(1-.40*S(.69,end,v))
            line=np.exp(-((x-64-path)/thick)**2)*(1-S(end-.12,end,v))*rng.uniform(.72,1.15)
            alpha+=line; tone+=line*(rng.uniform(70,124)+v*10+9*np.sin(v*9+phase))
        img[:,640:768,0]=np.clip((tone+.12*82)/(alpha+.12),0,255)
        img[:,640:768,3]=(np.minimum(.47,alpha*.52)*S(0,.09,v)*255).astype('u1')
        img[:,512:896,3]=(img[:,512:896,3]*.81).round().astype('u1')
        # Same brown as the comb, fading into the original filament colour.
        source=img[::5,640:768].copy()
        value=source[:,:,0].astype(float)
        source[:,:,0]=np.clip(value+(1-S(.19,.41,v[::5]))*(37+.53*(value-85)+.8*np.maximum(0,value-86)),0,255)
        img[754:,896:,3]=0
        img[785:990,896:]=source
        y=np.linspace(0,1,144)[:,None]
        hair=np.exp(-((x-64-5*np.sin(9*y))/(8-3*S(.72,1,y)))**2)
        img[:144,896:,0]=87
        img[:144,896:,3]=(111*hair*S(.15,.32,y)*S(.85,.70,y)).astype('u1')
    if name=='f_jjok': img[160:380,896:]=(150,0,255,255)
    if name in('f_daenggi','m_chonggak'):
        y,x=np.mgrid[:RIBBON[1]-RIBBON[0],:128]; img[RIBBON[0]:RIBBON[1],896:]=np.stack([np.clip(92+26*np.sin(x*.19+.6*np.sin(y*.02))+9*np.sin(y*1.9),0,255),0*x+255,0*x,0*x+255],-1).astype('u1')
    Image.fromarray(img,'RGBA').save(f'assets/models/hair/{name}.webp',quality=90,alpha_quality=95,exact=True,method=6)
    def bones(E): return C.chains(style,V,E,X,c,off,neck,run) if not np.isfinite(b).any() else brow(V,b,C.chains(style,V,E,X,c,off,neck,run) if style in C.LONG else ([],np.zeros((len(V),4)),np.tile([255,0,0,0],(len(V),1))))
    style=name.removesuffix('_swept'); C.NOW[0]=style; E_=np.concatenate(K.more); more=sliders(name,V,H,A); C.EXTRA.clear(); C.EXTRA.update(dict(flat=more['flat']) if name in COMBS and not COMBS[name].get('tie') else more if name.endswith('_swept') else dict(fringe=E_[:,:3],sheer=E_[:,3:],**more)); C.MORE.update(cards=1); C.BROW['chains']=BROWS; C.pack(name,V,T,uv,img,X,D,neck,bones if style in C.LONG or np.isfinite(b).any() else None)   # what is tied up has no bones of its own
BROWS=6
def coil(K,rng,mid,ax,wide,deep,n=150):
    """A bun: hair wound round one axis, over and over, from its rim to the eye in the middle."""
    u=np.array([1.,0,0]); v=np.cross(ax,u); J=13
    def at(th,ph,r): return mid+(np.cos(ph)*wide*r)[:,None]*(np.cos(th)[:,None]*u+np.sin(th)[:,None]*v)+((np.sin(ph)*deep-.010*np.exp(-((np.pi/2-ph)/.33)**2))*r)[:,None]*ax
    for r,m,kinds in((.72,.30,('full',)),(.88,.34,('full',)),(1.,.40,('full','full','loose'))):
        for i in range(int(n*m)):
            th0=rng.uniform(0,2*np.pi); ph0=rng.uniform(-1.0,1.25); th=th0+np.linspace(0,1,J)*rng.uniform(1.3,2.2); ph=np.clip(ph0+np.linspace(-.12,.12,J)*3*rng.uniform(.3,1.)+.10*np.sin(th*1.+1.),-1.15,1.45); k=r*(1+.055*np.sin(ph*5.5+th*1.)); P=at(th,ph,k*np.interp(np.linspace(0,1,J),[0,.15,.85,1],[.95,1,1,.95])); K.lay(P,unit(P-mid),.0078*np.interp(np.linspace(0,1,J),[0,.35,.65,1],[.10,1,1,.10])*np.clip(np.cos(ph)*1.5,.35,1),kinds[rng.integers(len(kinds))],(0,.86),flip=rng.random()<.5)
    for i in range(52):
        th=rng.uniform(0,2*np.pi)+np.linspace(0,1,J)*rng.uniform(.8,1.6); ph=rng.uniform(-.8,1.)+np.linspace(-.3,.3,J)*rng.uniform(-1,1); P=at(th,ph,1.03+.10*rng.random()*np.sin(np.linspace(0,np.pi,J))); K.lay(P,unit(P-mid),.004,'wisp',(0,1))
def bun(H,K,rng,A,neck,X,P0):
    ax=unit(np.array([0,.66,-.75])); coil(K,rng,P0+ax*.022+np.array([0,.002,-.008]),ax,.0465,.036,190)
    mid=P0+ax*.022+np.array([0,.002,-.008])   # hairs that came loose: round the knot, at the nape and before the ear
    for i in range(20):
        u=unit(rng.normal(size=3)); v=unit(np.cross(u,rng.normal(size=3))); a=np.linspace(0,rng.uniform(1.2,2.2),9); r=.041+.013*np.sin(np.pi*np.linspace(0,1,9))*rng.uniform(.4,1.)+.004*np.linspace(0,1,9); o=np.cos(a)[:,None]*u+np.sin(a)[:,None]*v; P=mid+o*r[:,None]*np.array([1.,.88,1.])
        if P[:,1].min()>P0[1]-.012: K.lay(P,o,.0042,'wisp',(0,1))
    for i in range(16):
        s=1 if i%2 else -1; f=i/16; d=H.way(-s*np.radians(rng.uniform(108,172)),np.radians(rng.uniform(-44,-34))); e=H.at(d[None],np.array([.001]))[0]; n=8; y=np.linspace(0,1,n); long=rng.uniform(.018,.045); w=rng.uniform(-.006,.006); P=e+np.c_[d[0]*.010*np.sin(np.pi*y*.8)+w*y*y,.006*(1-y)-long*y,d[2]*.010*np.sin(np.pi*y*.8)+.004*np.sin(y*5+i)]; K.lay(P,np.repeat(unit(d*[1,0,1])[None],n,0),.0042,'wisp' if i%3 else 'few',(0,1))
PARTED=dict(f_twins=dict(part=(56,231),much=1.,hang=True,high=.011,down=(.010,.021,.025,.018,.009,.002),close=1),f_bob=dict(part=(59,128),much=1.15,hang=False,high=.011,down=(.001,.013,.018,.013,.006,.001),close=1),f_long=dict(part=(56,128),much=1.1,hang=False,high=.011,down=(.010,.021,.025,.018,.009,.002),close=1))
def drape(H,K,ways,neck,n=64,bare=False,soft=(165,.0045),parted=True,join=True):
    """One side of parted hair as one surface over its ways (`ways(w)`: points, outward, how far along), so that no strip ends on the head."""
    noise=np.random.default_rng(177); ws=np.linspace(0,1,n+1); G=[ways(w) for w in ws]; P=np.stack([g[0] for g in G],1); R=np.stack([g[1] for g in G],1); m=len(P)
    P=np.stack([gaussian_filter(P[...,k],(0,1.6),mode='nearest') for k in range(3)],-1); R=gaussian_filter(R,(0,1.6),mode='nearest')
    over=P[:,-1:,0]-np.sign(P[:,n//2,0])[:,None]*-.0015; P[...,0]-=over*S(.80,1.,ws)*join   # the two halves meet in the middle, a little one over the other
    d=np.r_[np.zeros((1,n+1)),np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=2),0)]; t=d/d[-1:]; i=np.arange(P[...,0].size).reshape(m,n+1)[:-1,:-1].ravel(); f=(i[:,None,None]+np.array([[0,1,n+2],[0,n+2,n+1]])).reshape(-1,3)
    spans=noise.uniform(15,42,(n//4,4)).cumsum(1); edges=np.c_[np.zeros(n//4),116*spans/spans[:,-1:]]; col=i.repeat(2)[:,None]%(n+1); u=134+edges[col//4,f%(n+1)-col+col%4]; near=soft[1]*(1-(.85 if join else .955)*S(.68,.72,ws) if n>64 and parted else 1); v=4+soft[0]*np.minimum(1,d/near)+(1000-soft[0])*np.clip((d-near)/(d[-1:]-near),0,1)
    psi=np.mod(np.arctan2(P[0,:,1]-H.O[1],P[0,:,2]-H.O[2]),2*np.pi); back=S(np.radians(66),np.radians(84),psi)*(S(np.radians(140),np.radians(112),psi) if bare else 1.); v=v*(1-back)+np.maximum(v,240)*back   # behind the crown there is no parting: the hair is whole from its root, or the sky shows through (`bare`: two plaits, parted down to the nape)
    z=P.reshape(-1,3); nr=np.cross(z[f[:,1]]-z[f[:,0]],z[f[:,2]]-z[f[:,0]]); uv=np.stack([u,v.ravel()[f]],-1)
    if (nr*(z[f].mean(1)-H.O)).sum(1).mean()<0: f,uv=f[:,::-1],uv[:,::-1]
    K.mesh(z,f,uv,R.ravel()); return P
# The bob from the side, read off the sheet in metres: how far forward its front edge lies and how far back its outline, height by height, and from the front how far out its side. The edge sweeps back over the temple to the ear and comes forward again at the jaw; the back is fullest at the mouth and turns in under it.
BOB=dict(y=[1.478,1.486,1.495,1.51,1.53,1.55,1.57,1.59,1.61,1.63,1.66,1.69],edge=[.071,.066,.061,.055,.0555,.063,.073,.084,.096,.106,.118,.118],back=[-.029,-.041,-.050,-.060,-.0655,-.0665,-.065,-.062,-.058,-.053,-.042,-.030],side=[.063,.078,.092,.102,.107,.107,.105,.103,.099,.092,.081,.068])
def bobbed(old,zc,reach,X):
    """Turns the ways of a bob round the head, each at its own height, until the foremost runs down the edge in `BOB`; how far out the hair lies there stays as it was."""
    ys=np.linspace(1.47,1.70,47); az=np.radians(np.arange(0,181,3.)); B=np.array([np.interp(ys,P[::-1,1],np.arctan2(-P[::-1,0],P[::-1,2]-zc)) for P in old]); R=np.array([np.interp(ys,P[::-1,1],np.hypot(P[::-1,0],P[::-1,2]-zc)) for P in old])
    T=np.stack([np.interp(az,np.maximum.accumulate(B[:,i]),R[:,i]) for i in range(len(ys))]); edge=Pi(BOB['y'],BOB['edge'])(np.clip(ys,1.478,1.69)); back=zc-Pi(BOB['y'],BOB['back'])(np.clip(ys,1.478,1.69)); rear=T[:,-1].copy()
    T*=1+(back/rear-1)[:,None]*S(np.radians(95),np.radians(170),az)*S(1.69,1.66,ys)[:,None]
    # the edge lies on the cheek and the jaw, not out in the air beside them, or the ear shows behind it; from there the hair swells out over the ear
    F=X[~((np.abs(X[:,0])>.070)&(X[:,1]>1.53)&(X[:,1]<1.64)&(X[:,2]<.054))]; fa=np.abs(np.arctan2(F[:,0],F[:,2]-zc)); fr=np.hypot(F[:,0],F[:,2]-zc); sk=np.zeros_like(T)
    for i,y in enumerate(ys):
        k=np.abs(F[:,1]-y)<.006; q=np.argsort(fa[k]); x=np.radians(np.arange(0,181,6.)); z=np.array([fr[k][np.abs(fa[k]-a)<.09].max() if (np.abs(fa[k]-a)<.09).any() else np.nan for a in x]); g=~np.isnan(z); sk[i]=np.interp(az,x[g],z[g])
    sk=gaussian_filter(sk,(1.2,1.),mode='nearest')+.0045; fine=np.radians(np.arange(20,120,.25)); at=np.array([fine[np.argmin(np.abs(zc+np.cos(fine)*np.interp(fine,az,sk[i])-edge[i]))] for i in range(len(ys))]); at=gaussian_filter(at,1.5,mode='nearest'); turn=(at-B[0])*S(1.695,1.655,ys)
    skin=np.array([np.interp(a,az,sk[i]) for i,a in enumerate(at)]); full=np.maximum(T,np.stack([reach(az,np.full(len(az),y)) for y in ys])+.003*S(1.50,1.52,ys)[:,None]); hug=S(np.radians(24),0,az[None]-at[:,None])*S(1.68,1.64,ys)[:,None]; T=np.where(ys[:,None]>1.50,full,T)*(1-hug)+np.minimum(T,skin[:,None])*hug; wide=Pi(BOB['y'],BOB['side'])(np.clip(ys,1.478,1.69)); T*=1+(wide/T[:,30]-1)[:,None]*S(0,np.radians(26),az[None]-at[:,None])*S(np.radians(165),np.radians(100),az)*S(1.69,1.66,ys)[:,None]; T=gaussian_filter(T,(2.2,1.2),mode='nearest')
    def go(P,o,w,lift):
        y=P[:,1]; b=np.arctan2(-P[:,0],P[:,2]-zc); k=S(1.695,1.66,y); n=b+np.interp(y,ys,turn)*(1-S(0,.85,w)); r=map_coordinates(T,[(np.clip(y,1.47,1.70)-1.47)/.005,np.degrees(np.clip(n,0,np.pi))/3],order=1,mode='nearest')+lift; r=r*k+np.hypot(P[:,0],P[:,2]-zc)*(1-k)
        Q=np.c_[-np.sin(n)*r,y,zc+np.cos(n)*r]; a=(n-b)[:,None]; q=np.c_[o[:,:1]*np.cos(a)-o[:,2:]*np.sin(a),o[:,1:2],o[:,2:]*np.cos(a)+o[:,:1]*np.sin(a)]; return Q,unit(q)
    return go
def parted(name,H,K,rng,A,neck,X,D,F,c,off,line,edge,swell,burn,file):
    """Hair parted in the middle that falls to both sides: into two plaits, to the chin, or behind the ears down the back."""
    Q=PARTED[name]; O=H.O; M=np.array([-1,1,1]); p0,p1=np.radians(Q['part']); p0=min(p0,float(H.polar(line(np.array([0.])))[1][0])+.03); mid=lambda p,e=.002:unit(np.stack([-np.full_like(p,e),np.sin(p),np.cos(p)],-1)); cube=lambda a,b,c_,d,t:unit((1-t)[:,None]**3*a+3*(t*(1-t)**2)[:,None]*b+3*(t*t*(1-t))[:,None]*c_+(t**3)[:,None]*d)
    over=unit(np.array([-.0800,1.6330,.022])-O); body=cKDTree(A); N=C.normals(A,np.zeros((0,3),int)) if 0 else None
    # the widest the body reaches each way round, height by height, so that hair lies outside of it
    zc=.030; ys=np.arange(1.30,1.66,.006); az=np.radians(np.arange(0,181,6.)); a_=np.abs(np.arctan2(A[:,0],A[:,2]-zc)); r_=np.hypot(A[:,0],A[:,2]-zc); T_=np.zeros((len(ys),len(az)))
    for i,y in enumerate(ys):
        k=np.abs(A[:,1]-y)<.007
        for j,z in enumerate(az): q=k&(np.abs(a_-z)<.07); T_[i,j]=r_[q].max() if q.any() else 0
    T_=gaussian_filter(maximum_filter(T_,(3,3)),(1.0,.8),mode='nearest'); reach=lambda a,y:map_coordinates(T_,[(np.asarray(y)-ys[0])/.006,np.degrees(np.abs(a))/6*np.ones_like(y)],order=1,mode='nearest')
    # the scalp, one half at a time, leaving the parting bare
    n_,m_=40,10; u=np.linspace(0,.5,n_+1); B=line(u); B=unit(B+unit(B-unit(np.array([0,1.,0])))*(.01 if file==name else (ROUGH(u/(2*burn)*.6)*.9*S(.0,.02,u))[:,None])); psi=np.linspace(p0-.03,np.radians(232 if name=='f_twins' else 205),n_+1); top=mid(psi,(.0095+.0010*np.sin(psi*19))*S(np.radians(72),np.radians(140),psi) if name=='f_twins' else 0.); top=top if file==name else unit(top+np.c_[-.0045*S(np.radians(96),np.radians(80),psi),0*psi,0*psi]); tt=np.linspace(0,1,m_)
    stray=lambda p:.011*(np.sin(p*7)+.5*np.sin(p*19+1)+.25*np.sin(p*47))*S(np.radians(75),np.radians(105),p)*(name=='f_twins')   # no hand draws the parting between two plaits as if along a ruler
    for side in(1,-1):
        G=np.stack([unit(B*(1-t)+(top+np.c_[side*stray(psi),0*psi,0*psi])*t) for t in tt])*(M if side<0 else 1); Z=H.at(G,.0012+swell(G)*(S(.1,.6,tt)*(.18+(.52 if file==name else .22)*S(.86,1.,tt) if name=='f_long' else .40+.26*S(.80,1.,tt)))[:,None]*(1+(.30 if name=='f_bob' else 0.)*S(.7,1.,tt)[:,None]*S(np.radians(75),np.radians(95),psi)[None])); I=np.arange(m_*(n_+1)).reshape(m_,n_+1); f,uv=[],[]
        for i in range(m_-1):
            for j in range(n_):
                q=[(i,j),(i,j+1),(i+1,j+1),(i+1,j)]; at=[(((j%4)+(b-j))*(CELL-8)/4+4,np.interp(tt[a],[0,.12,.9,1] if file==name else [0,.16,.9,1],[0,.16,.55,.60] if file==name else [0,.10,.55,.60])*(SIZE[1]-6)+3) for a,b in q]
                for o in((0,1,2),(0,2,3)): f.append([I[q[x]] for x in o]); uv.append([at[x] for x in o])
        f=np.array(f); z=Z.reshape(-1,3); nr=np.cross(z[f[:,1]]-z[f[:,0]],z[f[:,2]]-z[f[:,0]]); fl=(nr*(z[f].mean(1)-O)).sum(1).mean()<0; uv=np.array(uv); K.mesh(z,f[:,::-1] if fl else f,uv[:,::-1] if fl else uv)
    ear=unit(np.array([-.0745,1.6150,.0380])-O); behind=unit(np.array([-.0760,1.6080,.0140])-O)
    def front(r,g,t):
        "The foremost way: from the parting down the edge of the face to before the ear, over its root and behind it."
        if file!=name: q=2.1; k=np.array([edge(.20,.10*q),edge(.42,.12*q),edge(.66,.10*q),edge(.88,.08),ear,behind]); return unit(Pi([0,.11,.24,.41,.57,.72,.83,1],np.r_[r[None],k,g[None]],axis=0)(t))
        k=np.array([edge(.42),edge(.66),edge(.88),ear,behind]); return unit(Pi([0,.24,.42,.58,.72,.83,1],np.r_[r[None],k,g[None]],axis=0)(t))
    seam=[]; full=lambda:'full'; loose=lambda:'loose' if rng.random()<.5 else 'loose2'
    def put(P,o,kind,wide,v,side,run=None): P=np.stack([gaussian_filter(P[:,k],.8,mode='nearest') for k in range(3)],1); P,o=(P*M,o*M) if side<0 else (P,o); u=np.linspace(0,1,len(P)); K.lay(P,unit(o),wide*np.interp(u,[0,.12,.6,1],[.55,1,1,.85]),kind,(max(v[0],.05),v[1]),run=run,flip=rng.random()<.5)
    if name=='f_twins':
        knot=np.array([-.0570,1.5590,-.0030]); g=unit(knot-O)
        def way(w,t,side=1):   # 0 along the edge of the face and over the ear, 1 down the nape
            r=mid(np.array([p0+(p1-p0)*w]),.002+(.0092+.0014*np.sin(w*55)+.0009*np.sin(w*131))*S(np.radians(72),np.radians(140),p0+(p1-p0)*w))[0]+np.array([side*stray(p0+(p1-p0)*w),0,0]); k=np.exp(-(w/.36)**1.6); c0=unit(r+np.array([-.75*(1-.88*S(0,.5,w)),.05-.85*S(.08,.55,w),-.10])); c3=unit(g*.55+r*.25+np.array([-.45,.05,-.05])*(1-.8*w)); return unit(front(r,g,t)*k+cube(r,c0,c3,g,t)*(1-k))
        def strand(w,kind,lift,side,t0=0.,wide=.008):
            J=15; t=np.linspace(t0,1,J); d=way(w,t,side); az,el=H.polar(d); h=(swell(d)*.9+.006*S(1.5,2.3,np.abs(az))*S(np.radians(-34),np.radians(-4),el)*S(0,.25,t)+lift*(S(0,.3,t) if w>.35 else 1))*(.84+.16*S(0,.16,t-t0*.9)); P=H.at(d,h); k=S(.72,1.,t)[:,None]; P=P*(1-k)+(knot+(P-knot)*.50+[-.004,0,-.002])*k+np.array([-.002,-.020,.008])*S(.82,1.,t)[:,None]
            if kind is None: return (P*M if side<0 else P),0*t
            put(P,H.out(d),kind,wide*np.interp(t,[0,.6,1],[1,.9,.5]),(0,.62),side)
        for side in(1,-1):
            seam.append(drape(H,K,lambda w:strand(w**1.5,None,.0016,side),neck,bare=True))
            for t0,n,lift,kind in((.25,22,.0032,loose),(0.,26,.0038,loose)):
                for i in range(n): strand(np.clip((i+.5+rng.uniform(-.4,.4))/n,0,1)**(1.25 if name=='f_bob' else 1.8),kind(),lift+rng.uniform(0,.0006),side,max(0,t0+rng.uniform(-.06,.06)) if t0 else 0.)
            for i in range(30):   # from the hairline behind the ear and at the nape
                a=line(np.array([rng.uniform(burn*1.25,.5)]))[0]; t=np.linspace(0,1,8); d=unit((1-t)[:,None]*a+t[:,None]*g); P=H.at(d,.001+.003*S(0,.4,t)); k=S(.5,1.,t)[:,None]; P=P*(1-k)+(knot+(P-knot)*.4)*k; put(P,H.out(d),loose() if i%2 else 'few',.006,(0,.8),side)
            thin(H,K,rng,lambda:line(np.array([rng.uniform(.385,.5)]))[0],lambda d:.0080+.0080*np.exp(-(np.abs(d[0])/.12)**2),side,70)
            plait(K,rng,A,knot,neck,side)
    else:
        bob=name=='f_bob'; curve=None; low=1.4690 if bob else neck-.158
        a0=np.radians(50 if bob else 112)
        def between(w,r,g,t):
            "From the foremost way to the one down the middle of the back, each a little further round than the last, so that none cross."
            r0,r1=mid(np.array([p0,p1])); g0,g1=H.way(-a0,np.radians(-14)),H.way(-np.pi,np.radians(-14)); b=w**.75; B=unit(Pi([0,.5,1],np.stack([r1,unit(r1+g1),g1]),axis=0)(t)); F=front(r0,g0,t); u=t[:,None]
            return unit(F*(1-b)+B*b+(1-u)**2*(r-unit(r0*(1-b)+r1*b))+u**2*(g-unit(g0*(1-b)+g1*b)))
        def strand(w,kind,lift,side,t0=0.,wide=.008,tip=0.):
            al=a0+(np.pi-a0)*w; r=mid(np.array([p0+(p1-p0)*w**.85]),.002)[0]; r=r if w<.97 else unit(r*np.array([2.,1,1])); e_=np.radians(-4 if bob else -14); g=H.way(-al,e_); k=np.exp(-(w/(.20 if bob else .52))**(2. if bob else 1.6)); side_=np.array([-.72*(1-.8*w),.06,-.10*w if bob else -.22*S(0,.3,w)]); c0=unit(r+side_); c3=unit(g+np.array([-.12*(1-w),.55,-.10*w])) if bob else unit(g*.55+r*.25+np.array([-.45,.10,-.05])*(1-.75*w)); e0=unit(edge(.34 if bob else .62)+np.array([-.02,.02,0])); e3=H.way(-np.radians(46.),np.radians(16.)) if bob else unit(over+np.array([-.06,-.02,-.10])); J1=14; t=np.linspace(t0,1,J1); d=cube(r,c0*(1-k)+e0*k,c3*(1-k)+e3*k,g,t) if bob else between(w,r,g,t); _,el=H.polar(d)
            body_=(.0160 if bob else .0015)*S(np.radians(68),np.radians(8),el)*(.55+.45*S(0,.18,w) if bob else 1.)+(.0045*S(np.radians(82),np.radians(60),el)*S(np.radians(25),np.radians(50),el) if bob else 0.); h=(swell(d)*(1.1 if bob else 1.)+body_+lift)*(.84+.16*S(0,.16,t-t0*.9))-(.0045*np.exp(-(d[:,0]/.11)**2)*S(np.radians(66),np.radians(84),el) if file!=name and not bob else 0.); P=H.at(d,h); o=H.out(d); e=P[-1]; J2=13 if bob else 15; y=np.linspace(e[1],low+tip+(.007*(1-S(0,.5,w)) if bob else 0),J2+1)[1:]; s_=(e[1]-y)/(e[1]-low)
            if bob:   # a shell round the jaw that turns in at its hem
                b=np.arctan2(-e[0],e[2]-zc); b=b+np.radians(np.interp(s_,[0,.55,.8,1],[0,17,21,30]))*(1-S(0,.35,w)); rr=np.hypot(e[0],e[2]-zc); rr=rr*np.interp(s_,[0,.35,.6,.85,1],[1,1.085,1.100,1.00,.80]); rr=np.maximum(rr,(reach(b,y)+.004+lift)*S(1.05,.8,s_)); G=np.c_[-np.sin(b)*rr,y,zc+np.cos(b)*rr]; oo=np.c_[-np.sin(b)*np.ones_like(y),.25*-S(.6,1.,s_),np.cos(b)*np.ones_like(y)]
            else:   # straight down, over the collar and the back
                x=-.095*(1-w)**.8; xx=e[0]+(x-e[0])*S(0,.7,s_); zb=np.array([A[(np.abs(A[:,1]-v)<.012)&(np.abs(A[:,0]-q)<.014)][:,2].min() if ((np.abs(A[:,1]-v)<.012)&(np.abs(A[:,0]-q)<.014)).any() else np.nan for q,v in zip(xx,y)]); zb=np.where(np.isnan(zb),e[2],zb)-.025-lift; z_=np.minimum(e[2]-.010*s_,np.minimum.accumulate(gaussian_filter(zb,1.)*S(.02,.3,s_)+e[2]*(1-S(.02,.3,s_)))); G=np.c_[xx,y,z_]; oo=np.c_[xx*6*(1-S(.1,.6,s_)*.6),0*y,-np.ones_like(y)]
            if bob: q=np.arctan2(-P[:,0],P[:,2]-zc); rr=np.hypot(P[:,0],P[:,2]-zc); m=np.maximum(1,(reach(q,P[:,1])+.005+max(0,lift))/np.maximum(rr,1e-3)); m=np.where(P[:,1]<1.645,m,1.)[:,None]; P=np.c_[P[:,:1]*m,P[:,1:2],zc+(P[:,2:]-zc)*m]
            P=np.r_[P,G]; P=np.r_[P[:1],np.stack([gaussian_filter(P[:,k_],2.4 if bob else 1.8,mode='nearest') for k_ in range(3)],1)[1:-1],P[-1:]]; o=np.r_[o,unit(oo)]; run=np.maximum(0,1.600-P[:,1])*(1-0*w)
            if bob and curve: P,o=curve(P,o,w,lift); run=np.maximum(0,1.700-P[:,1])
            if kind is None: return (P*M if side<0 else P),run
            put(P,o,kind,wide,(0,rng.uniform(.84,.97) if kind.startswith('full') else 1.),side,run=run)
        curve=None
        if bob: curve=bobbed([strand(w,None,0.,1)[0] for w in np.linspace(0,1,41)],zc,reach,X)
        for side in(1,-1):
            seam.append(drape(H,K,lambda w:strand(w**1.25,None,.0014,side,tip=.003+.0022*np.sin(w*41+side)+.0016*np.sin(w*97+2*side)),neck))
            for t0,n,lift,kind in((.15,24 if bob else 16,.0030,loose),(0.,30,.0036,loose)):
                for i in range(n): strand(np.clip((i+.5+rng.uniform(-.4,.4))/n,0,1)**(1.25 if name=='f_bob' else 1.35),kind(),lift+rng.uniform(0,.0007),side,max(0,t0+rng.uniform(-.08,.08)) if t0 else 0.,tip=rng.uniform(-.002,.005) if bob else rng.uniform(-.004,.008),wide=.0088)
            for i in range(10): strand(rng.uniform(.02,1),'wisp',.005+rng.uniform(0,.002),side,tip=rng.uniform(-.006,.01),wide=.006)
    for side in(1,-1):   # single hairs that stand off at the parting
        for i in range(9): r=mid(np.array([p0+np.radians(rng.uniform(2,75))]))[0]; t=np.linspace(0,1,7); d=unit(r+t[:,None]*(np.array([-.55,-.02,rng.uniform(-.10,.22)])*rng.uniform(.6,1.))); P=H.at(d,swell(d)*.9+(.0012 if file==name else -.0028)+.0042*np.sin(np.pi*t*.9)**.8*rng.uniform(.5,1.)); put(P,H.out(d),'wisp',.005,(0,1),side)
    dense=[]
    for P in seam: a=P[:10,:16]; b=np.linspace(0,1,5)[:,None,None,None]; c_=a[:-1]*(1-b)+a[1:]*b; dense.append((c_[:,:,:-1,None]*(1-np.linspace(0,1,5)[:,None])+c_[:,:,1:,None]*np.linspace(0,1,5)[:,None]).reshape(-1,3))
    if file!=name: rim(H,K,rng,name,swell,neck)
    else: fan(H,K,tucked(H,np.concatenate(dense)),0.,name)
    done(file,K,X,D,c,off,neck,H,A)
ROUGH=lambda q:.012*np.sin(q*31+.7)+.007*np.sin(q*73+2.1)+.003*np.sin(q*151+.4)   # no hairline is drawn with a ruler
def rim(H,K,rng,name,swell,neck):
    "Parted hair without a fringe: what grows along the brow and the temple is combed to the side with the rest, and the hairline is soft."
    L_=(LINE[:len(LOW)]+LOW)[:8]; w=np.r_[0,np.cumsum(np.linalg.norm(np.diff(L_,axis=0),axis=1))]; L_=Pi(w/w[-1],L_,axis=0); line=lambda q:unit(L_(np.clip(q,0,1))-H.O)
    bob=name=='f_bob'; M=np.array([-1,1,1]); O=H.O; g=unit((np.array([-.0570,1.5590,-.0030]) if name=='f_twins' else np.array([-.0790,1.5900,-.0160]))-O); up=unit(np.array([-.0770,1.6330,.0120])-O)
    def way(q,t,side,deep=0.,turn=0.):   # `q`: 0 the middle of the brow, 1 before the ear
        r=line(np.array([max(q,.004)]))[0]; away=unit(g-r*(g@r)); r=unit(r-away*(ROUGH(q*side*.6)*.9+deep)); u=t[:,None]
        if bob: e=unit(r+np.array([-.95*(1-.6*q),.02-.45*q,-.35-.25*q])); c0=unit(r+np.array([-.25+turn,.05,-.06-abs(turn)*.6])); return unit((1-u)**2*r+2*u*(1-u)*c0+u*u*e)
        c0=unit(r+np.array([-.30*(1-q)-.02+turn,.10+.10*q,-.10-.14*q-abs(turn)*.6])); c3=unit(up*(1-.1*q)+r*.10); return unit((1-u)**3*r+3*u*(1-u)**2*c0+3*u*u*(1-u)*c3+u**3*g)
    for side in(1,-1):
        flip=lambda P:P*M if side<0 else P
        high=lambda d,t,q:.0009+(swell(d)*.90+.0012+(.0036 if name=='f_twins' else .0018)*S(.05,.40,q)-.0045*S(.20,0,q))*S(0,.24,t)*S(-.02,.03,t)
        if not bob:   # the hair of the temple is one surface from the hairline to behind the ear: bent along the face and then back, it had a corner before the ear
            def temple(w): t=np.r_[0,.012,.035,.07,np.linspace(.12,1,11)]; q=1-w; d=way(q,t,side); P=H.at(d,high(d,t,q)-.0050*S(.80,1.,t)); return flip(P),.0*t
            drape(H,K,temple,neck,n=52,bare=True,soft=(250,.0140),join=False)
        for i in range(220 if name=='f_twins' else 330):
            q=rng.random()**1.4*.97; t=np.linspace(0,rng.uniform(.10,.30)*(1.5 if bob else 1.),7); d=way(q,t,side,-.050+.130*rng.random()**1.5 if bob else -.045+.100*rng.random()**1.5,rng.uniform(-.08,.26)*(1-q)*(1. if bob else .5)); h=.0009+rng.uniform(.0010,.0042)*S(0,1.,t/t[-1]) if bob else high(d,t,q)+.0004+.0008*rng.random(); P=H.at(d,h); K.lay(flip(P),unit(flip(H.out(d))),rng.uniform(.0009,.0027)*np.array([.6,1,1,1,1,.9,.7]),'few' if i%3 else 'loose',(.03,.60),flip=rng.random()<.5)
        for i in range(110):   # over the middle of the brow the hair runs along its own edge, which looked cut with scissors: fine hairs come up into it from a little below, more in some places than in others
            q=.46*rng.random(); r=line(np.array([max(q,.004)]))[0]; down=unit(r*r[1]-np.array([0,1.,0])); low=.008+(.034+.020*np.sin(q*37+side)+.008*np.sin(q*83))*rng.random()**1.3; r=unit(r+down*low); t=np.linspace(0,1,7)[:,None]; long=rng.uniform(.07,.17); go=unit(np.array([-.55-.5*q,.75,-.35])+rng.uniform(-.18,.18,3)); far=unit(r+go*long+np.array([-.35,.02,-.05])*long); c=unit(r+go*long*.55); d=unit((1-t)**2*r+2*t*(1-t)*c+t*t*far); P=H.at(d,.0006+.0052*S(.0,1.,t[:,0])); K.lay(flip(P),unit(flip(H.out(d))),rng.uniform(.0008,.0019)*np.array([.5,.9,1,1,1,.9,.7]),'few' if i%3 else 'loose',(.03,.55),flip=rng.random()<.5)
PIN=(946,236)   # where the last cell is silver
RIBBON=(400,740)   # the rows of the last cell that are dyed cloth
# Combed from the whole hairline and the parting to one spot at the nape: for each root, which way its hair sets out and from where it comes in. The place runs from the nape (0) round the ear (.28 to .38) and the temple to the middle of the brow (.7), then back along the parting to the crown (1).
SWEPT=np.array([[0,0,0,-.10,0,-.15,.05],[.14,.05,-.05,-.30,-.3,-.10,.05],[.28,0,.05,-.60,-.5,.10,.10],[.38,-.08,.30,-.50,-.6,.20,.10],[.50,-.15,.12,-.60,-.6,.30,.10],[.62,-.45,0,-.45,-.55,.40,.05],[.70,-.70,-.05,-.30,-.5,.50,0],[.85,-.75,-.10,-.35,-.35,.60,0],[1,-.05,-.10,-.50,0,.60,0]])
LOW=np.array([[0,-.026,.008],[0,-.026,.008],[0,-.026,.009],[0,-.025,.011],[0,-.024,.0125],[0,-.024,.0110],[0,-.019,.0085],[0,-.014,.004],[0,-.008,.001]])
# The styles combed back without a fringe: how the hairline differs from `LINE`, where the hair is gathered (height, and how far to each side of the middle it ends), how full the crown is.
COMBS=dict(f_daenggi=dict(down=LOW+np.array([[0,-.005,.001],[0,-.005,.001],[0,-.005,.002],[0,-.004,.003],[0,-.003,.003],[0,-.001,.002],[0,0,.001],[0,0,0],[0,0,0]]),at=1.537,wide=0.,full=1.),f_jjok=dict(down=LOW,at=1.553,wide=.012,full=1.15),f_eonjun=dict(down=LOW,at=1.572,wide=.052,full=.6),m_chonggak=dict(down=LOW*[1,.8,.9]+np.array([[0,0,0]]*5+[[0,-.003,.002],[0,-.006,.003],[0,-.008,.002],[0,-.006,0]]),at=1.535,wide=0.,full=1.))
TIED=dict(down=LOW,wide=0.,full=1.,tie=True)   # drawn up to the band of a tail
COMBS.update(f_ponytail_swept=dict(TIED),f_bun_swept=dict(TIED,bun=True))   # `part`: how far to the side it is parted, `back`: not parted at all
def thin(H,K,rng,root,low,side,n=110):
    "At the nape the hair thins out downwards: fine hairs from under the edge, `low` metres below it."
    for i in range(n):
        d=root(); long=low(d)*rng.uniform(.25,1.15); q=np.linspace(0,1,6); y=-long+(long+.011)*q; D=unit(d[None]+np.c_[rng.uniform(-.16,.10)*long*(1-q)/.1,y/.1,0*q]); P=H.at(D,.0005+.0012*q); o=H.out(D); P,o=(P*[-1,1,1],o*[-1,1,1]) if side<0 else (P,o); K.lay(P,unit(o),rng.uniform(.0014,.0030)*np.interp(q,[0,.5,1],[.30,1,1]),'few' if i%3==0 else 'loose',(.04,.5),flip=i%2)
def swept(H,K,rng,A,neck,line,name):
    "Parted in the middle, no fringe, drawn back over the ears: into one plait with a ribbon, a knot with a pin at the nape, or under a plait laid round the head."
    O=H.O; M=np.array([-1,1,1]); Y=COMBS[name]; ring=Y['wide']>.03; tie,back,part=Y.get('tie'),Y.get('back'),Y.get('part',0.); axis=unit(np.array([0,.80,-.60])); knot=H.at(axis[None],.007)[0] if tie else H.at(unit(np.array([[0,Y['at']-O[1],-.105]])),.010)[0]; _,p=H.polar(line(np.array([0.]))); p0=float(p[0]); off=Pi(SWEPT[:,0],SWEPT[:,1:],axis=0)
    top=np.radians(112); P1=1. if back else .7   # where along `w` the hairline ends and the parting begins
    s0=0.
    if part: us=np.linspace(0,.12,1001); s0=float(us[np.abs(line(us)[:,0]+part).argmin()])
    def root(w,side=1):
        if w<P1 or back:
            if not part: return line(np.array([.5*(1-w/P1)]))[0]
            q=.5+((s0 if side>0 else -s0)-.5)*w/P1; return line(np.array([abs(q)]))[0]*(1 if q>=0 else np.array([-1,1,1]))
        if tie: u=(w-P1)/(1-P1); q=line(np.array([s0]))[0]*(1 if side>0 else np.array([-1,1,1])); g=unit(axis*[1,1,1]); return unit(q*(1-.80*u)+g*.80*u-np.array([.0035*(1-S(.3,.6,u))-.016*S(.35,.75,u),0,0]))   # along the way its hair goes
        u=(w-P1)/(1-P1); e=p0+(top-p0)*u; x=-.003-side*part*(1-S(0,1.3,u)); return unit(np.array([x,np.sin(e),np.cos(e)]))
    ears=lambda side:[float(np.abs(np.linspace(0,P1,701)[np.abs(np.array([root(w_,side) for w_ in np.linspace(0,P1,701)])-unit((LINE+np.r_[Y['down'],np.zeros((len(LINE)-9,3))])[k]-O)).sum(1).argmin()])) for k in(12,8)]   # from behind the ear to before it
    rough=lambda q:.012*np.sin(q*31+.7)+.007*np.sin(q*73+2.1)+.003*np.sin(q*151+.4)-.020*np.exp(-((abs(q)-.50)/.06)**2)
    def goal(w): x=Y['wide']*np.interp(w,[0,.16,.30,.50,.70,1.],[0,.75,1.,1.,.62,0]); return unit(knot-O+np.array([-x,.30*x*x/max(Y['wide'],1e-6),.55*x*x/max(Y['wide'],1e-6)]))
    def strand(w,kind,lift,side,t0=0.,wide=.007,t1=1.,J=18,v=(0,.62)):
        t=np.linspace(t0,t1,J) if kind else np.r_[0,.007,.018,.035,np.linspace(.065,1,J-4)]; r=root(w,side)+np.array([.010*S(.05,0,w),0,0]); g=goal(w); a=off(w); u_=S(.25,.65,(w-P1)/(1-P1)) if tie and not back else 0.
        if tie: r=unit(r+unit(r-g*(r@g))*(rough(w*side)*S(.0,.03,w)*S(P1+.02,P1-.02,w)))   # no hairline is drawn with a ruler
        c0=unit(r+a[:3]*.62); c3=unit(g+a[3:]*(.80 if not ring else .80*S(.25,.5,w)*np.array([.5,1,1])))
        if tie:   # up and back to the band, those beside the parting first a little down to their side
            m=unit(r+g); away=np.array([-1,-.10,0])*(0 if back else .24*S(.50,.74,w)*(1-S(.72,.97,w))); c0=unit(r*.60+m*.40+away+np.array([-.05,-.10,0])*S(.30,.55,w)*(not back)); c3=unit(g*.55+m*.45+away*.25)
        u=t[:,None]; d=unit((1-u)**3*r+3*u*(1-u)**2*c0+3*u*u*(1-u)*c3+u**3*g); az,el=H.polar(d)
        shut=S(.74,.86,w) if not tie else 1.; w_=w if not tie else .2; h=.0016+(.0075+.0050*shut)*S(.70,.84,w_)*(S(0,.05,t)*(1-shut)+shut)+.0020*S(.66,.80,w_)+(.0070*S(.50,.85,w)*S(.0,.22,t)*S(1.,.45,t) if back else 0.)+(.0022+Y['full']*(.0060*S(np.radians(35),np.radians(85),el)+.0062*S(np.radians(8),np.radians(50),el)*(.45+.55*S(.55,.15,np.abs(d[:,0]))))+.0045*S(1.5,2.4,np.abs(az))*S(.62,.30,np.abs(d[:,0])))*S(0,.26+.3*S(.68,.8,w_),t+.30*u_)+lift*S(0,.12,t)
        if tie: q=S(.35,.95,t); h=(h-lift*.9*u_)*(1-.16*u_)*(1-.55*S(P1,P1+.20,w)*(not back)*S(.8,.2,t)*(1-u_))*(1-q)+(.0075+lift)*q   # down to the band
        P=H.at(d,h); h=h-.0150*S(1.538,1.552,P[:,1])*S(1.6045+.003*(name[0]=='m'),1.5975+.003*(name[0]=='m'),P[:,1])*S(.013,.019,P[:,2])*S(.0465,.0420,P[:,2]); P=H.at(d,h)   # under the ear it lies in the skin, or it shows in the hollow of the ear
        if tie: th_=np.pi*min(1,w); end=knot+.0110*(np.array([-np.sin(th_),0,0])+np.cos(th_)*np.array([0,-axis[2],axis[1]])*-1); k=S(.62,1.,t)[:,None]; P=P*(1-k)+(end+(P-knot)*.22*(1-k))*k
        elif not ring: k=S(.74,1.,t)[:,None]; kn=knot+[-Y['wide']*np.sin(np.pi*min(1,w)),0,0]; P=P*(1-k)+(kn+(P-kn)*.46)*k+np.array([0,-.018,-.002])*S(.84,1.,t)[:,None]
        if kind is None:
            if tie: P=P+np.c_[.0050*S(.06,0,w)*(1-S(.75,1.,t)),0*t,0*t]   # the halves lie over each other down the back of the head, or the scalp shows between them
            return (P*M if side<0 else P),0*t
        P=np.stack([gaussian_filter(P[:,q],.8,mode='nearest') for q in range(3)],1); o=H.out(d); P,o=(P*M,o*M) if side<0 else (P,o); x=np.linspace(0,1,J); K.lay(P,unit(o),wide*np.interp(x,[0,.12,.6,1],[.5,1,.9,.5]),kind,v,flip=rng.random()<.5)
    for side in(1,-1):
        ear=ears(side)
        drape(H,K,lambda w:strand(w,None,0.,side),neck,n=96,bare=True,soft=(250,.0140 if tie else .0100),parted=not back,join=not tie or bool(back))
        for i in range(48): strand(np.clip((i+.5+rng.uniform(-.4,.4))/48,.01,.985),'loose',.0021+rng.uniform(0,.0008),side)
        for i in range(380 if tie else 130):   # the hairline is not a cut edge: short fine hairs, some a little lower than the rest
            w=rng.uniform(.0,P1) if i<130 else P1*(1-.5*rng.random()**1.2)
            if ear[0]<w<ear[1]: continue   # not across the ear
            strand(w,'few' if i%3 else 'loose',.0004+rng.uniform(0,.0008),side,-rng.uniform(.0,.030) if i<130 else .07-.125*rng.random()**1.15,rng.uniform(.0010,.0021) if i<130 else rng.uniform(.0009,.0028),rng.uniform(.10,.22) if i<130 else rng.uniform(.16,.42),7,(.03,.55))
        thin(H,K,rng,lambda:root(ear[0]*.86*rng.random(),side)+np.array([.002,0,0]),lambda d:(1.5 if ring else 1.)*(.0045+.0095*np.exp(-((np.abs(d[0])-.30)/.13)**2)),side)
        b0=root(ear[1]+.012,side)
        for i in range(26):   # down before the ear the hair ends in a soft point
            f=rng.random(); e=H.O+b0*0+H.at(unit(b0+np.array([0,.06*(f-.1),.10*(f-.25)]))[None],np.array([.0008]))[0]-H.O; q=np.linspace(0,1,7); long=rng.uniform(.008,.022)*(1-.5*abs(f-.3)); y=e[1]+.004-long*q; z=e[2]-.0045*q*q*rng.uniform(-.2,1.2)+rng.uniform(-.001,.001); P=np.c_[[-beside(H,a_,b_,.0009) for a_,b_ in zip(y,z)],y,z]; P=P*M if side<0 else P; K.lay(P,unit((P-O)*[1,0,.3]),rng.uniform(.0010,.0018)*np.linspace(1,.4,7),'few' if i%2 else 'loose',(.05,.95),flip=i%2)
        if ring: [strand(w,'full2',.0006+.05*w,side,wide=.006,v=(.06,.6)) for w in(0.,.008,.018)]   # no gap between the halves in the middle of the nape
    if name=='f_jjok': nape(H,K,rng,knot)
    elif ring: wreath(H,K)
    elif Y.get('bun'): bun(H,K,np.random.default_rng(5),A,neck,A,H.at(axis[None],.007)[0])
    elif tie: tail(H,K,knot,axis,np.array([0,-axis[2],axis[1]]),neck,rng.uniform)
    else: plait(K,rng,A,knot,neck,1,one=.37 if name=='f_daenggi' else .31)
def nape(H,K,rng,knot):
    """A flat knot at the nape: the hair twisted into a rope and wound round and round, a silver pin through it from side to side."""
    ax=unit(np.array([0,-.26,-1.])); u=np.array([1.,0,0]); v=np.cross(ax,u); mid=knot+np.array([0,-.006,.0025])
    def wound(a0,turns,R0,R1,z0,z1,fat,c=0.,strip=0,twist=0.,sink=.006):
        J=int(34*turns)+10; q=np.linspace(0,1,J); th=a0+2*np.pi*turns*q; R=R0+(R1-R0)*q; L=mid+(np.cos(th)*R*1.10)[:,None]*u+(np.sin(th)*R+c)[:,None]*v+(z0+(z1-z0)*q-sink*S(.25,0,q)-sink*S(.75,1,q))[:,None]*ax; tube(K,L,np.broadcast_to(ax,L.shape),fat*np.interp(q,[0,.2,.5,.8,1],[.35,.85,1,.85,.35]),.86,strip,twist)
    wound(2.2,1.15,.0222,.0210,-.001,.004,.0172,twist=.35); wound(2.45,.60,.0140,.0125,.0150,.0180,.0134,.0005,1,.25,.012)   # one turn at the head, a shorter one over its upper half
    n,N=9,20; q=np.linspace(0,1,n); p=np.linspace(0,2*np.pi,N+1); r=np.sin(q*1.75)*.0180; z=.0060+np.cos(q*1.75)*.0190; c=.0088-.0080*(1-S(0,.9,q))   # the end of it turned in: a dome whose hairs all come out of one place near its upper edge
    Z=mid+(np.cos(p)[None]*r[:,None]*1.08)[...,None]*u+(np.sin(p)[None]*r[:,None]+c[:,None])[...,None]*v+z[:,None,None]*ax; m0=mid+.0068*v+.004*ax; closed(K,Z,np.broadcast_to(m0,(n,3)),lambda m,j:((1-np.abs(2*np.mod(2*j/N,1)-1))*(CELL-10)+5,(.18+.16*q[m])*(SIZE[1]-6)+3))
    for i in range(14):   # a few hairs round it
        a=rng.uniform(0,2*np.pi)+np.linspace(0,1,9)*rng.uniform(.6,1.3); R=.0322+.0016*rng.random(); z=rng.uniform(.006,.012); P=mid+(np.cos(a)*R*1.08)[:,None]*u+(np.sin(a)*R)[:,None]*v+z*ax; K.lay(P,unit(P-mid+ax*.02),.0022,'few' if i%2 else 'loose',(0,1))
    y=mid+np.array([0,-.004,.001]); N=10; p=np.linspace(0,2*np.pi,N+1)
    e=np.array([-.0560,-.0558,-.0545,-.0520,-.0500,.0500,.0520,.0545,.0558,.0560]); rad=np.array([.0004,.0016,.0027,.0027,.0019,.0019,.0027,.0027,.0016,.0004]); Z=y+e[:,None,None]*u+rad[:,None,None]*(np.cos(p)[None,:,None]*v+np.sin(p)[None,:,None]*ax); closed(K,Z,np.broadcast_to(y+e[:,None]*u,(len(e),3)),lambda m,j:(PIN[0]+j*2.4,PIN[1]+m*6.))
def wreath(H,K):
    """A thick plait laid round the head like a wreath: behind the parting in front, over the ears' tops and low across the back."""
    J=190; a=np.linspace(0,2*np.pi,J); front=np.array([0,.098,.036]); back=np.array([0,-.034,-.068]); m,h=(front+back)/2,(front-back)/2; d=unit(m+np.cos(a)[:,None]*h+np.sin(a)[:,None]*np.array([.0840,0,0])); r=.0138-.0016*np.cos(a); L=H.at(d,.0045+r*(.50-.28*np.sin(a)**2)); L=np.stack([gaussian_filter(L[:-1,k],2.,mode='wrap') for k in range(3)],1); L=np.r_[L,L[:1]]; way=np.r_[0,np.cumsum(np.linalg.norm(np.diff(L,axis=0),axis=1))]; L=np.stack([np.interp(np.linspace(0,way[-1],J),way,L[:,k]) for k in range(3)],1); o=H.out(unit(L-H.O)); tg=unit(np.gradient(np.r_[L[-2:-1],L,L[1:2]],axis=0)[1:-1]); u=unit(np.cross(tg,o)); braid(K,L,u,np.cross(u,tg),r,8.,J,0*a)
def closed(K,Z,mid,at,run=0.,M=None):
    """The skin of something round: rings `Z` of corners round the points `mid`, its faces outward; `at(ring, corner)` is the place in the picture."""
    J,N=Z.shape[0],Z.shape[1]-1; i=np.arange(J*(N+1)).reshape(J,N+1)[:-1,:-1].ravel(); f=(i[:,None,None]+np.array([[0,1,N+2],[0,N+2,N+1]])).reshape(-1,3); z=Z.reshape(-1,3); m=np.repeat(mid,N+1,0)
    if M is not None: z,m=z*M,m*M
    nr=np.cross(z[f[:,1]]-z[f[:,0]],z[f[:,2]]-z[f[:,0]]); f=f[:,::-1] if (nr*(z[f].mean(1)-m[f].mean(1))).sum()<0 else f; x,y=at(f//(N+1),f%(N+1)); K.mesh(z,f,np.stack([x+0.*f,y+0.*f],-1),np.repeat(np.broadcast_to(run,(J,)),N+1))
def tube(K,L,out,r,flat=.84,strip=0,twist=0.,run=0.,M=None,N=10):
    """A whole round strand of hair along `L`, not strips round nothing: those let the light through and frayed at every crossing."""
    tg=unit(np.gradient(L,axis=0)); a=unit(np.cross(tg,out)); b=np.cross(a,tg); th=2*np.pi*np.arange(N+1)/N; s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(L,axis=0),axis=1))]; go=.16+.44*np.abs(np.mod(s*1.15/.20+strip*.37,2)-1); ph=th[None]+2*np.pi*twist*(s/s[-1])[:,None]
    Z=L[:,None]+(a*r[:,None])[:,None]*np.cos(th)[None,:,None]+(b*(r*flat)[:,None])[:,None]*np.sin(th)[None,:,None]; x=(1-np.abs(2*np.mod(np.arange(N+1)[None]/N+twist*(s/s[-1])[:,None],1)-1)) if twist else np.broadcast_to(1-np.abs(2*np.arange(N+1)/N-1),(len(L),N+1)); closed(K,Z,L,lambda m,j:(x[m,j]*(CELL-10)+5+(strip%2)*CELL,go[m]*(SIZE[1]-6)+3),run,M)
def braid(K,c,U,V,R,turns,J,run,M=None,close=1.,size=1.):
    """Three strands laid over each other along `c`; `U` is across, `V` away from what it lies on."""
    q=np.linspace(0,1,J)
    for k in range(3): ph=2*np.pi*(turns*q+k/3); line=c+U*(np.sin(ph)*R*.60*close)[:,None]+V*(np.sin(2*ph)*R*.50*close)[:,None]; tube(K,line,V,R*.72*(1+.05*np.abs(np.sin(ph))),.833,k,0.,run,M)
def plait(K,rng,A,knot,neck,side,one=0.):
    """Three strands laid over each other, from behind the ear over the shoulder onto the chest, tied near the end."""
    M=np.array([-1,1,1]) if side<0 else np.array([1,1,1]); t=cKDTree(A); ctl=np.array([knot,knot+[-.003,-.024,.010],[-.063,1.502,.027],[-.065,1.472,.052],[-.066,1.436,.084],[-.066,1.400,.112],[-.065,1.342,.140]]); w=np.r_[0,np.cumsum(np.linalg.norm(np.diff(ctl,axis=0),axis=1))]; w/=w[-1]; n=90; L=np.stack([Pi(w,ctl[:,k])(np.linspace(0,1,n)) for k in range(3)],1)
    if one:   # down the middle of the back, as far off it as it is thick
        y=np.linspace(0,one,n); near_=[A[(np.abs(A[:,0])<.022)&(np.abs(A[:,1]-(knot[1]-q))<.014)][:,2] for q in y]; z=gaussian_filter(np.array([a_.min() if len(a_) else 9. for a_ in near_]),2.,mode='nearest')-.0135; L=np.c_[0*y,knot[1]-y,np.minimum(z,knot[2]-.10*y*S(.09,.0,y))]; M=np.array([1,1,1])
    for _ in range(0 if one else 60):   # lie on the clothes, not in them
        d,i=t.query(L,k=6); m=A[i].mean(1); far=np.linalg.norm(L-m,axis=1); mid=np.array([0,0,.02])*1.; o=unit(np.c_[L[:,0]*.25,np.full(n,.02),np.interp(L[:,1],[1.40,1.50],[.07,.030])]); push=np.clip(.0150-far,0,.004)*S(4,24,np.arange(n)); L=L+o*push[:,None]; L[1:-1]=.5*L[1:-1]+.25*(L[:-2]+L[2:])
    L=np.stack([gaussian_filter(L[:,k],2.5,mode='nearest') for k in range(3)],1);
    size=np.linalg.norm(np.diff(L,axis=0),axis=1).sum(); s=np.linspace(0,1,n); tg=unit(np.gradient(L,axis=0)); face=unit(np.c_[np.full(n,-.75),np.full(n,.15),np.interp(s,[0,.35,1],[.30,.70,1.0])] if not one else np.c_[np.zeros(n),np.full(n,.2),-np.ones(n)]); u=unit(np.cross(tg,face)); v=np.cross(u,tg); band=.76 if one else .80; J=84 if one else 60; turns=size*band/(.060 if one else .062)
    r=np.interp(s,[0,.03,.09,.5,band-.03,band,band+.09,1],[.0110,.0122,.0132,.0118,.0092,.0040,.0085,.0045] if one else [.0062,.0092,.0130,.0118,.0092,.0040,.0085,.0045])*(1.12 if one else 1.)
    q=np.linspace(0,band,J); on=lambda Y:np.stack([np.interp(q,s,Y[:,a]) for a in range(3)],1); braid(K,on(L),on(u),on(v),np.interp(q,s,r),turns,J,.06+q*size,M,np.interp(q,[0,.05,band-.03,band],[.7 if one else .35,1,1,.3]),size)
    if one:   # the ribbon: wound round the end, and hanging from it
        N=12; p=np.linspace(0,2*np.pi,N+1); e=np.r_[band+np.array([-.030,-.029,-.012,.006,.018]),np.linspace(band+.035,1.,9)]; wide=np.r_[[.0050,.0088,.0092,.0086,.0066],np.linspace(.0085,.0175,9)]; flat_=np.r_[[.0050,.0082,.0086,.0080,.0060],np.linspace(.0052,.0030,9)]; at_=lambda Y:np.stack([np.interp(e,s,Y[:,a]) for a in range(3)],1); fold=1+.35*np.sin(3*p)[None]*S(band,band+.1,e)[:,None]
        Z=at_(L)[:,None]+at_(u)[:,None]*(np.cos(p)*wide[:,None])[...,None]+at_(v)[:,None]*(np.sin(p)*flat_[:,None]*fold)[...,None]; m=len(e); i=np.arange(m*(N+1)).reshape(m,N+1)[:-1,:-1].ravel(); f=(i[:,None,None]+np.array([[0,1,N+2],[0,N+2,N+1]])).reshape(-1,3); z=Z.reshape(-1,3); mid_=np.repeat(at_(L),N+1,0); nr=np.cross(z[f[:,1]]-z[f[:,0]],z[f[:,2]]-z[f[:,0]]); f=f[:,::-1] if (nr*(z[f].mean(1)-mid_[f].mean(1))).sum()<0 else f
        K.mesh(z,f,np.stack([904+(f%(N+1))*9.,RIBBON[0]+8+(f//(N+1))*(RIBBON[1]-RIBBON[0]-16)/(m-1)],-1),np.repeat(.06+e*size,N+1)); return
    for i in range(34):   # the loose end
        th=rng.uniform(0,2*np.pi); k=np.sqrt(rng.random()); q=np.linspace(band-.02,1.-.13*rng.random()**1.2,9); R_=np.interp(q,s,r)*k; c=np.stack([np.interp(q,s,L[:,a]) for a in range(3)],1); U,V=(np.stack([np.interp(q,s,z[:,a]) for a in range(3)],1) for z in(u,v)); o=np.cos(th)*U+np.sin(th)*V; K.lay((c+o*R_[:,None])*M,o*M,np.linspace(.0042,.0008,9),'full2' if i%2 else 'loose2',(.1,1),run=.06+q*size)
    for i in range(16):
        q=np.linspace(0,1,8)*.12+rng.uniform(.03,.75); c=np.stack([np.interp(q,s,L[:,a]) for a in range(3)],1); th=rng.uniform(0,2*np.pi); U,V=(np.stack([np.interp(q,s,z[:,a]) for a in range(3)],1) for z in(u,v)); o=np.cos(th)*U+np.sin(th)*V; K.lay((c+o*(np.interp(q,s,r)*1.25)[:,None])*M,o*M,.0035,'wisp',(0,1),run=.06+q*size)
    p=np.linspace(0,2*np.pi,13); i=int(band*(n-1)); rings=[(-.0026,.0045),(-.0018,.0066),(.0018,.0066),(.0026,.0045)]; z=np.concatenate([L[i]+tg[i]*h+(np.cos(p)[:,None]*u[i]+np.sin(p)[:,None]*v[i])*r0 for h,r0 in rings]); f=np.array([t_ for g in range(3) for j in range(12) for t_ in((g*13+j,g*13+j+1,g*13+14+j),(g*13+j,g*13+14+j,g*13+13+j))]); nr=np.cross(z[f[:,1]]-z[f[:,0]],z[f[:,2]]-z[f[:,0]]); z=z*M
    nr=np.cross(z[f[:,1]]-z[f[:,0]],z[f[:,2]]-z[f[:,0]]); f=f[:,::-1] if (nr*(z[f].mean(1)-L[i]*M)).sum()<0 else f; K.mesh(z,f,np.stack([924+f%13*2.6,180+f//13*100.],-1),.06+band*size)
def brow(V,b,had,hold=.30):
    """Small bones for the fringe: chains side by side, joint 0 held by the head."""
    nc=BROWS; on=np.isfinite(b[:,0]); d,v=b[:,0],b[:,1]; u=np.clip((v-hold)/(1-hold),0,1)*(JOINTS-1); mid=(np.arange(nc)+.5)/nc*2-1; L=[]
    for q in range(nc):
        J=[]
        for k in range(JOINTS): w=np.exp(-((d[on]-mid[q])/(.9/nc))**2-((u[on]-k)/.5)**2)+1e-9; J.append((V[on]*w[:,None]).sum(0)/w.sum())
        L.append([[*map(lambda x:round(float(x),4),p),0.] for p in J])
    joints,B,R=had; n0=len(joints); B=B.astype(int); W=R.astype(float)/255; x=np.nan_to_num(np.clip((d-mid[0])/(mid[1]-mid[0]),0,nc-1)); u=np.nan_to_num(u); q0=np.clip(np.floor(x).astype(int),0,nc-2); fq=x-q0; k=np.clip(np.floor(u).astype(int),0,JOINTS-1); fk=np.where(k<JOINTS-1,u-k,0); free=on&(u>0)
    for a,(qq,wq) in enumerate(((q0,1-fq),(q0+1,fq))):
        for c,(kk,wk) in enumerate(((k,1-fk),(np.minimum(k+1,JOINTS-1),fk))): B[free,a*2+c]=np.where(kk==0,0,1+(n0+qq)*(JOINTS-1)+kk-1)[free]; W[free,a*2+c]=(wq*wk)[free]
    Q=np.floor(W*255).astype(int); Q[np.arange(len(V)),W.argmax(1)]+=255-Q.sum(1); return joints+L,B.astype('u1'),Q.astype('u1')
if __name__=='__main__':
    B=C.read('skin','top')
    for n in sys.argv[1:] or ['f_ponytail']: groom(n,*B)
