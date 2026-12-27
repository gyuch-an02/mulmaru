# How the body and face can differ: every shape is a real MakeHuman body made beside the first one, kept as the way each
# point and joint moves. Written to shapes.npz; export.py lays them on the clothes as well.
import bpy, sys, os, importlib, numpy as np
S='bl_ext.user_default.mpfb.services.'
H=importlib.import_module(S+'humanservice').HumanService; T=importlib.import_module(S+'targetservice').TargetService
OUT=sys.argv[sys.argv.index('--')+1]; R=os.path.join(os.path.dirname(importlib.import_module(S+'targetservice').__file__),'..','data','targets')
src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'hero.py'),encoding='utf8').read().split('\n'); ns={}
exec([l for l in src if l.startswith('FACE=')][0],ns); FACE=ns['FACE']
def coords(b): k=b.shape_key_add(name='mix',from_mix=True); a=np.array([v.co[:] for v in k.data]); b.shape_key_remove(k); return a
def human(face=FACE,race=None,**kw):
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    m=T.get_default_macro_info_dict(); m.update(gender=1.0,age=0.61,muscle=0.62,weight=0.42,height=0.58,proportions=0.72); m['race']=race or dict(asian=.35,caucasian=.55,african=.10); m.update(kw); b=H.create_human(macro_detail_dict=m)
    for k,v in face.items(): T.load_target(b,os.path.join(R,k+'.target.gz'),weight=v)
    rig=H.add_builtin_rig(b,'game_engine'); return coords(b),{x.name:np.array(x.head_local[:]) for x in rig.data.bones},b
P,J,b=human(); body=[v.index for v in b.data.vertices if any(b.vertex_groups[g.group].name=='body' for g in v.groups)]
lo,hi=P[body][:,2].min(),P[body][:,2].max(); out={'base':P,'names':np.array(list(J)),'joints':np.array(list(J.values()))}
grp=lambda n:np.array([v.index for v in b.data.vertices if any(b.vertex_groups[g.group].name==n and g.weight>.5 for g in v.groups)])
out.update(body=np.array(body),eyes=np.concatenate([grp('helper-l-eye'),grp('helper-r-eye')]))
soft={k:v*.35 for k,v in FACE.items() if not k.startswith(('chin/chin-width','head/head-age','head/head-rect','eyebrows'))}
def more(f,arms='',legs=''):
    for part,t in (('arms',arms),('legs',legs)):
        if t: k,v=t.split(':'); f.update({f'{part}/{s}-{q}{part[:-1] if part=="legs" else "arm"}-{k}':float(v) for s in 'lr' for q in ('lower','upper')})
    return {**FACE,**f}
WHOLE=dict(female=dict(face={'eyes/l-eye-scale-incr':.35,'eyes/r-eye-scale-incr':.35,'chin/chin-width-decr':.3,'mouth/mouth-lowerlip-volume-incr':.25,'mouth/mouth-angles-up':.3},gender=0.0,age=.42,muscle=.5,weight=.45,cupsize=.45,firmness=.7),thin=dict(weight=0.,muscle=.5,face=more({'torso/measure-waist-circ-decr':.7,'neck/measure-neck-circ-decr':.5,'head/head-fat-decr':.4},arms='fat-decr:.8',legs='fat-decr:.8')),
    heavy=dict(weight=1.,muscle=.35,face=more({'stomach/stomach-tone-decr':1.,'stomach/stomach-pregnant-incr':.45,'torso/measure-waist-circ-incr':1.,'torso/measure-hips-circ-incr':.7,'torso/measure-bust-circ-incr':.6,'neck/neck-double-incr':.6,'neck/measure-neck-circ-incr':.7,'head/head-fat-incr':.5},arms='fat-incr:1',legs='fat-incr:1')),
    strong=dict(muscle=1.,weight=.6,face=more({'torso/torso-vshape-incr':.7,'torso/torso-muscle-pectoral-incr':.7,'torso/torso-muscle-dorsi-incr':.7,'torso/measure-shoulder-dist-incr':.5,'neck/measure-neck-circ-incr':.6},arms='muscle-incr:1',legs='muscle-incr:.6')),
    weak=dict(muscle=.1,face=more({'torso/measure-shoulder-dist-decr':.7,'torso/torso-vshape-decr':.6,'torso/torso-muscle-pectoral-decr':.6},arms='muscle-decr:.8')),asian=dict(race=dict(asian=1.,caucasian=0.,african=0.)),african=dict(race=dict(asian=0.,caucasian=0.,african=1.)),young=dict(age=.5))
for n,kw in WHOLE.items():
    Q,j,_=human(**kw); l,h=Q[body][:,2].min(),Q[body][:,2].max(); k=(hi-lo)/(h-l); f=lambda a:(a-np.array([0,0,l]))*k+np.array([0,0,lo]); out['d_'+n]=f(Q)-P; out['j_'+n]=f(np.array([j[x] for x in J]))-out['joints']; print('SHAPE',n,round(k,3),out['d_'+n][body].__abs__().max().round(3))
P0,_,b=human()
# One slider: what adds at full, minus what takes away at full, halved.
two=lambda p:[(f'{p[0]}l-{p[1]}',1),(f'{p[0]}r-{p[1]}',1)]
SLIDE=dict(jaw=(['chin/chin-width-incr','chin/chin-bones-incr'],['chin/chin-width-decr','chin/chin-bones-decr']),chin=(['chin/chin-height-incr','chin/chin-prominent-incr'],['chin/chin-height-decr','chin/chin-prominent-decr']),
    fat=(['head/head-fat-incr'],['head/head-fat-decr']),bones=(['cheek/*-cheek-bones-incr'],['cheek/*-cheek-bones-decr']),
    eyes=(['eyes/*-eye-scale-incr'],['eyes/*-eye-scale-decr']),tilt=(['eyes/*-eye-corner2-up'],['eyes/*-eye-corner2-down']),apart=(['eyes/*-eye-trans-out'],['eyes/*-eye-trans-in']),brow=(['eyebrows/eyebrows-trans-up'],['eyebrows/eyebrows-trans-down']),
    nose=(['nose/nose-scale-horiz-incr','nose/nose-nostrils-width-incr'],['nose/nose-scale-horiz-decr','nose/nose-nostrils-width-decr']),bridge=(['nose/nose-scale-depth-incr','nose/nose-hump-incr'],['nose/nose-scale-depth-decr','nose/nose-hump-decr']),long=(['nose/nose-scale-vert-incr'],['nose/nose-scale-vert-decr']),
    mouth=(['mouth/mouth-scale-horiz-incr'],['mouth/mouth-scale-horiz-decr']),lips=(['mouth/mouth-upperlip-volume-incr','mouth/mouth-lowerlip-volume-incr','mouth/mouth-upperlip-height-incr','mouth/mouth-lowerlip-height-incr'],['mouth/mouth-upperlip-volume-decr','mouth/mouth-lowerlip-volume-decr','mouth/mouth-upperlip-height-decr','mouth/mouth-lowerlip-height-decr']),age=(['head/head-age-incr'],['head/head-age-decr']))
for n,(more,less) in SLIDE.items():
    d=np.zeros_like(P)
    for side,sg in ((more,.5),(less,-.5)):
        for t in side:
            for f in ([t] if '*' not in t else [t.replace('*','l'),t.replace('*','r')]):
                k=T.load_target(b,os.path.join(R,f+'.target.gz'),weight=1.0); k=k if hasattr(k,'data') else b.data.shape_keys.key_blocks[-1]; d+=sg*(np.array([v.co[:] for v in k.data])-np.array([v.co[:] for v in b.data.shape_keys.key_blocks[0].data])); k.value=0
    out['d_'+n]=d; print('SLIDE',n,abs(d).max().round(4))
np.savez(OUT+'/shapes.npz',**out)
