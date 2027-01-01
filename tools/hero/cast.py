# Lays the head of the body over the head that Google's GNM (Apache-2.0) read from the four sides of the turnaround (faces/*_head.npz).
# Carving by hand from outlines alone made the cheeks a box; what lies between the outlines comes from here.
import os,numpy as np
from fit import S,members,frame,solve,UP,LOW,LIPUP,LIPLOW,SEAMUP,SEAMLOW,MOUTHUP,MOUTHLOW,SHEET,lens
HERE=os.path.dirname(os.path.abspath(__file__))
def normals(Y,fs):
    N=np.zeros_like(Y)
    for v in fs: n=np.cross(Y[v[:,1]]-Y[v[:,0]],Y[v[:,2]]-Y[v[:,0]]); [np.add.at(N,v[:,k],n) for k in range(v.shape[1])]
    return N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-12)
def nearest(A,NA,B,NB,turn=.6,far=1.5):
    """For every point of A the place on B beside it that faces the same way; how good it is."""
    at=np.zeros_like(A); ok=np.zeros(len(A))
    for i in range(0,len(A),600):
        a=A[i:i+600]; d=((a[:,None]-B[None])**2).sum(2)+far*(1-NA[i:i+600]@NB.T); j=d.argmin(1); r=np.arange(len(a)); q=B[j]; n=NB[j]; o=((q-a)*n).sum(1,keepdims=True)*n
        slip=(q-a)-o; l=np.linalg.norm(slip,axis=1,keepdims=True); at[i:i+600]=a+o+slip*np.where(l>.12,1-.12/np.maximum(l,1e-9),0); ok[i:i+600]=S(turn-.3,turn,(NA[i:i+600]*n).sum(1))   # sliding inside one mesh cell is free
    return at,ok
def seen(X,tri,ways,step=.03):
    """Which points can be seen from outside: a picture of depths from each way, and who is not behind another."""
    out=np.zeros(len(X),bool)
    for w in ways:
        w=np.array(w,float); w/=np.linalg.norm(w); a=np.cross(w,[0,0,1.] if abs(w[2])<.9 else [0,1.,0]); a/=np.linalg.norm(a); e=np.cross(w,a); uv=X@np.stack([a,e],1)/step; lo=uv.min(0)-2; uv-=lo; d=X@w; Zb=np.full(np.ceil(uv.max(0)+3).astype(int),-1e9)
        for t in tri:
            p=uv[t]; i0,j0=p.min(0).astype(int); i1,j1=p.max(0).astype(int)+1; m=np.array([[p[0,0],p[1,0],p[2,0]],[p[0,1],p[1,1],p[2,1]],[1,1,1]])
            if abs(np.linalg.det(m))<1e-6: continue
            I,J=np.mgrid[i0:i1+1,j0:j1+1]; k=np.linalg.inv(m)@np.stack([I.ravel(),J.ravel(),np.ones(I.size)]); g=(k>-1e-6).all(0); q=d[t]@k; I,J=I.ravel()[g],J.ravel()[g]; Zb[I,J]=np.maximum(Zb[I,J],q[g])
        i=np.rint(uv).astype(int); out|=d>Zb[i[:,0],i[:,1]]-.07
    return out
# the ears against the read head: how far back, how much wider and higher, from the two side pictures
EARS=dict(m=(.50,1.18,1.06),f=(.50,1.18,1.06))
def cast(P,Z,b,sex,log=print):
    """`P`: the body as it grew, `Z`: the same with the outlines of eyes, nose and mouth in place (fit.py). Gives the head with the read shape."""
    c,u=frame(P,b); Q=(P-c)/u; F0=(Z-c)/u; G=np.load(f'{HERE}/faces/{sex}_head.npz'); body=members(b,'body'); H=body[Q[body,2]>-6]; n=len(H); at=-np.ones(len(P),int); at[H]=np.arange(n); X=Q[H].copy()
    quads=np.array([[*p.vertices][:4] if len(p.vertices)>3 else [*p.vertices,p.vertices[2]] for p in b.data.polygons]); fs=at[quads]; fs=fs[(fs>=0).all(1)]; E=np.unique(np.concatenate([np.stack([fs[:,i],fs[:,j]],1) for i in range(4) for j in ((i+1)%4,(i+3)%4)]),axis=0); E=E[E[:,0]!=E[:,1]].T; deg=np.maximum(np.bincount(E[0],minlength=n),1)
    mir=np.array([np.argmin(((X-x*[-1,1,1])**2).sum(1)) for x in X]); both=lambda D:(D+D[mir]*[-1,1,1])/2
    V=G['V'].astype(float); g=G['q']; keep=np.zeros(len(V),bool); keep[G['g_skin_exterior']]=True; 
    for k in ('g_mouth_sock','g_eye_sockets'): keep[G[k]]=False
    g=g[keep[g].all(1)]; NV=normals(V,[g]); er=np.zeros(len(V),bool); er[G['g_ears']]=True; use=np.unique(g); far_=V[:,2]>-5.2; T=np.concatenate([V*[s,1,1] for s in (1,-1)]); NT=np.concatenate([NV*[s,1,1] for s in (1,-1)]); pick=np.zeros(len(V),bool); pick[use]=True; pick&=far_
    # read from the front of the face the ears come out too far forward and too small: the side pictures say where they are and how large (EARS)
    m=np.tile(er,2); old=T[m&np.concatenate([pick]*2)][::2].copy(); back_,wide_,high_=EARS[sex]; q=T[m]; f0,z0=q[:,1].min(),q[:,2].mean(); q[:,1]=f0+back_+(q[:,1]-f0)*wide_; q[:,2]=z0+(q[:,2]-z0)*high_; T[m]=q
    sk=np.concatenate([pick&~er]*2); ea=np.concatenate([pick&er]*2); TS,NS,TE,NE=T[sk],NT[sk],T[ea],NT[ea]; near=lambda a,b:np.concatenate([np.sqrt(((q[:,None]-b[None])**2).sum(2)).min(1) for q in np.array_split(a,40)]); far_e=near(TS,old)>.22; TS,NS=TS[far_e],NS[far_e]   # nor the folds round where they stood
    ears=np.zeros(n,bool); e=at[members(b,'ears')]; ears[e[e>=0]]=True
    # the size of the whole skull first
    Y=X.copy(); o=np.array([0,.6,.2]); top=TS[:,2].max(); back=TS[TS[:,2]>-1,1].max(); wide=np.abs(TS[(TS[:,2]>.6),0]).max(); mine=X[~ears&(X[:,2]>-1)]
    for a,to,have in ((2,top,mine[:,2].max()),(1,back,mine[:,1].max()),(0,wide,np.abs(mine[mine[:,2]>.6,0]).max())):
        d=X[:,a]-o[a]; r=(to-o[a])/(have-o[a])-1; w=S(0,1.6,d) if a!=0 else 1.; Y[:,a]=X[:,a]+d*r*w*S(-5.6,-3.4,X[:,2])*(1 if a else S(.9,1.8,np.abs(X[:,0])))
    # the ears: laid on as a whole
    s=1; mE=np.nonzero(ears&(X[:,0]>0))[0]; tE=TE[TE[:,0]>0]; nE=NE[TE[:,0]>0]; A=X[mE]; lo,hi,L,Hh=A.min(0),A.max(0),tE.min(0),tE.max(0); B=L+(A-lo)/(hi-lo)*(Hh-L); fe=at[quads]; fe=fe[(fe>=0).all(1)]; fe=fe[ears[fe].all(1)&(X[fe][:,:,0]>0).all(1)]
    for turn in range(25):
        W=X.copy(); W[mE]=B; t,k=nearest(B,normals(W,[fe])[mE],tE,nE,far=.4); M=np.c_[A,np.ones(len(A))]; w=np.sqrt(k+1e-3)[:,None]; reg=np.eye(4)*.05; m0=np.linalg.lstsq(M*w,t*w,rcond=None)[0]; B=B+(M@m0-B)*.6
    log('EAR',sex,'off',round(float(np.linalg.norm(t-B,axis=1)[k>.5].mean()),3)); D=Y-X; D[mE]=B-X[mE]; im=mir[mE]; D[im]=D[mE]*[-1,1,1]
    # the edges of the lids and lips go to the same edges of the read head, so nothing pulls two ways there
    tri=np.concatenate([fs[:,[0,1,2]],fs[:,[0,2,3]]]); tri=tri[(tri[:,0]!=tri[:,1])&(tri[:,1]!=tri[:,2])&(tri[:,0]!=tri[:,2])]; X0=F0[H]; ax=np.abs(X0[:,0]); z=X0[:,2]
    def rim(k): a=np.zeros(len(V),bool); a[G['g_'+k]]=True; m=a[G['q']]; r=np.unique(G['q'][m.any(1)&~m.all(1)]); r=V[r[a[r]]]; return r[r[:,0]>-.005]
    line=lambda p:p[np.argsort(p[:,0])]; def_=lambda p,x:np.stack([np.interp(x,p[:,0],p[:,a]) for a in range(3)],-1); fix={}
    e=line(rim('eye_sockets')); a0,a1=e[e[:,0]<e[0,0]+.01].mean(0),e[e[:,0]>e[-1,0]-.01].mean(0); above=e[:,2]>a0[2]+(a1[2]-a0[2])*(e[:,0]-a0[0])/(a1[0]-a0[0]); x0,x1=min(X[at[v],0] for v in [6844]+UP+LOW),X[at[6799],0]; ends=np.stack([a0,a1])
    for ids,m in ((UP,above),(LOW,~above)):
        way=line(np.r_[ends,e[m]])
        for v in ids: fix[at[v]]=def_(way,a0[0]+(X[at[v],0]-x0)/(x1-x0)*(a1[0]-a0[0]))
    fix[at[6844]]=def_(line(np.r_[ends,e[above]]),a0[0]+(X[at[6844],0]-x0)/(x1-x0)*(a1[0]-a0[0])); fix[at[6799]]=a1
    up,lo=rim('upper_lip'),rim('lower_lip'); apart=lambda a,b:np.sqrt(((a[:,None]-b[None])**2).sum(2)).min(1); end=np.r_[up,lo]; end=end[end[:,0]>end[:,0].max()-.02].mean(0)[None]; xc=max(X[at[v],0] for v in LIPUP+LIPLOW+SEAMUP+SEAMLOW)
    for ids,r,o,edge in ((LIPUP,up,lo,True),(LIPLOW,lo,up,True),(SEAMUP,up,lo,False),(SEAMLOW,lo,up,False)):
        d=apart(r,o); r=r[(d>.075) if edge else (d<.05)]; r=r[r[:,0]<end[0,0]-.03]; way=line(np.r_[r,end])
        for v in ids: fix[at[v]]=def_(way,X[at[v],0]/xc*end[0,0])
    for i_ in list(fix):
        if mir[i_]!=i_: fix[mir[i_]]=fix[i_]*[-1,1,1]
        else: fix[i_]=fix[i_]*[0,1,1]
    # the read head is shifted a little, softly, so that its lids and lips stand where the picture has them: the paint comes from that picture
    fi=np.array(list(fix)); src=np.array([fix[i_] for i_ in fi]); res=(X0[fi]*[1,1,SHEET[sex]['tall']]/lens(src[:,1:2])-src)[:,[0,2]]; low_={at[v] for v in LOW}|{mir[at[v]] for v in LOW}; res[:,1]-=np.array([.038*(i_ in low_)*float(S(.42,.2,abs(abs(X0[i_,0])-1.02))) for i_ in fi]);   # the lower lid lets the round of the iris be seen, as in the picture
    coef=[]; K=lambda p:np.exp(-((p[:,None,[0,2]]-src[None][:,:,[0,2]])**2).sum(2)/(2*.13**2)); Kf=K(src); amp=np.linalg.solve(Kf+np.eye(len(fi))*.08,res); log('SHIFT',sex,'mm',round(float(np.abs(res).mean()*u*1000),2),'left',round(float(np.abs(res-Kf@amp).mean()*u*1000),2))
    face=(NS[:,1]<.2)&(TS[:,1]<.8); fo=TS[(NS[:,1]<-.1)&(TS[:,1]<1.)][:,[0,2,1]]
    def bulge(p): w=np.exp(-((p[:,None]-fo[None][:,:,:2])**2).sum(2)/(2*.2**2)); return w@fo[:,2]/w.sum(1)
    def along_(p,m): q=p[:,[0,2]]; g=np.array([bulge(q+m*t)-bulge(q) for t in (1.,)])[0]; return np.stack([m[:,0],g,m[:,1]],1)   # what goes sideways follows the roundness of the face
    TS=TS.copy(); TS[face]+=along_(TS[face],K(TS[face])@amp); mv=along_(src,Kf@amp)
    for i_,m in zip(fi,mv):
        fix[i_]=fix[i_]+m
        if abs(fix[i_][2])<.6: q=.53**2-(abs(fix[i_][0])-1)**2-fix[i_][2]**2; fix[i_][1]=min(fix[i_][1],-np.sqrt(max(q,0)))
    want=np.zeros((n,3)); want[fi]=np.array([fix[i_] for i_ in fi]); pin=np.zeros(n); pin[fi]=1; log('EDGES',sex,len(fi),'moved mm',round(float(np.linalg.norm(want[fi]-X0[fi],axis=1).mean()*u*1000),2))
    loose=seen(X,tri,[(0,-1,0),(1,-1,0),(-1,-1,0),(1,0,0),(-1,0,0),(0,1,0),(0,0,1),(1,1,.3),(-1,1,.3)]).astype(float); loose[seen(X,tri,[(0,-.5,-1)])&(X[:,2]<-2.6)]=1; fd=np.sqrt(((X[:,None]-X[fi][None])**2).sum(2)).min(1); eye=fi[np.abs(X0[fi,2])<.6]; fe_=np.sqrt(((X[:,None]-X[eye][None])**2).sum(2)).min(1); loose*=S(.015,.09,fd)*S(.12,.42,fe_); loose[[at[v] for v in MOUTHUP+MOUTHLOW]]=0; mid_=np.sign(X[:,:1])*np.array([[1.,0,0]]); socket=(np.linalg.norm(X-mid_,axis=1)<.8)&(X[:,1]>0); loose[socket]=0; nose=(ax<.75)&(z>-2.)&(z<.1)&(X0[:,1]<.6); loose[nose&(normals(X0,[fs])[:,2]<-.35)]=0; pit=nose&(ax<.5)&(z<-.35)&(loose<.5)&~seen(X0,tri,[(0,-1,0),(1,0,0),(-1,0,0),(0,-.5,-1)]); hold=.0006+.8*S(-4.0,-5.4,X[:,2])
    D+=(X0-X-D)*(S(2.2,1.2,ax)*S(1.,.4,z)*S(-3.4,-2.8,z)*S(1.2,.4,X0[:,1]))[:,None]; steps=9; ring=np.maximum(S(.42,.16,fe_),S(.1,.03,fd)); q_=1/(((X[:,None]-X[fi][None])**2).sum(2)+1e-5)**2; follow=X+(q_[:,:,None]*(want[fi]-X[fi])[None]).sum(1)/q_.sum(1)[:,None]; want=np.where(pin[:,None]>0,want,follow); pull=.02*(60**(np.arange(steps)/(steps-1)))
    loose*=np.where(ears,1,S(.12,.45,near(X+D,(X+D)[ears])))   # the skin round the ears closes softly by itself
    for turn in range(steps):
        Y=X+D; N=normals(Y,[fs]); t,k=nearest(Y,N,TS,NS); te,ke=nearest(Y[ears],N[ears],TE,NE,far=.4); t[ears]=te; k[ears]=ke*.25
        d=np.linalg.norm(t-Y,axis=1); k*=S(1.4,.5,d) if turn>2 else 1; k*=loose*S(-5.2,-4.2,Y[:,2]); w=k*pull[turn]; m=np.maximum(pin,ring*.5)*min(4,pull[turn]*20)
        for a in range(3): D[:,a]=solve(E,deg,w+hold+m,w*(t[:,a]-X[:,a])+m*(want[:,a]-X[:,a]),D[:,a],k=.35 if turn<6 else .12)
        D=both(D)
    # the hollow of the nostrils is short, or it comes out through the narrower nose
    if pit.any(): Y=X+D; Y[pit,2]=np.minimum(Y[pit,2],-1.62+(Y[pit,2]+1.62)*.3); D=Y-X
    log('PIT',int(pit.sum()))
    # what lies inside the lids stays behind the eyeball
    by=np.zeros(n,bool); by[eye]=True; by|=np.bincount(E[0],by[E[1]],n)>0; deep=((np.linalg.norm(X-mid_,axis=1)<.545)&(fe_<.95)&~by)|socket; Y=X+D; l=np.linalg.norm(Y-mid_,axis=1,keepdims=True); Y[deep]=(mid_+(Y-mid_)*np.minimum(1,.4/np.maximum(l,1e-6)))[deep]; D=Y-X; log('BEHIND',int(deep.sum()))
    # the nostrils are painted, so their pockets are drawn shut like a skin over a drum, and the ledge under the nose and the fold beside the eye are evened out
    Y=X+D; q_=np.abs(Y[:,0]); lid=np.zeros(n); lid[by]=1; ease=np.exp(-(((q_-.42)/.17)**2+((Y[:,2]+.02)/.26)**2))*(Y[:,1]<-.2)*(1-lid)*(np.linalg.norm(Y-mid_,axis=1)>.5)*.7+S(.72,.5,q_)*np.exp(-((Y[:,2]+1.56)/.17)**2)*S(-.45,-.6,Y[:,1])*.8; ease=np.maximum(ease,pit*1.); ease=np.minimum(ease,1)
    for _ in range(60): Y=Y+(np.stack([np.bincount(E[0],Y[E[1],a_],n) for a_ in range(3)],1)/np.maximum(np.bincount(E[0],minlength=n),1)[:,None]-Y)*np.where(pit,1,ease*(1 if _<14 else 0))[:,None]*.5
    D=both(Y-X)
    Y=X+D; t,k=nearest(Y,normals(Y,[fs]),TS,NS); d=np.linalg.norm(t-Y,axis=1); ok=(loose>.8)&(k>.5)&(Y[:,2]>-4)&~ears; log('CAST',sex,'mm off mean',round(float(d[ok].mean()*u*1000),2),'p95',round(float(np.percentile(d[ok],95)*u*1000),2),'share',round(float(ok.sum()/((Y[:,2]>-4)&~ears).sum()),2))
    out=Q.copy(); out[H]=Y; rest=np.setdiff1d(np.where(Q[:,2]>-6)[0],H)
    for i in rest: d=((X-Q[i])**2).sum(1); k=np.argpartition(d,6)[:6]; w=1/(d[k]+1e-4); out[i]=Q[i]+(D[k]*w[:,None]).sum(0)/w.sum()
    # from the front the picture shows the chin and the underside of the nose a little higher than from the side: the front is what one looks at
    x_,y_,z_=np.abs(out[:,0]),out[:,1],out[:,2]; chin,base=dict(m=(.06,.075),f=(.055,.03))[sex]; out[:,2]+=chin*S(-2.75,-3.45,z_)*S(-5.4,-4.3,z_)*S(2.1,.8,x_)*S(1.6,.6,y_)+base*np.exp(-((z_+1.52)/.2)**2)*S(.8,.5,x_)*S(-.3,-.6,y_)
    for s,m in ((1,'helper-l-eye'),(-1,'helper-r-eye')): i=members(b,m); o=Q[i].mean(0); out[i]=(Q[i]-o)*.95+np.array([s*1.,0,0])
    return out*u+c
