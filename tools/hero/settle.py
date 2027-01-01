# Sets the features of a read head (faces/*_head.npz) to the height and depth they have in the turnaround (faces/*_turn.png). The reading had the shapes right, but nose and lips
# 2 to 3 mm too low and the chin too long. Needs opencv, so it runs outside Blender: python tools/hero/settle.py. The head as it was read stays in the file as `raw`.
import os,sys,cv2,numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from fit import REF,S,FARU,lens,SHEET
HERE=os.path.dirname(os.path.abspath(__file__))
def profile(M,ey,hs,n=185):
    """How far each row below the eyes lies behind the tip of the nose, and which row that is."""
    r=np.arange(int(ey)+4,int(ey)+n); e=np.array([np.nonzero(M[y])[0].min() if M[y].any() else 511 for y in r],float); e=np.convolve(np.pad(e,2,mode='edge'),[.1,.2,.4,.2,.1],'valid'); return (r-ey)/hs,e/hs
def marks(z,e):
    """Tip, under the nose, upper lip, seam, lower lip, fold, chin: where the outline turns, one after the other."""
    out=[]
    for lo,hi,sg in ((.9,1.6,-1),(1.5,1.98,1),(1.9,2.3,-1),(2.24,2.62,1),(2.45,2.85,-1),(2.7,3.12,1),(2.95,3.5,-1)): k=np.nonzero((z>lo)&(z<hi)&(np.arange(len(z))>(out[-1] if out else -1)))[0]; out.append(int(k[(sg*e[k]).argmax()]))
    return out
def person(C):
    I=C.astype(int); m=(np.abs(I-np.median(I[:40,:40].reshape(-1,3),0)).sum(2)>30).astype(np.uint8); c,_=cv2.findContours(m,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); o=np.zeros_like(m); cv2.drawContours(o,[max(c,key=cv2.contourArea)],-1,1,-1); return o
def settle(s,log=print):
    f=f'{HERE}/faces/{s}_head.npz'; G=dict(np.load(f)); V=G.get('raw',G['V']).astype(float).copy(); T=cv2.imread(f'{HERE}/faces/{s}_turn.png'); half,ey=SHEET[s]['half'],SHEET[s]['eye']; hs=half*(FARU-2.35)/FARU
    k=np.zeros(len(V),bool); k[G['g_skin_exterior']]=1; k[G['g_mouth_sock']]=0; q=G['q']; q=q[k[q].all(1)]; prof=[profile(person(c),ey,hs) for c in (T[:512,512:1024],T[:512,1024:][:,::-1])]; z=prof[0][0]; e=(prof[0][1]+prof[1][1])/2; R=REF[s]; pu=R['eye'][0]-R['mid']; img=lambda p:np.stack([(np.asarray(p,float)[:,0]-R['mid'])/pu,(R['eye'][1]-np.asarray(p,float)[:,1])/pu*SHEET[s]['tall']],1)
    for turn in range(5):
        W=np.zeros((512,512),np.uint8); d=FARU/(FARU-V[:,0]); p=np.round(np.stack([(V[:,1]*d+3)*hs,ey-V[:,2]*d*hs],1)*16).astype(np.int32)
        for t in q: cv2.fillConvexPoly(W,p[t],1,shift=4)
        zr,er=profile(W,ey,hs); a,b=marks(z,e),marks(zr,er); at=[];to=[]; mid=np.nonzero(k&(np.abs(V[:,0])<.05)&(V[:,1]<1.2))[0]; tip=V[mid,1].min(); h=e-e[a[0]]; hr=er-er[b[0]]
        for i,j in zip(a,b): v=mid[((V[mid]-np.array([0,tip+hr[j],-zr[j]]))**2).sum(1).argmin()]; at.append(v); to.append([0,h[i]-hr[j],-(z[i]-zr[j])])
        off=np.array(to)[:,1:]; to[-1][2]=0   # the ball of the chin has no height of its own; the edge of the jaw says how long it is
        # the front: width and height of the wings of the nose, the edge of the jaw
        N=np.zeros_like(V); np.add.at(N,q[:,0],np.cross(V[q[:,1]]-V[q[:,0]],V[q[:,2]]-V[q[:,0]])); [np.add.at(N,q[:,c],np.cross(V[q[:,(c+1)%4]]-V[q[:,c]],V[q[:,(c+3)%4]]-V[q[:,c]])) for c in (1,2,3)]; N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-12)
        m=lens(V[:,1]); P=np.stack([V[:,0]*m,V[:,2]*m],1); nose=np.zeros(len(V),bool); nose[G['g_nose_region']]=1; no=np.nonzero(nose&(V[:,0]>0)&(V[:,2]<-1.05)&(V[:,2]>-1.62)&(N[:,0]>.8)&(V[:,1]>tip+.35))[0]; w=img(R['wing']); v=no[P[no,0].argmax()]; at.append(v); to.append([(w[:,0].max()-P[v,0])/m[v],0,off[0,1]*.5+off[1,1]*.5])
        rim=np.nonzero(k&(np.abs(N[:,1])<.22)&(V[:,0]>-.02)&(V[:,1]<2.4)&(V[:,2]<-1.6)&(V[:,2]>-4.8)&((N[:,0]>.25)|(N[:,2]<-.5)))[0]; far=[]
        for g in img(R['jaw'])[2:]:
            l=((P[rim]-g)**2).sum(1); v=rim[l.argmin()]; 
            if l.min()<.5**2: at.append(v); g_=g-P[v]; to.append([g_[0]/m[v],0,g_[1]/m[v]]); far.append(np.hypot(*g_))
        low=img(R['jaw'])[-1,1]; at=np.array(at); to=np.array(to); at_=np.r_[at,at]; X=np.concatenate([V[at],V[at]*[-1,1,1]]); Y=np.concatenate([to,to*[-1,1,1]]); hold=np.array([[s_*x,-.4,z_] for s_ in (1,-1) for x in (.5,1.,1.5) for z_ in (.15,-.25)]+[[0,-1.,-.1],[0,-.8,.5]]); X=np.concatenate([X,hold]); Y=np.concatenate([Y,hold*0])   # the eyes stay
        ker=lambda a_,c=.42:np.exp(-((a_[:,None]-X[None])**2*[1,.35,1]).sum(2)/(2*c*c)); amp=np.linalg.solve(ker(X)+np.eye(len(X))*.12,Y); near_=S(2.6,1.2,V[:,1])[:,None]; mv=np.concatenate([ker(c)@amp for c in np.array_split(V,20)]); V=V+mv*near_
        log('SETTLE',s,turn,'mm height of tip, under nose, lip, seam, lip, fold, chin',(off[:,1]*31.1).round(1),'depth',(off[:,0]*31.1).round(1),'jaw off',round(float(np.mean(far))*31,1),'wing',round(float(to[7,0]*31),1))
    G['raw']=G.get('raw',G['V']); G['V']=V.astype(np.float32); np.savez_compressed(f,**G)
if __name__=='__main__': [settle(s) for s in 'mf']
