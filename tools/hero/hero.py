import bpy, sys, os, math, importlib
from mathutils import Vector
S='bl_ext.user_default.mpfb.services.'
H=importlib.import_module(S+'humanservice').HumanService; T=importlib.import_module(S+'targetservice').TargetService
OUT=sys.argv[sys.argv.index('--')+1]
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
m=T.get_default_macro_info_dict(); print(m)
m.update(gender=1.0,age=0.61,muscle=0.62,weight=0.42,height=0.58,proportions=0.72); m['race']=dict(asian=.35,caucasian=.55,african=.10)
b=H.create_human(macro_detail_dict=m)
FACE={'head/head-rectangular':.35,'cheek/l-cheek-bones-incr':.5,'cheek/r-cheek-bones-incr':.5,'cheek/l-cheek-volume-decr':.55,'cheek/r-cheek-volume-decr':.55,'chin/chin-width-incr':.25,'chin/chin-prominent-incr':.25,'eyebrows/eyebrows-trans-down':.35,'eyebrows/eyebrows-trans-forward':.35,'nose/nose-hump-incr':.3,'mouth/mouth-angles-up':.55,'mouth/mouth-lowerlip-volume-decr':.6,'mouth/mouth-upperlip-volume-decr':.35,'mouth/mouth-scale-horiz-incr':.25,'mouth/mouth-trans-backward':.2,'head/head-age-incr':.35}
R=os.path.join(os.path.dirname(importlib.import_module(S+'targetservice').__file__),'..','data','targets')
for k,v in FACE.items(): T.load_target(b,os.path.join(R,k+'.target.gz'),weight=v)
rig=H.add_builtin_rig(b,'game_engine')
print('BONES',[(x.name,[round(c,3) for c in x.head_local]) for x in rig.data.bones])
print('GROUPS',[g.name for g in b.vertex_groups if 'helper' in g.name or 'body' in g.name.lower()])
print('SIZE',b.dimensions[:],len(b.data.vertices),[x.name+':'+x.type for x in b.modifiers])
bpy.ops.wm.save_as_mainfile(filepath=OUT+'/hero.blend')
