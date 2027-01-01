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
        q=np.linspace(0,1,J); far=q*1.22; end=(P[-1]-P[-3])/(q[-1]-q[-3]); L=np.stack([np.interp(far,q,P[:,k]) for k in range(3)],1)+np.maximum(0,far-1)[:,None]*end-P
        s.more.append(np.zeros((J*2,6)) if brow is None else np.c_[np.repeat(L,2,0),np.stack([-across*w*.55,across*w*.55],1).reshape(-1,3)])
    def mesh(s,Z,f,uv,run=0.): s.V.append(Z); s.T.append(f+s.n); s.U.append(uv); s.n+=len(Z); s.run.append(np.full(len(Z),float(run))); s.b.append(np.full((len(Z),2),np.nan)); s.more.append(np.zeros((len(Z),6)))
    def all(s): return np.concatenate(s.V),np.concatenate(s.T),np.concatenate(s.U),np.concatenate(s.run),np.concatenate(s.b)
def arc(a,c,b,t):
    """A bow on the sphere from `a` by way of `c` to `b`."""
    t=t[:,None]; return unit((1-t)**2*a+2*t*(1-t)*c+t*t*b)
# ---- the styles --------------------------------------------------------------------------------------------------------------------------------------
# The hairline, read off the reference sheet with its own cameras (right half; the left is its mirror): from the spot over the forehead where all hair parts, round the temple, before the ear, over and behind it, to the nape.
LINE=np.array([[0,1.6880,.1120],[-.0195,1.6850,.1110],[-.0400,1.6765,.1010],[-.0560,1.6630,.0915],[-.0660,1.6455,.0835],[-.0715,1.6280,.0755],[-.0727,1.6110,.0680],[-.0730,1.5950,.0610],[-.0735,1.5950,.0540],[-.0735,1.6030,.0440],[-.0734,1.6080,.0330],[-.0720,1.6020,.0250],[-.0690,1.5870,.0200],[-.0630,1.5640,.0170],[-.0540,1.5430,.0110],[-.0370,1.5290,.0010],[-.0180,1.5270,-.0060],[0,1.5260,-.0070]])
SPOT=np.array([0,1.6910,.1070]); TIE=np.array([0,1.7040,.0040])
def groom(name,skin,top):
    P,F,D=skin; X=P+sum(D[k] for k in C.WORN['f']); c,R,off=C.place('f',X); A=np.r_[X,top[0]+sum(top[2][k] for k in C.WORN['f'] if k in top[2])]; A=A[(A[:,1]>1.)&(np.abs(A[:,0])<.24)]; neck=off[1]-3.6*c
    O=np.array([0,1.612,.047]); H=Head(X,F,O); K=Cards(); rng=np.random.default_rng(11); tie=unit(TIE-O); spot=unit(SPOT-O)
    LN=LINE+np.interp(np.arange(len(LINE)),np.arange(7),[*PARTED.get(name,dict(down=(.001,.009,.011,.007,.003,0))).get('down'),0])[:,None]*[0,-1.,.28]; L=np.r_[LN,LN[-2:0:-1]*[-1,1,1]]; w=np.r_[0,np.cumsum(np.linalg.norm(np.diff(np.r_[L,L[:1]],axis=0),axis=1))]; w/=w[-1]; Lc=np.r_[L,L[:1]]; line=lambda u:unit(np.stack([np.interp(np.mod(u,1),w,gaussian_filter(Lc[:,k],.6,mode='wrap') if 0 else Lc[:,k]) for k in range(3)],-1)-O)
    high=PARTED.get(name,{}).get('high',0); puff=.0045 if name=='f_bun' else 0.
    def swell(d):   # how far the combed hair stands off the skull: most on top, little at the edge of the face
        az,el=H.polar(d); return .0012+high*S(np.radians(15),np.radians(78),H.polar(d)[1])+puff*S(np.radians(5),np.radians(35),H.polar(d)[1])+.0085*S(np.radians(25),np.radians(75),el)+.0030*S(1.4,2.4,np.abs(az))*S(np.radians(70),np.radians(20),el)
    burn=w[7]; edge=lambda p,inn=0.:unit(unit(line(p*burn))*(1-inn)+tie*inn)   # down the temple: 0 the spot, 1 before the ear (the right half)
    over=unit(np.array([-.0790,1.6330,.016])-O); cap=unit(tie+np.array([0,.5,.2]))
    def bow(r,c0,c3,t): t=t[:,None]; return unit((1-t)**3*r+3*t*(1-t)**2*c0+3*t*t*(1-t)*c3+t**3*tie)
    def sweep(q,t):
        """One family of curves covers the front half: from the spot over the forehead to the band. 0 runs straight back over the crown; 1 falls along the edge of the face to before the ear, turns over it and rises. Nothing in it crosses."""
        q=max(q,0.); r=unit(edge(.02+.07*q)+np.array([0,.02,.03])*(1-q)); m0=unit(np.array([-.015,1.,.35])); m3=unit(np.array([-.01,1.,-.18])); e1=unit(edge(min(.50+.28*q,1.2))+np.array([-.10,-.16,.0])*q); e3=unit(over*1.+np.array([-.10,-.34,-.20])*q); k=S(0,1,q)*.5+q*.5
        return bow(r,unit(m0*(1-k)+e1*k),unit(m3*(1-k)+e3*k),t)
    def behind(a,t):   # the back half: up to the band
        g=np.sin(abs(np.arctan2(a[0],a[2]))); o=np.array([np.sign(a[0])*.16*g,-.02,0]); return bow(a,unit(a*.66+tie*.34+o),unit(a*.30+tie*.70+o*.5),t)
    def height(d,t,lift): return (swell(d)*S(0,.22,t)+lift*.5)*(1-.55*S(.84,1.,t))+.011*S(.86,1.,t)**2
    if name in PARTED: return parted(name,H,K,rng,A,neck,X,D,F,c,off,line,edge,swell,burn)
    # 1. the scalp under it all: dark, so that no skin shines through, thinning out at the hairline
    n_,m_=72,12; u=np.linspace(0,1,n_+1); B=line(u); B=unit(B+unit(B-tie)*.02); tt=np.linspace(0,1,m_)**1.1; G=np.stack([unit(B*(1-t)+unit(tie+np.array([0,.55,.25]))*t) for t in tt]); Z=H.at(G,.0012+0*G[...,0]); I=np.arange(m_*(n_+1)).reshape(m_,n_+1); f,uv=[],[]
    for i in range(m_-1):
        for j in range(n_):
            q=[(i,j),(i,j+1),(i+1,j+1),(i+1,j)]; at=[((j+b-j)*(CELL-8)/1.+4 if 0 else ((j%4)+(b-j))*(CELL-8)/4+4,(.0+.16*tt[a] if 0 else np.interp(tt[a],[0,.10,1],[0,.16,.55]))*(SIZE[1]-6)+3) for a,b in q]
            for o in((0,1,2),(0,2,3)): f.append([I[q[x]] for x in o]); uv.append([at[x] for x in o])
    f=np.array(f); z=Z.reshape(-1,3); nr=np.cross(z[f[:,1]]-z[f[:,0]],z[f[:,2]]-z[f[:,0]]); fl=(nr*(z[f].mean(1)-O)).sum(1).mean()<0; uv=np.array(uv); K.mesh(z,f[:,::-1] if fl else f,uv[:,::-1] if fl else uv)
    M=np.array([-1,1,1])
    def card(way,kind,wide,lift,t0=0.,t1=1.,J=13,v=(0,.62),side=1):
        t=np.linspace(t0,t1,J); d=way(t); d=d*M if side<0 else d; u=np.linspace(0,1,J); h=height(d,t if t0<.02 else np.maximum(t,.25),lift)*(1 if t0<.02 else S(-.05,.22,u)*1.1-.1); K.lay(H.at(d,h),H.out(d),wide*np.interp(t,[0,.10,.6,1],[.55,1,.85,.30]),kind,v,flip=rng.random()<.5)
    full=lambda:'full' if rng.random()<.5 else 'full2'; loose=lambda:'loose' if rng.random()<.5 else 'loose2'
    # 2. cards that cover, those that start nearest the band first, so that the hair from the face lies over them; 3. looser ones over them
    for t0,n,lift,kind in((.50,13,.0004,full),(.26,17,.0012,full),(.02,24,.0022,full),(.34,16,.0032,loose),(.10,24,.0036,loose),(0.,34,.0040,loose)):
        for side in(1,-1):
            for i in range(n): q=(i+.5+rng.uniform(-.35,.35))/n*(1.06 if kind is full else 1.22); a0=max(0.,t0+rng.uniform(-.06,.06)) if t0>.02 else 0.; card(lambda t,q=q:sweep(q,t),kind(),rng.uniform(.0062,.0085),lift+rng.uniform(0,.0007),t0=a0,side=side,J=int(round(16-9*a0)))
    for s_,n,lift,kind in((.62,16,.0004,full),(.34,26,.0012,full),(.10,36,.0020,full),(.30,22,.0030,loose),(.02,46,.0032,loose)):
        for i in range(n): uu=burn*1.04+(1-burn*2.08)*(i+.5+rng.uniform(-.35,.35))/n; a=unit(line(uu)*(1-s_)+cap*s_); card(lambda t,a=a:behind(a,t),kind(),rng.uniform(.0060,.0082),lift+rng.uniform(0,.0007),J=int(round(11-5*s_)))
    # 4. the hairline: short fine hairs rooted on it and just outside it, lying the same way
    for side in(1,-1):
        for i in range(30): p=rng.uniform(.08,1.0); q=.55+.45*p; r=unit(edge(p)+unit(edge(p)-tie)*rng.uniform(-.005,.030)); t_=rng.uniform(.28,.5); g=sweep(1.0,np.linspace(.0,1,60)); n0=np.linalg.norm(g-r,axis=1).argmin(); off_=r-g[n0]; tt0=n0/59.; card(lambda t,o_=off_,a=tt0,l=t_:unit(sweep(1.0,np.clip(a+t*l,0,1))+o_*(1-t[:,None])),'few' if i%3 else 'loose2',rng.uniform(.0035,.006),.0024+rng.uniform(0,.0015),J=8,v=(0,1),side=side)
    for i in range(90): uu=burn+(1-burn*2)*(i+rng.uniform(0,1))/90; a=unit(line(uu)+unit(line(uu)-tie)*rng.uniform(-.01,.030)); card(lambda t,a=a:behind(a,t),'few' if i%3 else 'loose2',rng.uniform(.0035,.0055),.0016+rng.uniform(0,.0015),t1=rng.uniform(.3,.6),J=7,v=(0,1))
    # 5. single hairs that stand off
    for i in range(44):
        q=rng.uniform(0,1.05); a=rng.uniform(0,.4); card(lambda t,q=q:sweep(q,t),'wisp',rng.uniform(.004,.007),.0052+rng.uniform(0,.0035),t0=a,t1=rng.uniform(.6,.95),v=(0,1),side=1 if i%2 else -1,J=11)
    fringe(H,K,rng,edge,.8 if name=='f_bun' else 1.); (bun if name=='f_bun' else tail)(H,K,rng,A,neck,X); done(name,K,X,D,c,off,neck,H,A)
def sliders(name,V,H,A):
    "Two more shapes: `flat`, the crown pressed to the skull, and `grow`, hanging hair a third longer, lying on the back or the chest it then reaches."
    d=unit(V-H.O); h=np.linalg.norm(V-H.O,axis=1)-H.far(d); flat=-d*(.62*np.maximum(0,np.minimum(h,.03)-.0042)*S(1.60,1.66,V[:,1]))[:,None]; grow=np.zeros_like(V)
    low=V[:,1]<1.55; Q=V[low].copy(); y=Q[:,1]; Q[:,1]=y-(1.55-y)*.27; gx=np.round(Q[:,0]/.006).astype(int); gy=np.round(Q[:,1]/.006).astype(int); seen={}
    for i,(a,b) in enumerate(zip(gx,gy)):
        if (a,b) not in seen: k=(np.abs(A[:,0]-a*.006)<.014)&(np.abs(A[:,1]-b*.006)<.014); seen[a,b]=A[k][:,2].min() if k.any() else 9
        back=seen[a,b]
        if name in('f_long','f_ponytail') and Q[i,2]<.0: Q[i,2]=min(Q[i,2],back-.010+.25*min(0,Q[i,2]-back))
    grow[low]=Q-V[low]; return dict(flat=flat,grow=grow)
def done(name,K,X,D,c,off,neck,H=None,A=None):
    V,T,uv,run,b=K.all(); lu,al=picture(); k=al>.5; lu=np.clip(lu/255*(.4/np.mean((lu[k]/255)**2.2)**(1/2.2))*255,0,255); img=np.dstack([lu,0*lu,0*lu,al*255]).round().astype(np.uint8)
    solid=list(KINDS).index('solid'); img[-16:,solid*CELL:,0]=10
    Image.fromarray(img,'RGBA').save(f'assets/models/hair/{name}.webp',quality=90,alpha_quality=95,exact=True,method=6)
    def bones(E): return brow(V,b,C.chains(name,V,E,X,c,off,neck,run) if name in C.LONG else ([],np.zeros((len(V),4)),np.tile([255,0,0,0],(len(V),1))))
    C.NOW[0]=name; E_=np.concatenate(K.more); C.EXTRA.clear(); C.EXTRA.update(fringe=E_[:,:3],sheer=E_[:,3:],**sliders(name,V,H,A)); C.MORE.update(cards=1); C.BROW['chains']=BROWS; C.pack(name,V,T,uv,img,X,D,neck,bones)
BROWS=6
def fringe(H,K,rng,edge,much=1.,hang=True,close=0,swell=None):
    """See-through: a few thin locks fall from the one spot over the forehead. The middle ones reach between the brows, the next lie over them, the outer ones sweep along the temple, and the last hang before the ear."""
    EE,AE=np.array([(e_,abs(a_)) for a_,e_ in(tuple(float(z[0]) for z in H.polar(edge(p)[None])) for p in np.linspace(0,1,40))]).T; k_=np.r_[True,np.diff(np.minimum.accumulate(EE))<0]; EE,AE=EE[k_],AE[k_]
    def lock(across,long,kind,wide,lift,J=15,hang=0.,top=None):
        # `across` -1..1: 0 the middle of the brow, 1 along the edge of the face. At each height it lies at that share of the way from the middle to the hairline, so the hairs fan out of the spot and never cross
        s=np.sign(across) or 1.; q=abs(across); q_=q; t=np.linspace(0,1,J); el0=EE[0]+np.radians((rng.uniform(5,11) if not close else rng.uniform(2,19))-9*q); el1=np.radians(np.interp(q,[0,.25,.5,.75,1],[-12,-8,-8,-16,-30]))-long; el=el0+(el1-el0)*t**1.05; q=q if top is None else top+(q-top)*np.linspace(0,1,J)**.62; drift=rng.normal(0,.030)*t**1.5+rng.normal(0,.018)*np.sin(np.pi*t); az=np.interp(-el,-EE,AE)*np.maximum(q*(1.02+.10*np.sin(np.pi*t)*(1-q))+drift,-.2); az=np.where(el<EE[-1],AE[-1]*q*1.02,az); az=gaussian_filter(np.r_[az,2*az[-1]-az[-2:-6:-1]],1.3,mode='nearest')[:J]; d=H.way(-az*s,el); h=np.interp(t,[0,.10,.3,.55,.8,1],[-.001,.0040,.0100,.0110,.0070,.0030])*(1-.6*q_)+lift+.0012+(.0065*S(.40,0,t) if close else 0); h=h if top is None or not close else (swell(d)*.92+.0014+lift)*S(-.01,.15,t)*(1-.45*S(.6,1.,t)); P=H.at(d,h)
        if hang>0:   # leaves the head and hangs
            e=P[-1]; m=max(4,int(hang/.012)); y=np.linspace(0,1,m+1)[1:,None]; way=unit(P[-1]-P[-2]); Q=e+np.c_[s*(.017*y**1.6+.0045*np.sin(np.pi*y*1.25)*(1+rng.uniform(-.6,.6))),-hang*y,-.016*y+.013*y**2+.006*np.sin(np.pi*y*rng.uniform(1.,1.7))]; P=np.r_[P,Q]; P=np.stack([gaussian_filter(P[:,k],1.2,mode='nearest') for k in range(3)],1); d=np.r_[d,np.repeat(d[-1:],m,0)]
        J2=len(P); v=np.linspace(0,1,J2); d=np.r_[H.out(d[:J]),d[J:]]; K.lay(P,d,wide*np.interp(v,[0,.15,.7,1],[.75,1,.85,.45]),kind,(0,1),flip=rng.random()<.5,brow=np.stack([np.full(J2,across),v],1))
    if close:   # hair parted in the middle falls straight from the parting to the temple and hides the corners of the forehead
        for s in(-1,1):
            for i in range(26): f=((i+rng.random())/26)**.9; lock(s*(.80+.22*f),-rng.random()*.10,'loose' if f>.25 else 'loose2',rng.uniform(.0065,.0085),rng.uniform(-.0015,.0005),top=.34+.66*f)
    some=lambda n:max(1,int(round(n*much)))
    for a in np.r_[np.linspace(-.56,.56,some(13)),rng.uniform(-.5,.5,5)]: lock(a+rng.uniform(-.045,.045),rng.uniform(-.13,.05),'few',rng.uniform(.0028,.0062),rng.uniform(0,.002))
    for a in np.linspace(-.62,.62,24): lock(a+rng.uniform(-.04,.04),rng.uniform(-.16,.06),'wisp',rng.uniform(.005,.008),rng.uniform(-.001,.003))
    # the roots: short hairs lie close together under the spot, so that the fringe comes out of the dark of the head and thins downwards
    for a in np.linspace(-.80,.80,30): lock(a+rng.uniform(-.03,.03),rng.uniform(-.25,.0),'veil',rng.uniform(.007,.010),rng.uniform(-.001,.001),J=11)
    # and from the middle to the curtain it grows thicker little by little, reaching the tail of the brow
    for s in(-1,1):
        for i in range(28): q=.50+.46*((i+rng.random())/28)**.62; lock(s*q,-rng.random()**1.4*(.35 if q<.75 else .15),'few' if i%3==0 or q>.85 else 'loose2' if q>.76 and i%3==1 else 'veil',rng.uniform(.006,.009),rng.uniform(0,.0025),J=11)
    # the curtain: thick at the edge of the face and thinner inwards, it falls from the spot across the corner of the forehead to the temple and before the ear
    for s in(-1,1):
        for i in range(some(44)): f=((i+rng.random())/some(44))**.9; lock(s*((.74+.28*f if close else .86+.16*f)+rng.uniform(-.02,.02)),-rng.random()**1.3*.30,'loose2' if rng.random()<1.3*f-.35 else 'few' if rng.random()<.8 else 'wisp',rng.uniform(.0045,.008),rng.uniform(0,.002),top=.22+.74*f if close else .30+.66*f)
    for s in(-1,1):
        for q in np.linspace(.55,1.0,12): lock(s*(q+rng.uniform(-.02,.02)),-rng.random()**.8*.42,'few' if q<.75 or rng.random()<.35 else 'loose2',rng.uniform(.005,.0085),rng.uniform(0,.002))
        for q in np.linspace(.74,.97,8): lock(s*(q+rng.uniform(-.02,.02)),-rng.random()*.25,'loose2' if rng.random()<.6 else 'few',rng.uniform(.006,.009),rng.uniform(0,.002))
        for q in np.linspace(.6,1.0,10): lock(s*(q+rng.uniform(-.03,.03)),rng.uniform(-.1,.1),'wisp',rng.uniform(.005,.008),.003)
        # the locks that hang before the ear: a few hairs held together, bending in under the cheekbone and out again
        if not hang: continue
        for a_,kind,w_,hang_ in((.97,'few',.0034,.100),(1.0,'few',.0030,.085),(.985,'loose2',.0020,.070),(.93,'few',.0028,.060),(1.02,'few',.0030,.045),(.95,'wisp',.0050,.110),(.99,'wisp',.0050,.090),(.91,'wisp',.0040,.075)): lock(s*(a_+rng.uniform(-.01,.01)),0.,kind,w_,.002,hang=hang_*rng.uniform(.92,1.08))
def tail(H,K,rng,A,neck,X):
    """The tail: out of the band, up and over, then straight down, a bundle of cards round one line."""
    P0=H.at(unit(TIE-H.O)[None],np.array([.011]))[0]; ax=unit(np.array([0,.62,-.78])); B=A[(A[:,2]<.02)&(np.abs(A[:,0])<.05)]; ys=np.arange(P0[1]+.02,neck-.17,-.01); deep=np.array([B[np.abs(B[:,1]-y)<.012][:,2].min() if (np.abs(B[:,1]-y)<.012).any() else np.nan for y in ys]); rest=np.nanmin(deep[ys<neck+.03])-.012; back=X[(X[:,1]>1.55)][:,2].min()
    end=neck-.125; K_=np.array([P0[1:],P0[1:]+ax[1:]*.016,[P0[1]+.016,P0[2]-.030],[P0[1]-.008,P0[2]-.052],[P0[1]-.045,z1:=min(P0[2]-.054,back-.015)],[neck+.062,z1*.97+rest*.03],[neck+.010,z1*.60+rest*.40],[neck-.055,rest-.002],[end,rest+.002]]); w=np.r_[0,np.cumsum(np.linalg.norm(np.diff(K_,axis=0),axis=1))]; size=w[-1]; w/=w[-1]; fine=np.linspace(0,1,80); ln=gaussian_filter(np.stack([Pi(w,K_[:,a])(fine) for a in(0,1)],1),[2.4,0],mode='nearest')
    wide=Pi([0,.04,.14,.35,.65,.88,1],[.0085,.0125,.026,.034,.037,.031,.014]); thick=Pi([0,.04,.14,.35,.65,.88,1],[.0085,.0115,.021,.024,.024,.017,.006]); J=18
    def one(th,r,kind,w_,end_,lift=0.):
        t=np.linspace(0,1,J)**1.25*end_; c=np.stack([np.interp(t,fine,ln[:,a]) for a in(0,1)],1); tg=unit(np.gradient(c,axis=0)); nz=np.stack([-tg[:,1],tg[:,0]],1); nz*=np.sign(nz[J//2]@np.array([0,-1.])); x=np.cos(th)*r*wide(t); z=np.sin(th)*r*thick(t); k=1+lift*S(.05,.3,t); sway=.0022*np.sin(t*6+th*3)*S(.1,.5,t); P=np.c_[x*k+sway,c[:,0]+nz[:,0]*z*k,c[:,1]+nz[:,1]*z*k]; out=unit(np.c_[np.cos(th)/wide(t),nz*(np.sin(th)/thick(t))[:,None]]); lay=P[:,1]<neck+.02
        K.lay(P,out,w_*np.interp(t/end_,[0,.08,.3,.8,1],[.38,.5,1,1,.7]),kind,(.06,1),run=t*size,flip=rng.random()<.5)
    for r,n,kinds in((.35,8,('full',)),(.62,18,('full','full2')),(.84,34,('full','full2')),(.97,38,('full2','loose')),(1.04,30,('loose','loose2'))):
        for i in range(n): one((i+rng.uniform(-.3,.3))/n*2*np.pi,r*rng.uniform(.96,1.04),kinds[rng.integers(len(kinds))],rng.uniform(.006,.0085),rng.uniform(.90,1.))
    for i in range(22): one(rng.uniform(0,2*np.pi),1.06,'few' if i%2 else 'wisp',rng.uniform(.004,.007),rng.uniform(.8,1.),rng.uniform(.03,.16))
    # the band
    b=np.linspace(0,2*np.pi,21); e=np.linspace(0,2*np.pi,9); o=np.array([0,*ln[3]]); tg=unit(ln[7]-ln[1]); u2=np.array([tg[1],-tg[0]]); ring=.0112; z=np.concatenate([np.array([[(ring+.0032*np.cos(q))*np.cos(p),*(o[1:]+u2*(ring+.0032*np.cos(q))*np.sin(p)+tg*(.0034*np.sin(q)+sh))] for p in b for q in e]) for sh in(-.0045,0,.0045)]); f=np.array([t_ for g in range(3) for i in range(20) for j in range(8) for t_ in((g*189+i*9+j,g*189+i*9+9+j,g*189+i*9+10+j),(g*189+i*9+j,g*189+i*9+10+j,g*189+i*9+j+1))]); nr=np.cross(z[f[:,1]]-z[f[:,0]],z[f[:,2]]-z[f[:,0]]); ctr=np.array([[ring*np.cos(p),*(o[1:]+u2*ring*np.sin(p))] for p in(b[:-1]+b[1:])/2]); mid=np.tile(np.repeat(ctr,16,0),(3,1))+np.repeat(np.array([[0,*(tg*sh)] for sh in(-.0045,0,.0045)]),320,0)
    if (nr*(z[f].mean(1)-mid)).sum()<0: f=f[:,::-1]
    for i in range(20):   # the hair of the head runs up into the band, so that one never looks through it
        p=2*np.pi*i/20; ray=np.array([np.cos(p),*(u2*np.sin(p))]); up=np.array([0,*tg]); at=lambda r,h:H.at(unit(o+ray*r-up*.010-H.O)[None],np.array([h]))[0]; P=np.stack([at(.034,.0075),at(.022,.0095),*(o+ray*r+up*h for r,h in((.0112,-.0050),(.0098,0.),(.0096,.0060),(.0100,.0120)))]); P[1:-1]=P[1:-1]*.6+.2*(P[:-2]+P[2:]); K.lay(P,np.repeat(ray[None],6,0),.0034,'full' if i%2 else 'full2',(.2,.6))
    K.mesh(z,f,np.broadcast_to(np.array([list(KINDS).index('solid')*CELL+CELL/2,SIZE[1]-6.]),(len(f),3,2)).copy())
def coil(K,rng,mid,ax,wide,deep,n=150):
    """A bun: hair wound round one axis, over and over, from its rim to the eye in the middle."""
    u=np.array([1.,0,0]); v=np.cross(ax,u); J=13
    def at(th,ph,r): return mid+(np.cos(ph)*wide*r)[:,None]*(np.cos(th)[:,None]*u+np.sin(th)[:,None]*v)+((np.sin(ph)*deep-.010*np.exp(-((np.pi/2-ph)/.33)**2))*r)[:,None]*ax
    for r,m,kinds in((.72,.30,('full',)),(.88,.34,('full','full2')),(1.,.36,('full','loose'))):
        for i in range(int(n*m)):
            th0=rng.uniform(0,2*np.pi); ph0=rng.uniform(-1.0,1.25); th=th0+np.linspace(0,1,J)*rng.uniform(1.3,2.2); ph=np.clip(ph0+np.linspace(-.12,.12,J)*3*rng.uniform(.3,1.)+.10*np.sin(th*1.+1.),-1.15,1.45); k=r*(1+.055*np.sin(ph*5.5+th*1.)); P=at(th,ph,k*np.interp(np.linspace(0,1,J),[0,.15,.85,1],[.95,1,1,.95])); K.lay(P,unit(P-mid),.0072*np.interp(np.linspace(0,1,J),[0,.2,.8,1],[.6,1,1,.6])*np.clip(np.cos(ph)*1.5,.35,1),kinds[rng.integers(len(kinds))],(0,.7),flip=rng.random()<.5)
    for i in range(26):
        th=rng.uniform(0,2*np.pi)+np.linspace(0,1,J)*rng.uniform(.8,1.6); ph=rng.uniform(-.8,1.)+np.linspace(-.3,.3,J)*rng.uniform(-1,1); P=at(th,ph,1.03+.10*rng.random()*np.sin(np.linspace(0,np.pi,J))); K.lay(P,unit(P-mid),.004,'wisp',(0,1))
def bun(H,K,rng,A,neck,X):
    P0=H.at(unit(TIE-H.O)[None],np.array([.006]))[0]; ax=unit(np.array([0,.66,-.75])); coil(K,rng,P0+ax*.022+np.array([0,.002,-.008]),ax,.0465,.036,190)
    mid=P0+ax*.022+np.array([0,.002,-.008])   # hairs that came loose: round the knot, at the nape and before the ear
    for i in range(20):
        u=unit(rng.normal(size=3)); v=unit(np.cross(u,rng.normal(size=3))); a=np.linspace(0,rng.uniform(1.2,2.2),9); r=.041+.013*np.sin(np.pi*np.linspace(0,1,9))*rng.uniform(.4,1.)+.004*np.linspace(0,1,9); o=np.cos(a)[:,None]*u+np.sin(a)[:,None]*v; P=mid+o*r[:,None]*np.array([1.,.88,1.])
        if P[:,1].min()>P0[1]-.012: K.lay(P,o,.0042,'wisp',(0,1))
    for i in range(16):
        s=1 if i%2 else -1; f=i/16; d=H.way(-s*np.radians(rng.uniform(108,172)),np.radians(rng.uniform(-44,-34))); e=H.at(d[None],np.array([.001]))[0]; n=8; y=np.linspace(0,1,n); long=rng.uniform(.018,.045); w=rng.uniform(-.006,.006); P=e+np.c_[d[0]*.010*np.sin(np.pi*y*.8)+w*y*y,.006*(1-y)-long*y,d[2]*.010*np.sin(np.pi*y*.8)+.004*np.sin(y*5+i)]; K.lay(P,np.repeat(unit(d*[1,0,1])[None],n,0),.0042,'wisp' if i%3 else 'few',(0,1))
PARTED=dict(f_twins=dict(part=(56,231),much=1.,hang=True,high=.011,down=(.010,.021,.025,.018,.009,.002),close=1),f_bob=dict(part=(59,128),much=1.15,hang=False,high=.011,down=(.001,.013,.018,.013,.006,.001),close=1),f_long=dict(part=(56,128),much=1.1,hang=False,high=.011,down=(.010,.021,.025,.018,.009,.002),close=1))
def parted(name,H,K,rng,A,neck,X,D,F,c,off,line,edge,swell,burn):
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
    n_,m_=40,10; u=np.linspace(0,.5,n_+1); B=line(u); B=unit(B+unit(B-unit(np.array([0,1.,0])))*.01); psi=np.linspace(p0-.03,np.radians(232 if name=='f_twins' else 205),n_+1); top=mid(psi,0.); tt=np.linspace(0,1,m_)
    for side in(1,-1):
        G=np.stack([unit(B*(1-t)+top*t+np.array([0,.0,0])) for t in tt])*(M if side<0 else 1); Z=H.at(G,.0012+.48*swell(G)*(S(.1,.6,tt)*(1-.18*S(.85,1.,tt)))[:,None]); I=np.arange(m_*(n_+1)).reshape(m_,n_+1); f,uv=[],[]
        for i in range(m_-1):
            for j in range(n_):
                q=[(i,j),(i,j+1),(i+1,j+1),(i+1,j)]; at=[(((j%4)+(b-j))*(CELL-8)/4+4,np.interp(tt[a],[0,.12,.9,1],[0,.16,.55,.60])*(SIZE[1]-6)+3) for a,b in q]
                for o in((0,1,2),(0,2,3)): f.append([I[q[x]] for x in o]); uv.append([at[x] for x in o])
        f=np.array(f); z=Z.reshape(-1,3); nr=np.cross(z[f[:,1]]-z[f[:,0]],z[f[:,2]]-z[f[:,0]]); fl=(nr*(z[f].mean(1)-O)).sum(1).mean()<0; uv=np.array(uv); K.mesh(z,f[:,::-1] if fl else f,uv[:,::-1] if fl else uv)
    def sweep(r,g,q1=.50,q2=.93):
        "The two middle points of a curve that goes from the parting along the edge of the face and over the ear."
        a,b=unit(edge(q1)*.97+r*.03+np.array([0,.01,-.03])),unit(over+np.array([-.05,.03,.03])); return (-5*r+18*a-9*b+2*g)/6,(2*r-9*a+18*b-5*g)/6
    full=lambda:'full' if rng.random()<.5 else 'full2'; loose=lambda:'loose' if rng.random()<.5 else 'loose2'
    def put(P,o,kind,wide,v,side,run=None): P=np.stack([gaussian_filter(P[:,k],.8,mode='nearest') for k in range(3)],1); P,o=(P*M,o*M) if side<0 else (P,o); u=np.linspace(0,1,len(P)); K.lay(P,unit(o),wide*np.interp(u,[0,.12,.6,1],[.55,1,1,.85]),kind,(max(v[0],.05),v[1]),run=run,flip=rng.random()<.5)
    if name=='f_twins':
        knot=np.array([-.0520,1.5560,-.0060]); g=unit(knot-O)
        def way(w,t):   # 0 along the edge of the face and over the ear, 1 down the nape
            r=mid(np.array([p0+(p1-p0)*w]))[0]; k=np.exp(-(w/.36)**1.6); c0=unit(r+np.array([-.75*(1-.35*w),.05*(1-w),-.10])); c3=unit(g*.55+r*.25+np.array([-.45,.05,-.05])*(1-.6*w)); e0,e3=sweep(r,g); return cube(r,c0*(1-k)+e0*k,c3*(1-k)+e3*k,g,t)
        def strand(w,kind,lift,side,t0=0.,wide=.008):
            J=15; t=np.linspace(t0,1,J); d=way(w,t); h=(swell(d)*.9+lift)*(.84+.16*S(0,.16,t-t0*.9)); P=H.at(d,h); k=S(.72,1.,t)[:,None]; P=P*(1-k)+(knot+(P-knot)*.35)*k; put(P,H.out(d),kind,wide*np.interp(t,[0,.6,1],[1,.9,.5]),(0,.62),side)
        for side in(1,-1):
            for t0,n,lift,kind in((.45,18,.0003,full),(.22,26,.0010,full),(0.,40,.0018,full),(.25,22,.0024,loose),(0.,40,.0030,loose)):
                for i in range(n): strand(np.clip((i+.5+rng.uniform(-.4,.4))/n,0,1)**(1.25 if name=='f_bob' else 1.8),kind(),lift+rng.uniform(0,.0006),side,max(0,t0+rng.uniform(-.06,.06)) if t0 else 0.)
            for i in range(30):   # from the hairline behind the ear and at the nape
                a=line(np.array([rng.uniform(burn*1.25,.5)]))[0]; t=np.linspace(0,1,8); d=unit((1-t)[:,None]*a+t[:,None]*g); P=H.at(d,.001+.003*S(0,.4,t)); k=S(.5,1.,t)[:,None]; P=P*(1-k)+(knot+(P-knot)*.4)*k; put(P,H.out(d),loose() if i%2 else 'few',.006,(0,.8),side)
            plait(K,rng,A,knot,neck,side)
    else:
        bob=name=='f_bob'; low=1.4770 if bob else neck-.158
        a0=np.radians(50 if bob else 112)
        def strand(w,kind,lift,side,t0=0.,wide=.008,tip=0.):
            al=a0+(np.pi-a0)*w; r=mid(np.array([p0+(p1-p0)*w**.85]),.002)[0]; r=r if w<.97 else unit(r*np.array([2.,1,1])); e_=np.radians(-4 if bob else -14); g=H.way(-al,e_); k=np.exp(-(w/(.20 if bob else .52))**(2. if bob else 1.6)); side_=np.array([-.72*(1-.8*w),.06,-.10*w if bob else -.22*S(0,.3,w)]); c0=unit(r+side_); c3=unit(g+np.array([-.12*(1-w),.55,-.10*w])) if bob else unit(g*.55+r*.25+np.array([-.45,.10,-.05])*(1-.75*w)); e0=unit(edge(.34 if bob else .62)+np.array([-.02,.02,0])); e3=H.way(-np.radians(46.),np.radians(16.)) if bob else unit(over+np.array([-.06,-.02,-.10])); J1=14; t=np.linspace(t0,1,J1); e0,e3=(e0,e3) if bob else sweep(r,g); d=cube(r,c0*(1-k)+e0*k,c3*(1-k)+e3*k,g,t); _,el=H.polar(d)
            body_=(.0160 if bob else .0015)*S(np.radians(68),np.radians(8),el)*(.55+.45*S(0,.18,w) if bob else 1.); h=(swell(d)*(1.1 if bob else .9)+body_+lift)*(.84+.16*S(0,.16,t-t0*.9)); P=H.at(d,h); o=H.out(d); e=P[-1]; J2=9 if bob else 15; y=np.linspace(e[1],low+tip,J2+1)[1:]; s_=(e[1]-y)/(e[1]-low)
            if bob:   # a shell round the jaw that turns in at its hem
                b=np.arctan2(-e[0],e[2]-zc); b=b+np.radians(np.interp(s_,[0,.55,.8,1],[0,17,14,2]))*(1-S(0,.35,w)); rr=np.hypot(e[0],e[2]-zc); rr=rr*np.interp(s_,[0,.35,.6,.85,1],[1,1.085,1.100,1.00,.80]); rr=np.maximum(rr,(reach(b,y)+.004+lift)*S(1.05,.8,s_)); G=np.c_[-np.sin(b)*rr,y,zc+np.cos(b)*rr]; oo=np.c_[-np.sin(b)*np.ones_like(y),.25*-S(.6,1.,s_),np.cos(b)*np.ones_like(y)]
            else:   # straight down, over the collar and the back
                x=-.095*(1-w)**.8; xx=e[0]+(x-e[0])*S(0,.35,s_); zb=np.array([A[(np.abs(A[:,1]-v)<.012)&(np.abs(A[:,0]-q)<.014)][:,2].min() if ((np.abs(A[:,1]-v)<.012)&(np.abs(A[:,0]-q)<.014)).any() else np.nan for q,v in zip(xx,y)]); zb=np.where(np.isnan(zb),e[2],zb)-.017-lift; z_=np.minimum(e[2]-.010*s_,np.minimum.accumulate(gaussian_filter(zb,1.)*S(.02,.3,s_)+e[2]*(1-S(.02,.3,s_)))); G=np.c_[xx,y,z_]; oo=np.c_[xx*6*(1-S(.1,.6,s_)*.6),0*y,-np.ones_like(y)]
            if bob: q=np.arctan2(-P[:,0],P[:,2]-zc); rr=np.hypot(P[:,0],P[:,2]-zc); m=np.maximum(1,(reach(q,P[:,1])+.005+max(0,lift))/np.maximum(rr,1e-3)); m=np.where(P[:,1]<1.645,m,1.)[:,None]; P=np.c_[P[:,:1]*m,P[:,1:2],zc+(P[:,2:]-zc)*m]
            P=np.r_[P,G]; P=np.r_[P[:1],np.stack([gaussian_filter(P[:,k_],2.4 if bob else 2.2,mode='nearest') for k_ in range(3)],1)[1:-1],P[-1:]]; o=np.r_[o,unit(oo)]; run=np.maximum(0,1.600-P[:,1])*(1-0*w); put(P,o,kind,wide,(0,rng.uniform(.84,.97) if kind.startswith('full') else 1.),side,run=run)
        for side in(1,-1):
            for t0,n,lift,kind in((.55,26 if bob else 16,-.006 if bob else -.001,full),(.30,30 if bob else 24,-.003 if bob else .0002,full),(0.,44,.0006 if bob else .0014,full),(.15,24 if bob else 16,.0018,loose),(0.,44 if bob else 36,.0026,loose)):
                for i in range(n): strand(np.clip((i+.5+rng.uniform(-.4,.4))/n,0,1)**(1.25 if name=='f_bob' else 1.35),kind(),lift+rng.uniform(0,.0007),side,max(0,t0+rng.uniform(-.08,.08)) if t0 else 0.,tip=rng.uniform(-.002,.005) if bob else rng.uniform(-.004,.008),wide=.0088)
            for i in range(10): strand(rng.uniform(.02,1),'wisp',.005+rng.uniform(0,.002),side,tip=rng.uniform(-.006,.01),wide=.006)
    for side in(1,-1):   # single hairs that stand off at the parting
        for i in range(9): r=mid(np.array([p0+np.radians(rng.uniform(2,75))]))[0]; t=np.linspace(0,1,7); d=unit(r+t[:,None]*(np.array([-.55,-.02,rng.uniform(-.10,.22)])*rng.uniform(.6,1.))); P=H.at(d,swell(d)*.9+.0012+.0042*np.sin(np.pi*t*.9)**.8*rng.uniform(.5,1.)); put(P,H.out(d),'wisp',.005,(0,1),side)
    if name!='f_bob':   # under what falls from the parting: along the edge of the face and over the ear, the same way as the hair above it
        kn=np.array([-.0520,1.5560,-.0060]); g=unit(kn-O) if name=='f_twins' else H.way(-np.radians(116.),np.radians(-14.))
        for side in(1,-1):
            for lift,n,kind,t0 in((.0002,10,full,.16),(.0010,16,full,.06),(.0018,15,full,.02),(.0024,4,loose,.02)):
                for i in range(n):
                    w=(i+rng.random())/n; r=mid(np.array([p0+np.radians(4+46*w)]))[0]; e0,e3=sweep(r,g,.40+.34*rng.random()*(1-w)+.06*w,.93); up=np.array([-.02,.05,-.16])*w; t=np.linspace(t0+rng.uniform(0,.06),1,13); d=cube(r,e0+up,e3+up*1.2,g,t); h=.0008+(swell(d)*(.40+.35*w)+lift)*S(0,.16,t); P=H.at(d,h); o=H.out(d)
                    if name=='f_twins': k=S(.72,1.,t)[:,None]; P=P*(1-k)+(kn+(P-kn)*.35)*k
                    put(P,o,kind(),.0088*np.interp(t,[0,.7,1],[1,1,.6]),(0,.7),side)
            for i in range(14):   # and out of the hairline itself just over the ear
                p=.66+.38*(i+rng.random())/14; r=edge(p); t=np.linspace(0,1,10); d=unit((1-t)[:,None]**2*r+2*(t*(1-t))[:,None]*unit(over*.8+r*.2+np.array([-.08,.10*(1.1-p),-.06]))+(t*t)[:,None]*g); P=H.at(d,.0006+(swell(d)*.34+.0004)*S(0,.25,t)); o=H.out(d)
                if name=='f_twins': k=S(.72,1.,t)[:,None]; P=P*(1-k)+(kn+(P-kn)*.35)*k
                put(P,o,full(),.0085*np.interp(t,[0,.7,1],[1,1,.6]),(0,.7),side)
    fringe(H,K,rng,edge,Q['much'],Q['hang'],Q['close'],swell); done(name,K,X,D,c,off,neck,H,A)
def plait(K,rng,A,knot,neck,side):
    """Three strands laid over each other, from behind the ear over the shoulder onto the chest, tied near the end."""
    M=np.array([-1,1,1]) if side<0 else np.array([1,1,1]); t=cKDTree(A); ctl=np.array([knot,knot+[-.004,-.022,.004],knot+[-.008,-.048,.017],[-.066,neck-.020,.064],[-.066,neck-.075,.095],[-.065,neck-.130,.105],[-.064,neck-.165,.108]]); w=np.r_[0,np.cumsum(np.linalg.norm(np.diff(ctl,axis=0),axis=1))]; w/=w[-1]; n=90; L=np.stack([Pi(w,ctl[:,k])(np.linspace(0,1,n)) for k in range(3)],1)
    for _ in range(60):   # lie on the clothes, not in them
        d,i=t.query(L,k=6); m=A[i].mean(1); far=np.linalg.norm(L-m,axis=1); mid=np.array([0,0,.02])*1.; o=unit(np.c_[L[:,0]*.35,np.full(n,.02),np.full(n,.05)]); push=np.clip(.0150-far,0,.004)*S(4,24,np.arange(n)); L=L+o*push[:,None]; L[1:-1]=.5*L[1:-1]+.25*(L[:-2]+L[2:])
    L=np.stack([gaussian_filter(L[:,k],2.5,mode='nearest') for k in range(3)],1);
    size=np.linalg.norm(np.diff(L,axis=0),axis=1).sum(); s=np.linspace(0,1,n); tg=unit(np.gradient(L,axis=0)); face=unit(np.c_[np.full(n,-.75),np.full(n,.15),np.interp(s,[0,.35,1],[-.35,.45,1.0])]); u=unit(np.cross(tg,face)); v=np.cross(u,tg); band=.86; J=84; turns=size*band/.036
    r=np.interp(s,[0,.08,.5,band-.03,band,band+.05,1],[.0115,.0105,.0100,.0080,.0045,.0072,.0035])
    for k in range(3):
        q=np.linspace(0,band,J); ph=2*np.pi*(turns*q+k/3); R_=np.interp(q,s,r); c=np.stack([np.interp(q,s,L[:,a]) for a in range(3)],1); U=np.stack([np.interp(q,s,u[:,a]) for a in range(3)],1); V=np.stack([np.interp(q,s,v[:,a]) for a in range(3)],1); close=np.interp(q,[0,.03,band-.03,band],[.6,1,1,.3]); line_=c+U*(np.sin(ph)*R_*.72*close)[:,None]+V*(np.sin(2*ph)*R_*.46*close)[:,None]; tl=unit(np.gradient(line_,axis=0)); a=unit(np.cross(tl,V)); b=np.cross(a,tl)
        for i in range(6):
            th=2*np.pi*i/6; kn=('full','full2','loose')[i%3]; out=np.cos(th)*a+np.sin(th)*b; P=line_+(np.cos(th)*a*(R_*.60)[:,None]+np.sin(th)*b*(R_*.50)[:,None]); K.lay(P*M,out*M,R_*.52,kn,(.05+.05*rng.random(),.9),run=.06+q*size,flip=rng.random()<.5)
    for i in range(26):   # the loose end
        th=rng.uniform(0,2*np.pi); k=np.sqrt(rng.random()); q=np.linspace(band-.02,1.-.05*rng.random(),9); R_=np.interp(q,s,r)*k; c=np.stack([np.interp(q,s,L[:,a]) for a in range(3)],1); U,V=(np.stack([np.interp(q,s,z[:,a]) for a in range(3)],1) for z in(u,v)); o=np.cos(th)*U+np.sin(th)*V; K.lay((c+o*R_[:,None])*M,o*M,.0045,'full2' if i%2 else 'loose2',(.1,1),run=.06+q*size)
    for i in range(16):
        q=np.linspace(0,1,8)*.12+rng.uniform(.03,.75); c=np.stack([np.interp(q,s,L[:,a]) for a in range(3)],1); th=rng.uniform(0,2*np.pi); U,V=(np.stack([np.interp(q,s,z[:,a]) for a in range(3)],1) for z in(u,v)); o=np.cos(th)*U+np.sin(th)*V; K.lay((c+o*(np.interp(q,s,r)*1.25)[:,None])*M,o*M,.0035,'wisp',(0,1),run=.06+q*size)
    p=np.linspace(0,2*np.pi,13); i=int(band*(n-1)); rings=[(-.0035,.0050),(-.002,.0075),(.002,.0075),(.0035,.0050)]; z=np.concatenate([L[i]+tg[i]*h+(np.cos(p)[:,None]*u[i]+np.sin(p)[:,None]*v[i])*r0 for h,r0 in rings]); f=np.array([t_ for g in range(3) for j in range(12) for t_ in((g*13+j,g*13+j+1,g*13+14+j),(g*13+j,g*13+14+j,g*13+13+j))]); nr=np.cross(z[f[:,1]]-z[f[:,0]],z[f[:,2]]-z[f[:,0]]); z=z*M
    nr=np.cross(z[f[:,1]]-z[f[:,0]],z[f[:,2]]-z[f[:,0]]); f=f[:,::-1] if (nr*(z[f].mean(1)-L[i]*M)).sum()<0 else f; K.mesh(z,f,np.broadcast_to(np.array([list(KINDS).index('solid')*CELL+CELL/2,SIZE[1]-6.]),(len(f),3,2)).copy(),.06+band*size)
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
