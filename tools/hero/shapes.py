# How the body and face can differ: every shape is a real MakeHuman body made beside the first one, kept as the way each
# point and joint moves. Written to shapes.npz; export.py lays them on the clothes as well.
import bpy, sys, os, importlib, numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from fit import fit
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
# The Korean faces stand on their own: laid over FACE, the rugged first face showed through and nobody took them for Korean.
both=lambda f:{q:v for k,v in f.items() for q in ([k.replace('*',s) for s in 'lr'] if '*' in k else [k])}
KOREAN=both({'eyes/*-eye-scale-incr':.3,'eyes/*-eye-height2-decr':.12,'eyes/*-eye-height3-decr':.1,'eyes/*-eye-corner2-up':.28,'eyes/*-eye-bag-decr':.5,'nose/nose-width1-decr':.25,'nose/nose-width2-decr':.4,'nose/nose-width3-decr':.3,'nose/nose-flaring-decr':.5,'nose/nose-point-width-decr':.45,'nose/nose-scale-depth-incr':.2,'nose/nose-hump-decr':.2,'nose/nose-scale-vert-incr':.1,'mouth/mouth-scale-horiz-decr':.1,'mouth/mouth-upperlip-volume-decr':.5,'mouth/mouth-lowerlip-volume-decr':.3,'mouth/mouth-upperlip-height-decr':.3,'mouth/mouth-lowerlip-height-decr':.3,'mouth/mouth-angles-up':.5,'chin/chin-width-decr':.1,'chin/chin-prominent-incr':.3,'cheek/*-cheek-volume-decr':.45,'head/head-oval':.2,'head/head-scale-horiz-decr':.3,'head/head-fat-decr':.35,'eyebrows/eyebrows-trans-down':.1,'eyebrows/eyebrows-angle-up':.05,'cheek/*-cheek-bones-incr':.1})
KOREAN_F=both({'eyes/*-eye-scale-incr':.52,'eyes/*-eye-height2-decr':.1,'eyes/*-eye-corner2-up':.28,'eyes/*-eye-bag-decr':.4,'nose/nose-width1-decr':.15,'nose/nose-width2-decr':.35,'nose/nose-width3-decr':.35,'nose/nose-flaring-decr':.6,'nose/nose-point-width-decr':.55,'nose/nose-scale-vert-decr':.15,'nose/nose-point-up':.15,'nose/nose-hump-decr':.3,'mouth/mouth-scale-horiz-decr':.3,'mouth/mouth-angles-up':.45,'mouth/mouth-lowerlip-volume-decr':.05,'mouth/mouth-cupidsbow-incr':.3,'chin/chin-width-decr':.2,'chin/chin-bones-decr':.2,'cheek/*-cheek-volume-decr':.32,'head/head-oval':.35,'head/head-scale-horiz-decr':.3,'head/head-fat-decr':.2,'head/head-age-decr':.35,'eyebrows/eyebrows-angle-up':.22,'eyebrows/eyebrows-trans-up':.15,'eyes/*-eye-epicanthus-in':.15})
# Bodies that work with their hands: muscle and bone show, as on real people. Without these the trunk was a smooth tube.
KOREAN.update(both({'torso/torso-muscle-pectoral-incr':.4,'torso/torso-muscle-dorsi-incr':.35,'torso/torso-vshape-incr':.3,'stomach/stomach-tone-incr':.8,'pelvis/pelvis-tone-incr':.5,'arms/*-upperarm-shoulder-muscle-incr':.45,'arms/*-upperarm-muscle-incr':.4,'arms/*-lowerarm-muscle-incr':.35,'legs/*-upperleg-muscle-incr':.4,'legs/*-lowerleg-muscle-incr':.4}))
KOREAN_F.update(both({'stomach/stomach-tone-incr':.55,'pelvis/pelvis-tone-incr':.4,'torso/torso-muscle-dorsi-incr':.15,'arms/*-upperarm-shoulder-muscle-incr':.2,'arms/*-upperarm-muscle-incr':.15,'arms/*-lowerarm-muscle-incr':.15,'legs/*-upperleg-muscle-incr':.3,'legs/*-lowerleg-muscle-incr':.3}))
def more(f,arms='',legs=''):
    for part,t in (('arms',arms),('legs',legs)):
        if t: k,v=t.split(':'); f.update({f'{part}/{s}-{q}{part[:-1] if part=="legs" else "arm"}-{k}':float(v) for s in 'lr' for q in ('lower','upper')})
    return {**FACE,**f}
WHOLE=dict(female=dict(face={'eyes/l-eye-scale-incr':.35,'eyes/r-eye-scale-incr':.35,'chin/chin-width-decr':.3,'mouth/mouth-lowerlip-volume-incr':.25,'mouth/mouth-angles-up':.3},gender=0.0,age=.42,muscle=.5,weight=.45,cupsize=.45,firmness=.7),thin=dict(weight=0.,muscle=.5,face=more({'torso/measure-waist-circ-decr':.7,'neck/measure-neck-circ-decr':.5,'head/head-fat-decr':.4},arms='fat-decr:.8',legs='fat-decr:.8')),
    heavy=dict(weight=1.,muscle=.35,face=more({'stomach/stomach-tone-decr':1.,'stomach/stomach-pregnant-incr':.45,'torso/measure-waist-circ-incr':1.,'torso/measure-hips-circ-incr':.7,'torso/measure-bust-circ-incr':.6,'neck/neck-double-incr':.6,'neck/measure-neck-circ-incr':.7,'head/head-fat-incr':.5},arms='fat-incr:1',legs='fat-incr:1')),
    strong=dict(muscle=1.,weight=.6,face=more({'torso/torso-vshape-incr':.7,'torso/torso-muscle-pectoral-incr':.7,'torso/torso-muscle-dorsi-incr':.7,'torso/measure-shoulder-dist-incr':.5,'neck/measure-neck-circ-incr':.6},arms='muscle-incr:1',legs='muscle-incr:.6')),
    weak=dict(muscle=.1,face=more({'torso/measure-shoulder-dist-decr':.7,'torso/torso-vshape-decr':.6,'torso/torso-muscle-pectoral-decr':.6},arms='muscle-decr:.8')),asian=dict(race=dict(asian=1.,caucasian=0.,african=0.),age=.5,face=KOREAN),african=dict(race=dict(asian=0.,caucasian=0.,african=1.)),young=dict(age=.5),
    asian_f=dict(race=dict(asian=1.,caucasian=0.,african=0.),gender=0.0,age=.47,muscle=.5,weight=.42,cupsize=.45,firmness=.7,face=KOREAN_F))   # what a woman still lacks when both `female` and `asian` are on
for n,kw in WHOLE.items():
    Q,j,b_=human(**kw); Q=fit(Q,b_,'f' if n=='asian_f' else 'm') if n.startswith('asian') else Q; l,h=Q[body][:,2].min(),Q[body][:,2].max(); k=(hi-lo)/(h-l); f=lambda a:(a-np.array([0,0,l]))*k+np.array([0,0,lo]); out['d_'+n]=f(Q)-P; out['j_'+n]=f(np.array([j[x] for x in J]))-out['joints'];
    if n=='asian_f': out['d_'+n]-=out['d_female']+out['d_asian']; out['j_'+n]-=out['j_female']+out['j_asian']
    print('SHAPE',n,round(k,3),out['d_'+n][body].__abs__().max().round(3))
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
