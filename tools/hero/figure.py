# Her figure: the rest shape of the woman's body, laid on measured breadths and depths.
#   python tools/hero/figure.py RIGGED.npz FRESH.glb OUT.glb
# RIGGED.npz comes from figure_rig.py, FRESH.glb from export.py: run it once on a fresh hero.glb, for it adds to the shape `asian_f` (a second run is refused).
# The body is reckoned where it stands in the game: cm at a height of 164, x to her left, y up, z forward. Measures: women in their twenties,
# Size Korea (koreascience.kr/article/JAKO201208636391568.pdf, JAKO202401543200859.pdf); the waist is slimmer than the mean, the user chose it on 2027-01-03.
import sys
import numpy as np
from scipy.sparse import coo_matrix
from scipy.ndimage import gaussian_filter1d
Z=np.load(sys.argv[1]); names=[str(x) for x in Z['names']]; GN=[str(x) for x in Z['GN']]; K=float(Z['K']); off=Z['off']; body=Z['body']; W=Z['W']; W=W/np.maximum(W.sum(1,keepdims=True),1e-6); H0,M0,par,base=Z['H0'],Z['M0'],Z['par'],Z['base']
OLD=base+Z['d_female']+Z['d_asian']+Z['d_asian_f']; JOLD=H0+Z['j_female']+Z['j_asian']+Z['j_asian_f']
def posed(P,J):   # P rest points, J joints -> game coordinates (y up)
    T=[]
    for i in range(len(names)):
        A=M0[i][:3,:3]; at=A@H0[i]+M0[i][:3,3]; u=par[i]
        if u>=0: Au,tu=T[u]; at=at-(M0[u][:3,:3]@H0[i]+M0[u][:3,3])+Au@J[i]+tu
        else: at=at+J[i]-H0[i]
        T.append((A,at-A@J[i]))
    A=np.array([t[0] for t in T]); t=np.array([t[1] for t in T]); q=np.einsum('vb,bij,vj->vi',W,A,P)+W@t; q=(q+off)*K
    jt=np.array([T[i][0]@J[i]+T[i][1] for i in range(len(names))]); jt=(jt+off)*K
    y=lambda a:np.stack([a[:,0],a[:,2],-a[:,1]],1); return y(q),y(jt)
arm=W[:,[i for i,n in enumerate(names) if n.startswith(('upperarm','lowerarm','hand','thumb','index','middle','ring','pinky'))]].sum(1)
inb=np.zeros(len(base),bool); inb[body]=True; F=Z['F']
def slice_(P,z,keep):   # circumference and widths of convex outline of the section at height z (rest pose, z up)
    from scipy.spatial import ConvexHull
    E=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,3]],F[:,[3,0]]]); E=E[keep[E].all(1)]; a,b=P[E[:,0]],P[E[:,1]]; m=(a[:,2]-z)*(b[:,2]-z)<0; a,b=a[m],b[m]; t=((z-a[:,2])/(b[:,2]-a[:,2]))[:,None]; q=(a+(b-a)*t)[:,:2]
    if len(q)<5: return None
    h=q[ConvexHull(q).vertices]; return np.linalg.norm(h-np.roll(h,1,0),axis=1).sum(),np.ptp(q[:,0]),np.ptp(q[:,1])
def report(P,J,hgt=164.):
    keep=inb&(arm<.5); H=P[body][:,2]; top,lo=H.max(),H.min(); s=hgt/(top-lo); i=names.index
    R={}; zs=np.linspace(lo+.45*(top-lo),lo+.80*(top-lo),71); C=[slice_(P,z,keep) for z in zs]; c=np.array([x[0] for x in C])*s; f=(zs-lo)/(top-lo)
    w=(f>.58)&(f<.68); h=(f>.46)&(f<.56); b=(f>.69)&(f<.77); k=lambda m,g:np.nonzero(m)[0][g(c[m])]
    for n,q in (('bust',k(b,np.argmax)),('waist',k(w,np.argmin)),('hip',k(h,np.argmax))): R[n]=(round(c[q],1),'wide',round(C[q][1]*s,1),'deep',round(C[q][2]*s,1),'at',round(f[q],3))
    R['acromion']=round(2*abs(J[i('upperarm_l')][0])*s,1); d=(P[:,2]>J[i('upperarm_l')][2]-.16)&(inb); Q=posed(P,J)[0]; top_=(Q[:,1]>posed(P,J)[1][i('upperarm_l')][1]-.12)&inb; R['deltoid']=round(np.ptp(Q[top_][:,0])*s/K,1)
    def limb(a,b_,t,pre):
        A,B_=J[i(a)],J[i(b_)]; d=(B_-A)/np.linalg.norm(B_-A); m=inb&(W[:,[q for q,n in enumerate(names) if n.startswith(pre) and n.endswith('_l')]].sum(1)>.3); u=(P-A)@d/np.linalg.norm(B_-A); m&=abs(u-t)<.05; x=P[m]-A; x=x-np.outer(x@d,d); e=np.linalg.svd(x-x.mean(0),full_matrices=False)[2][:2]; from scipy.spatial import ConvexHull; y=x@e.T; h=y[ConvexHull(y).vertices]; return round(np.linalg.norm(h-np.roll(h,1,0),axis=1).sum()*s,1)
    R['upperarm']=limb('upperarm_l','lowerarm_l',.5,('upperarm','lowerarm')); R['forearm']=limb('lowerarm_l','hand_l',.25,('lowerarm','upperarm')); R['thigh']=limb('thigh_l','calf_l',.3,('thigh',)); R['calf']=limb('calf_l','foot_l',.3,('calf',))
    nz=J[i('neck_01')][2]*.35+J[i('head')][2]*.65; x=slice_(P,nz,keep); R['neck']=round(x[0]*s,1); return R
def smooth(P,F,m,n,l=.5,back=1.04):
    E=np.unique(np.sort(np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,3]],F[:,[3,0]]]),1),axis=0); E=E[E[:,0]!=E[:,1]]; N=len(P); A=coo_matrix((np.ones(2*len(E)),(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),(N,N)).tocsr(); d=np.maximum(np.asarray(A.sum(1)).ravel(),1)[:,None]
    Q=P.copy()
    for _ in range(n):
        for k in (l,-l*back): Q=Q+k*m[:,None]*((A@Q)/d-Q)
    return Q
def normals(P,F):
    N=np.zeros_like(P); n=np.cross(P[F[:,2]]-P[F[:,0]],P[F[:,3]]-P[F[:,1]])
    for k in range(4): np.add.at(N,F[:,k],n)
    return N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-12)
ix=names.index; BF=F[inb[F].all(1)]
wt=lambda p,s='':W[:,[i for i,n in enumerate(names) if n.startswith(p) and n.endswith(s)]].sum(1)
S=lambda a,b,v:(lambda t:t*t*(3-2*t))(np.clip((v-a)/(b-a),0,1)); g=lambda v,c,r:np.exp(-((v-c)/r)**2)
ARM=('upperarm','lowerarm','hand','thumb','index','middle','ring','pinky'); LEG=('thigh','calf','foot','ball')
Q0,J0=posed(OLD,JOLD); SC=164/Q0[body][:,1].max()
def unpose(q,jt):   # the rest shape that stands like this
    y=lambda a:np.stack([a[:,0],-a[:,2],a[:,1]],1)/SC/K-off; q,jt=y(q),y(jt); j0=y(J0*SC); J=JOLD.copy(); d=jt-j0; Ai=[M0[i][:3,:3] for i in range(len(names))]; t=[]
    for i in range(len(names)):
        u=par[i]; J[i]=JOLD[i]+(d[i] if u<0 else J[u]-JOLD[u]+np.linalg.solve(Ai[u],d[i]-d[u])); t.append(jt[i]-Ai[i]@J[i])
    A=np.einsum('vb,bij->vij',W,np.array(Ai)); return np.linalg.solve(A,(q-W@np.array(t))[...,None])[...,0],J
def table(v,rows,c,sm=2.): zz=np.linspace(0,170,681); return np.interp(v,zz,gaussian_filter1d(np.interp(zz,[r[0]*164 for r in rows[::-1]],[r[c] for r in rows[::-1]]),sm*4))
# share of height, breadth, back, front
TRUNK=[(.80,29.6,-6.8,9.9),(.77,27.0,-7.0,12.0),(.74,26.8,-6.7,15.0),(.725,26.4,-6.3,15.3),(.69,24.2,-5.0,12.2),(.66,22.7,-4.2,11.5),(.63,22.3,-3.8,11.5),(.605,24.2,-4.4,12.2),(.58,27.8,-6.3,12.7),(.55,31.2,-8.6,12.3),(.52,33.2,-10.0,11.8),(.50,33.6,-9.9,11.7),(.48,33.0,-8.0,11.8),(.46,32.4,-6.,11.8)]
# share of height, breadth of one leg, depth, middle from side to side, middle from back to front
LEGS=[(.48,15.8,18.0,8.6,2.6),(.44,15.3,16.0,8.2,3.6),(.40,14.1,15.0,7.9,3.7),(.36,12.5,13.6,7.6,3.4),(.32,10.7,11.7,7.3,2.9),(.28,9.7,10.7,7.0,2.0),(.25,9.6,10.5,7.0,1.0),(.22,10.3,11.3,7.0,.4),(.19,9.6,10.5,6.9,.2),(.15,7.7,8.6,6.7,.1),(.10,5.6,6.7,6.5,.2),(.06,5.2,7.2,6.4,.9)]
def sections(q,keep,fs):
    G=np.stack([q[:,0],q[:,2],q[:,1]],1); E=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,3]],F[:,[3,0]]]); E=E[keep[E].all(1)]; out=[]
    for f in fs:
        z=f*164; a,b=G[E[:,0]],G[E[:,1]]; m=(a[:,2]-z)*(b[:,2]-z)<0; t=((z-a[m,2])/(b[m,2]-a[m,2]))[:,None]; p=(a[m]+(b[m]-a[m])*t)[:,:2]; out.append((f,p[:,0].min(),p[:,0].max(),p[:,1].min(),p[:,1].max()))
    return out
def her(k=1.,T=None,bust=1.):
    T=T or TRUNK; q=Q0*SC; jt=J0*SC; a=wt(ARM); leg=wt(LEG); y=q[:,1]; x=abs(q[:,0]); sd=np.sign(q[:,0])
    m=inb*np.clip(1-wt(('hand','index','middle','ring','pinky','thumb','foot','ball','head','neck'))*1.5,0,1)*(1-S(137,141,y))
    D=(q-smooth(q,BF,m,60,.6,.9)); sm=smooth(q,BF,m,5); keep=g(x,8.5,7)*g(y,Q0[:,1][np.argmin(abs(OLD[:,2]-1.285))]*0+120,7)*(q[:,2]>2); q=q+(sm-q)*(1-keep*.6)[:,None]
    # trunk laid on its breadths and depths
    fs=[r[0] for r in T]; c=sections(q,inb&(a<.5),fs); y=q[:,1]; c=c[::-1]; tt=T[::-1]; c=[(r[0],r[2]-r[1],r[3],r[4]) for r in c[::-1]]
    cw,cb,cf=[table(y,c,i) for i in(1,2,3)]; tw,tb,tf=[table(y,T,i) for i in(1,2,3)]
    up=1-S(131,141,y); d=np.zeros_like(q); sx=tw/cw; d[:,0]=q[:,0]*(sx-1)*np.minimum(1,cw/2/np.maximum(x,1e-3)); u=np.clip((q[:,2]-cb)/(cf-cb),0,1); d[:,2]=(tb-cb)*(1-u)+(tf-cf)*u; d*=up[:,None]
    # legs: each laid on its own breadth, depth and middle line
    dl=np.zeros_like(q)
    for s,e in(('_l',1),('_r',-1)):
        w=wt(LEG,s); h=w>.02; L=sections(q,inb&(a<.5)&(wt(LEG,s)>.4)&(q[:,0]*e>0),[r[0] for r in LEGS[1:]]); L=[(r[0],r[2]-r[1],r[4]-r[3],(r[2]+r[1])/2*e,(r[3]+r[4])/2) for r in L]; L=[(.48,L[0][1],L[0][2]+1.2,L[0][3],L[0][4]-.6)]+L
        cu=[table(y,L,i) for i in(1,2,3,4)]; tu=[table(y,LEGS,i) for i in(1,2,3,4)]; foot=1-S(.05*164,.075*164,y); rx=tu[0]/cu[0]; rz=tu[1]/cu[1]; rx=rx+(.97-rx)*foot; rz=rz+(.97-rz)*foot
        X=q[:,0]*e; nx=tu[2]+(X-cu[2])*rx; nz=tu[3]+(q[:,2]-cu[3])*rz; dl[h]+=np.stack([(nx-X)*e,0*X,nz-q[:,2]],1)[h]*(w/np.maximum(leg,1e-6))[h][:,None]
        for n in('calf','foot','ball'):
            i=ix(n+s); yy=max(jt[i,1],.055*164); q_=lambda R,i:table(np.array([yy]),R,i)[0]; jt[i,0]+=e*(q_(LEGS,3)-q_(L,3)); jt[i,2]+=q_(LEGS,4)-q_(L,4)
    b=S(.435*164,.49*164,y); d=dl*(1-b)[:,None]+d*b[:,None]
    # arms: slimmer round their bones, nearer to the body, the shoulder set in
    da=np.zeros_like(q); J1=jt.copy(); SHIFT={'upperarm':-1.2,'lowerarm':-2.5,'hand':-3.6}; BACK={'upperarm':0,'lowerarm':.4,'hand':1.2}
    for s,e in(('_l',1),('_r',-1)):
        for p,o,pre,pr in(('upperarm','lowerarm',('upperarm',),[(-.2,.88),(.05,.85),(.3,.90),(.7,.95),(1,.94)]),('lowerarm','hand',('lowerarm',),[(0,.94),(.3,.93),(.8,.94),(1,.95)]),('hand','middle_01',('hand','thumb','index','middle','ring','pinky'),[(0,.92),(1,.90)])):
            A,B=jt[ix(p+s)],jt[ix(o+s)]; l=np.linalg.norm(B-A); D=(B-A)/l; t=(q-A)@D/l; ax=A+np.outer(t*l,D); f=np.interp(t,*zip(*pr)); so=SHIFT.get(o,SHIFT['hand']); bo=BACK.get(o,BACK['hand']); tc=np.clip(t,0,1); w=wt(pre,s); sh=np.stack([e*(SHIFT[p]+(so-SHIFT[p])*tc),0*t,BACK[p]+(bo-BACK[p])*tc],1); da+=((q-ax)*(f-1)[:,None]+sh)*w[:,None]
        for n in names:
            if n.startswith(ARM) and n.endswith(s): r=next(p for p in('upperarm','lowerarm','hand') if n.startswith(p) or p=='hand'); J1[ix(n),0]+=e*SHIFT[r]; J1[ix(n),2]+=BACK[r]
    jt=J1; q=q+d*(1-a)[:,None]+da
    # neck and the slope to the shoulder
    y=q[:,1]; x=abs(q[:,0]); nk=S(135,140,y)*(1-S(147,153,y))*(1-S(8,12,x)); cz=np.interp(y,[138,146,152],[1.0,2.2,3.2]); f=-.19*nk; q[:,0]*=1+f; q[:,2]+=(q[:,2]-cz)*f
    x=abs(q[:,0]); gx=np.arange(4.5,17,.5); nh=(wt(('head',))<.3)&inb; H=gaussian_filter1d(np.array([q[nh&(abs(x-v)<.6)&(q[:,1]<147)][:,1].max() for v in gx]),1.); 
    top=np.interp(x,gx,H); go=np.interp(x,gx,gaussian_filter1d(np.interp(gx,*zip(*SLOPE)),1.5)); q[:,1]+=np.clip(go-top,-4,1)*g(top-q[:,1],0,6.)*S(3.6,5.6,x)*(1-S(15,18,x))*(q[:,1]>120)*inb
    q=q+(smooth(q,BF,inb*S(3,5,x)*(1-S(14,18,x))*S(128,133,q[:,1])*(1-S(143,147,q[:,1]))*(1-wt(('head',))),6)-q)
    au=wt(('upperarm','lowerarm'))*inb; yy=q[:,1]; q=q+(smooth(q,BF,np.clip(au*1.3,0,1)*(1-S(139,142,yy)),8)-q)
    # what lies under the skin: collarbones, shoulder blades and furrow of the back, kneecaps and shins
    xx=abs(q[:,0]); gain=np.maximum.reduce([1.5*g(yy,134,5)*(q[:,2]>-1)*(xx<15),.9*S(100,108,yy)*(1-S(132,137,yy))*(q[:,2]<1),1.1*g(yy,47,7),.5*S(8,14,yy)*(1-S(36,42,yy)),.5*au])*(1-.9*g(xx,8.5,6)*g(yy,120,7)*(q[:,2]>2)); q=q+D*gain[:,None]
    yy=q[:,1]; x=abs(q[:,0]); q[:,2]+=1.1*g(yy,138,5)*g(x,6,5)*S(0,-4,q[:,2])*inb   # less behind the neck
    x=abs(q[:,0]); q=q+(smooth(q,BF,inb*g(x,16.5,3.2)*S(125,129,q[:,1]),14,.5,.8)-q)
    x=abs(q[:,0]); yy=q[:,1]; L=np.interp(x,[0,2,6,10,14,17],[130.2,130.6,131.7,133.2,134.2,134.4]); u=yy-L; fr=S(-1.5,1.5,q[:,2])*S(1.2,2.6,x)*(1-S(11,14,x))*inb; nn=normals(q,BF); nn*=np.sign((nn*(q-[0,125,1])).sum(1).mean()); q=q+nn*((.9*g(u,0,1.2)-1.05*g(u,2.8,1.5)*(1-S(8,11,x))-.4*g(u,-2.8,1.6))*fr-.6*g(x,0,1.4)*g(yy,132.,1.6)*(q[:,2]>1)*inb)[:,None]
    return unpose(q,jt)
SLOPE=[(4.5,141.6),(5.5,139.4),(7,138.0),(9,137.0),(12,136.7),(15,136.0),(17,134.2)]
if __name__=='__main__':
    import figure_fit
    P,J=her(); print(report(P,J)); figure_fit.patch(sys.argv[2],sys.argv[3],P,J)
