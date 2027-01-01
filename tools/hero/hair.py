# The lashes, planted on the lid as fine strips. Hair itself is cut out of its sheets by wig.py and put on the body by comb.py.
import bpy, numpy as np
class Mesh:
    def __init__(s): s.v=[]; s.f=[]; s.uv=[]; s.ride=[]
    def strip(s,P,N,w):
        """A strip along the points `P`, facing `N`, `w` wide at each."""
        P=np.array(P); N=np.array(N); T=np.gradient(P,axis=0); T/=np.maximum(np.linalg.norm(T,axis=1,keepdims=True),1e-9); X=np.cross(T,N); X/=np.maximum(np.linalg.norm(X,axis=1,keepdims=True),1e-9); b=len(s.v)
        for p,x,k in zip(P,X,w): s.v+=[p+x*k*.5*t for t in (-1,0,1)]
        for i in range(len(P)-1):
            for k in range(2): q=b+i*3+k; s.f.append((q,q+1,q+4,q+3)); s.uv+=[(.5,.5)]*4
def lashes(P,e):
    """The edge of the upper lid as a line and a fringe of its own: painted on the skin it was a blur."""
    M=Mesh(); ids=[6844,6841,6838,6785,6784,6790,6793,6796,6799]; Q=P*[-1,1,1]
    for s in (1,-1):   # each point rides on the two points of the lid beside it, whatever shape the face takes
        I=ids if s>0 else [int(np.argmin(((Q-P[k])**2).sum(1))) for k in ids]; L=P[I]; c=e*np.array([s,1,1]); N=L-c; N/=np.linalg.norm(N,axis=1,keepdims=True); up=np.array([0,-.2,1.]); w=np.array([.0003,.0006,.0009,.0010,.0011,.0012,.0013,.0013,.0008])
        M.strip(L+N*.0004+up*w[:,None]*.30,N,w); M.ride+=[(k,k,0.) for k in I for _ in range(3)]
        for t in np.linspace(2.6,7.7,13): k=int(t); f=t-k; q=L[k]*(1-f)+L[k+1]*f; n=N[k]*(1-f)+N[k+1]*f; o=(t-3)/5; g=n*.8+np.array([s*(.1+.75*o),0,.28]); g/=np.linalg.norm(g); l=.0016+.0020*o; X=[q+n*.0004+g*l*u+np.array([0,0,1])*l*.35*u*u for u in (0,.45,.8,1)]; x=np.cross(g,[s,0,0]); M.strip(X,[x/np.linalg.norm(x)]*4,np.array([.0005,.0004,.00026,.0001])); M.ride+=[(I[k],I[k+1],f)]*12
    return M
def grow(O,rig,P):
    """Puts the lashes on the face at the points `P` and takes the closed hair of old away."""
    for o in [o for o in O if o.name=='hair' or o.name.startswith('hair_')]: O.remove(o)
    b=O['skin']; g=b.vertex_groups['helper-l-eye'].index; M=lashes(P,P[[v.index for v in b.data.vertices if any(x.group==g and x.weight>.5 for x in v.groups)]].mean(0)); assert np.isfinite(np.array(M.v)).all()
    m=bpy.data.materials.new('lashes'); m.use_nodes=True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.02,.012,.01,1); me=bpy.data.meshes.new('lashes'); me.from_pydata([tuple(p) for p in M.v],[],M.f); me.uv_layers.new(name='uv').data.foreach_set('uv',np.array(M.uv,np.float32).ravel()); me.materials.append(m); o=bpy.data.objects.new('lashes',me); bpy.context.scene.collection.objects.link(o)
    for p in me.polygons: p.use_smooth=True
    o['ride']=[x for r in M.ride for x in map(float,r)]; o.vertex_groups.new(name='head').add(list(range(len(M.v))),1,'REPLACE'); o.parent=rig; o.modifiers.new('Armature','ARMATURE').object=rig
