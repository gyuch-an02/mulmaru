import bpy, math
def setup():
    def light(rot,e,c):
        l=bpy.data.lights.new('s','SUN'); l.energy=e; l.color=c; l.angle=.1; o=bpy.data.objects.new('s',l); o.rotation_euler=[math.radians(a) for a in rot]; bpy.context.scene.collection.objects.link(o)
    light((55,0,-50),3.0,(1,.9,.78)); light((60,0,120),.8,(.7,.8,1))
    s=bpy.context.scene; w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.16,.18,.2,1)
    c=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',c); s.collection.objects.link(co); s.camera=co
    s.render.engine='BLENDER_EEVEE_NEXT'; s.render.resolution_x=700; s.render.resolution_y=900; s.eevee.taa_render_samples=16; s.view_settings.view_transform='AgX'
    return s,co,c
