# From where each cell of the drawn sheets looks at the head: python tools/hero/lens.py  ->  tools/hero/faces/lens.json
# The finished head is laid over the shaved head of `faces/*_turn.png` cell by cell until the outlines lie on each other; hair is then cut with the same six cameras.
import sys,os,json,cv2,numpy as np
from scipy.optimize import minimize
HERE=os.path.dirname(os.path.abspath(__file__)); FAR=.9/.0311; CELLS=dict(front=(0,0),left=(512,0),right=(1024,0),three=(0,512),back=(512,512),top=(1024,512)); MID=np.array([0,2.,0.])
START=dict(front=(0,0),left=(90,0),right=(-90,0),three=(45,0),back=(180,0),top=(0,65))
def axes(yaw,pitch):
    """To the camera, picture right, picture down. Yaw 0 looks at the face, 90 at the side with the nose to the left; pitch 90 looks from above."""
    a,p=np.radians((yaw,pitch)); c=np.array([np.sin(a)*np.cos(p),-np.cos(a)*np.cos(p),np.sin(p)]); r=np.array([np.cos(a),np.sin(a),0]); return c,r,np.cross(c,r)*-1
def project(P,q):
    """Where points (in halves of the way between the eyes, from between the eyeballs) stand in a cell, and how near they are. `q`: yaw, pitch, pixels to a half, x, y."""
    c,r,d=axes(q[0],q[1]); V=np.asarray(P)-MID; n=V@c; k=q[2]*FAR/(FAR-n); return np.stack([q[3]+(V@r)*k,q[4]+(V@d)*k],-1),n
def shade(P,F,q,n=512): I=np.zeros((n,n),np.uint8); xy,_=project(P,q); cv2.fillPoly(I,list(np.round(xy[F]*8).astype(np.int32)),1,shift=3) if 0 else [cv2.fillConvexPoly(I,t,1,shift=3) for t in np.round(xy[F]*8).astype(np.int32)]; return I
def person(C): I=C.astype(int); return (np.abs(I-np.median(I[:24].reshape(-1,3),0)).sum(2)>34).astype(np.uint8)
def head(s):
    """The skin of the finished head of a man or a woman in those halves: points and triangles."""
    G=np.load(os.path.join(HERE,'faces',f'{s}_skin.npz')); return G['P'],G['F']
# what an outline cannot tell is read by eye off the picture: irises and the tip of the nose, pixels in the cell
SEEN=dict(m=dict(front=((203.6,198.7),(309.1,198.7),None),three=((154,192),(246,190),(182,250)),top=(None,None,(258,447))),f=dict(front=((208.4,205.7),(314.6,204.9),None),three=((160,194),(252,193),(195,250)),top=(None,None,(256,440))))
if __name__=='__main__':
    out={}
    for s in 'mf':
        show=[]; P,F=head(s); T=cv2.imread(f'{HERE}/faces/{s}_turn.png'); out[s]={}
        for v,(x,y) in CELLS.items():
            m=person(T[y:y+512,x:x+512]); m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((9,9))); half={'m':52.76,'f':53.06}[s]; yaw,pit=START[v]; row={'m':197.1,'f':202.3}[s]; q0=np.array([yaw,pit,half*(FAR-2.35)/FAR,256.,row]); 
            free=v in('three','top'); k_=(abs(P[:,0])<.15)&(P[:,2]<-.8)&(P[:,2]>-1.6); tip=P[k_][P[k_][:,1].argmin()]; mark=[(p,t) for p,t in zip(((-1,-.42,0),(1,-.42,0),tip),SEEN[s].get(v,(None,)*3)) if t]
            def full(z): q=q0.copy(); q[2:]=[q0[2]*(1+z[2]*.05),q0[3]+z[3]*20,q0[4]+z[4]*20]; q[0]+=z[0]*10; q[1]+=z[1]*10; return q
            H=F[(P[F][:,:,2]>-3.2).all(1)]
            def cost(z):
                q=full(z); I=shade(P,H,q); xy,_=project(np.array([[0,2.,-3.0]]),q); end=int(np.clip(xy[0,1],60,511)) if v!='top' else 330; land=np.mean([np.linalg.norm(project(np.array([a]),q)[0][0]-t) for a,t in mark]) if mark else 0; A=m.copy(); A[end:]=0; J=I.copy(); J[end:]=0; return 1-(A&J).sum()/max((A|J).sum(),1)+.004*land+(.002 if free else .3)*(z[0]**2+z[1]**2)+.002*z[2]**2
            best=None
            for dy in ((0,) if v!='top' else (-1.5,0,1.5)):
                z=np.zeros(5); z[1]=dy
                if v!='front': b=cv2.boundingRect(m); I=shade(P,H,full(z)); a=cv2.boundingRect(I); z[3]=(b[0]-a[0])/20; z[4]=(b[1]-a[1])/20
                S=np.array([z]+[z+e*(.6 if i<3 else .4) for i,e in enumerate(np.eye(5))]); r=minimize(cost,z,method='Nelder-Mead',options=dict(initial_simplex=S,maxfev=170,xatol=.01,fatol=1e-4))
                if best is None or r.fun<best.fun: best=r
            q=full(best.x); out[s][v]=[round(float(k),3) for k in q]; print(s,v,'off',round(best.fun,3),out[s][v],'marks off px',[round(float(np.linalg.norm(project(np.array([a]),q)[0][0]-t)),1) for a,t in mark],flush=True); I=shade(P,H,q); C=T[y:y+512,x:x+512].copy(); cs,_=cv2.findContours(I,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); cv2.drawContours(C,cs,-1,(0,0,255),1); show.append(C)
        os.path.isdir('.scratch/shots') and cv2.imwrite(f'.scratch/shots/lens_{s}.png',np.vstack([np.hstack(show[:3]),np.hstack(show[3:])]))
    json.dump(out,open(f'{HERE}/faces/lens.json','w'),indent=1)
