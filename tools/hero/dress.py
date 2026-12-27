import sys; sys.path.insert(0,sys.argv[sys.argv.index('--')+1])
import bpy, sys, os, math, importlib
from mathutils import Vector
S='bl_ext.user_default.mpfb.services.'
H=importlib.import_module(S+'humanservice').HumanService
OUT=sys.argv[sys.argv.index('--')+1]; D=os.path.join(OUT_D:=importlib.import_module(S+'locationservice').LocationService.get_user_data(),'')
b=[o for o in bpy.data.objects if o.type=='MESH'][0]
def asset(p,t):
    d=D+p; f=[x for x in os.listdir(d) if x.endswith('.mhclo')][0]; o=H.add_mhclo_asset(os.path.join(d,f),b,asset_type=t,subdiv_levels=0,material_type='MAKESKIN'); o.name=p.split('/')[1]; print('ASSET',o.name,len(o.data.polygons)); return o
sk=D+'skins/middleage_caucasian_male/'; H.set_character_skin(sk+[x for x in os.listdir(sk) if x.endswith('.mhmat')][0],b,skin_type='GAMEENGINE')
asset('eyes/high-poly','Eyes'); asset('eyebrows/eyebrow009','Eyebrows'); asset('eyebrows/eyebrow001','Eyebrows'); asset('eyelashes/eyelashes01','Eyelashes'); [asset('hair/'+k,'Hair') for k in ('short02','short01','short03','short04','bob01','bob02','long01','ponytail01','braid01','afro01')]; [asset('clothes/'+k,'Clothes') for k in ('rehmanpolanski_beard_viking','rehmanpolanski_moustache_viking','culturalibre_faun_beard')]; asset('clothes/male_casualsuit01','Clothes'); asset('clothes/culturalibre_hero_boots_2','Clothes'); asset('clothes/male_casualsuit05','Clothes')
for m in [m for m in b.modifiers if 'suit05' in m.name]: b.modifiers.remove(m)
print('MODS',[m.name for m in b.modifiers])
for o in bpy.data.objects:
    if o.type=='MESH':
        for p in o.data.polygons: p.use_smooth=True
bpy.ops.wm.save_as_mainfile(filepath=OUT+'/dressed.blend')
