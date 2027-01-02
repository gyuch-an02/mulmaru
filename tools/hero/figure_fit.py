# Writes the change of her body (figure.py) into the shape `asian_f` and the joints of every piece in hero.glb. Point numbers stay as they are.
import json,struct
from figure import *
from scipy.spatial import cKDTree
GAP=.008; OVER={'coat':('baji','legs'),'durumagi':('baji','legs')}
FIT={'top':(.5,.009,[(.9,1),(1.36,1),(1.42,.5),(1.46,.35),(1.5,.35)]),'legs':(.35,.009,[(.3,.0),(.45,.6),(.6,1),(1.,1)]),'jeogori':(.3,.016,[(.9,1),(1.4,1),(1.45,0)])}
def near(pts,src,k):
    d,I=cKDTree(src).query(pts,k); V=src[I]-pts[:,None]; d2=d*d; h=d2.mean(1)[:,None]+1e-9; w=1/(d2/h+.02); A=np.concatenate([np.ones((len(pts),k,1)),V/np.sqrt(h)[...,None]],-1); M=np.einsum('nki,nk,nkj->nij',A,w,A); M[:,[1,2,3],[1,2,3]]+=.03*w.sum(1)[:,None]
    s=np.linalg.solve(M,np.broadcast_to(np.array([1.,0,0,0])[None,:,None],(len(pts),4,1)))[...,0]; return I,np.einsum('nj,nkj,nk->nk',s,A,w)
def joints15(jt):
    i=names.index; L=lambda a,b,t:a+(b-a)*t; g={'hips':(jt[i('thigh_l')]+jt[i('thigh_r')])/2,'chest':jt[i('spine_02')],'head':L(jt[i('neck_01')],jt[i('head')],.45)}
    for s,x in (('L','l'),('R','r')):
        for a,b in (('arm','upperarm_'),('fore','lowerarm_'),('hand','hand_'),('leg','thigh_'),('shin','calf_'),('foot','foot_')): g[a+s]=jt[i(b+x)]
    return g
def patch(src_,dst,P,J):
    raw=open(src_,'rb').read(); n=struct.unpack('<I',raw[12:16])[0]; j=json.loads(raw[20:20+n]); B=bytearray(raw[28+n:]); ex=j['scenes'][0]['extras']; assert not ex.get('figure'),'this hero.glb has her figure already: start from a fresh export'; ex['figure']=1; V=j['bufferViews']; pv=V[ex['shapes']]; o0=pv.get('byteOffset',0); pk=bytes(B[o0:o0+pv['byteLength']])
    qb,_=posed(base,H0); qo,jo=posed(OLD,JOLD); qn,jn=posed(P,J); E=(qn-qo)[body]; src=qb[body]; new=bytearray()
    a,b=joints15(jn),joints15(jo)
    for k in ex['joints']['asian_f']: ex['joints']['asian_f'][k]=[round(float(c),4) for c in np.array(ex['joints']['asian_f'][k])+a[k]-b[k]]
    todo=[]
    for m in j['meshes']:
        for p in m['primitives']:
            rows=p.get('extras',{}).get('shapes')
            if not rows: continue
            A=j['accessors'][p['attributes']['POSITION']]; v=V[A['bufferView']]; X=np.frombuffer(B,'<f4',A['count']*3,v.get('byteOffset',0)+A.get('byteOffset',0)).reshape(-1,3).astype(float); face=m['name'].startswith(('skin','eyes','lashes')); i=m['name']
            g_=lambda n:(lambda a:np.frombuffer(B,{5121:'u1',5123:'<u2',5126:'<f4'}[a['componentType']],a['count']*4,V[a['bufferView']].get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,4))(j['accessors'][p['attributes'][n]]); nd=[j['nodes'][q]['name'] for q in j['skins'][0]['joints']]; sleeve=(np.isin(g_('JOINTS_0'),[i for i,q in enumerate(nd) if q[:-1] in('arm','fore','hand')])*g_('WEIGHTS_0').astype(float)).sum(1)/np.maximum(g_('WEIGHTS_0').astype(float).sum(1),1e-9)
            I,w=near(X,src,4 if face else 16); e=(E[I]*w[...,None]).sum(1)
            if not face:   # low down the hands hang beside the hips: a sleeve follows the arm alone, the rest the body alone
                for part,who in((arm[body]>.5,sleeve>.5),(arm[body]<.5,sleeve<=.5)):
                    q=np.nonzero(who&(X[:,1]<1.18))[0]
                    if len(q): I,w=near(X[q],src[part],16); t_=np.clip((1.18-X[q,1])/.08,0,1)[:,None]; e[q]+=((E[part][I]*w[...,None]).sum(1)-e[q])*t_
            if face: e*=np.clip((1.50-X[:,1])/.03,0,1)[:,None]
            if m['name'] in FIT:   # her clothes lie closer: what stands off the body is taken in, the folds stay
                Y=X+e
                for k,step,at,c,by in rows:
                    if k in('female','asian','asian_f'): ix=np.frombuffer(pk,'<u2',c,at); Y[ix]+=np.frombuffer(pk,'<i2' if by==2 else 'i1',c*3,at+c*2).reshape(-1,3)*step
                dd,ii=cKDTree(qn[body]).query(Y,8); ww=1/(dd+.004); ww/=ww.sum(1,keepdims=True); c_=(qn[body][ii]*ww[...,None]).sum(1)-Y; l=np.linalg.norm(c_,axis=1); share,keep,zz=FIT[m['name']]
                e+=c_*(np.clip(l-keep,0,None)/np.maximum(l,1e-6)*share*np.interp(Y[:,1],*zip(*zz)))[:,None]
            Y=X.copy()   # where it lies on her now, and where it will lie
            for k,step,at,c,by in rows:
                if k in('female','asian','asian_f'): ix=np.frombuffer(pk,'<u2',c,at); Y[ix]+=np.frombuffer(pk,'<i2' if by==2 else 'i1',c*3,at+c*2).reshape(-1,3)*step
            todo.append((m['name'],p,rows,X,e,Y,face,sleeve))
    for name,p,rows,X,e,Y,face,sleeve in todo:   # what is worn over hangs from the hips and keeps the room it had over what is under it
        if name not in OVER: continue
        free=1-np.clip(sleeve*3,0,1)   # not the sleeves
        low=np.clip((1.0-Y[:,1])/.12,0,1)*free; d_,i_=cKDTree(np.c_[Y,free*.5]).query(np.c_[Y,free*.5],160); g_=np.exp(-(d_/.07)**2); g_/=g_.sum(1,keepdims=True); e+=((e[i_]*g_[...,None]).sum(1)-e)*low[:,None]
        mid=np.array([0,-.01]); r=Y[:,[0,2]]-mid; l_=np.maximum(np.linalg.norm(r,axis=1),1e-6); n_=np.stack([r[:,0]/l_,0*l_,r[:,1]/l_],1); lost=np.zeros(len(Y))
        for under in OVER[name]:
            A,M=[np.concatenate([t[5] if q else t[4] for t in todo if t[0]==under]) for q in(1,0)]; dd,ii=cKDTree(A).query(Y,12); w=1/(dd+.01)**2; w/=w.sum(1,keepdims=True)
            lost=np.maximum(lost,np.clip((((M[ii]*w[...,None]).sum(1)-e)*n_).sum(1)+GAP,0,.035)*(dd[:,0]<.1)*free*np.clip((1.1-Y[:,1])/.1,0,1))
        an=((np.arctan2(r[:,0],r[:,1])/np.pi+1)*18).astype(int)%36; yb=np.clip(((1.12-Y[:,1])/.02).astype(int),0,49); G_=np.zeros((36,50)); np.maximum.at(G_,(an,yb),lost*(yb>0))
        from scipy.ndimage import gaussian_filter,map_coordinates
        G_=np.maximum.accumulate(gaussian_filter(G_,(1.5,2.),mode=('wrap','nearest')),1); G_=gaussian_filter(G_,(1.5,2.5),mode=('wrap','nearest')); af=(np.arctan2(r[:,0],r[:,1])/np.pi+1)*18-.5; yf=np.clip((1.12-Y[:,1])/.02-.5,0,49); e+=n_*(map_coordinates(np.pad(G_,((2,2),(0,0)),mode='wrap'),[af+2,yf],order=1,mode='nearest')*free*(yb>0))[:,None]; print(name,'let out',G_.max().round(3))
    for name,p,rows,X,e,Y,face,sleeve in todo:
            had={r[0] for r in rows}; out=[]
            for r in rows+([] if 'asian_f' in had else [['asian_f',0,0,0,1]]):
                k,step,at,c,by=r; ix=np.frombuffer(pk,'<u2',c,at); d=np.frombuffer(pk,'<i2' if by==2 else 'i1',c*3,at+c*2).reshape(-1,3)
                if k=='asian_f':
                    f=e.copy(); f[ix]+=d*step; on=np.nonzero(abs(f).max(1)>(5e-5 if face else 4e-4))[0]; by=2   # two bytes: the cloth of her body shows every step
                    if not len(on): continue
                    step=float(abs(f).max())/32767; ix=on.astype('<u2'); d=np.round(f[on]/step).astype('<i2'); c=len(on)
                while len(new)%2: new.append(0)
                out.append([k,step,len(new),c,by]); new+=ix.tobytes()+d.tobytes()
            p['extras']['shapes']=out
    assert o0+pv['byteLength']>=len(B)-4; B=B[:o0]+new; pv['byteLength']=len(new)
    while len(B)%4: B.append(0)
    j['buffers'][0]['byteLength']=len(B); js=json.dumps(j,separators=(',',':'),ensure_ascii=False).encode(); js+=b' '*(-len(js)%4); open(dst,'wb').write(struct.pack('<4sII',b'glTF',2,28+len(js)+len(B))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(B),b'BIN\0')+B); print(dst,len(B))
