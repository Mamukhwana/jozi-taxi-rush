"""Rebuild the editable Ses'fikile studio from the exported game model.

  node tools/ses-export.cjs
  blender -b --factory-startup --python-exit-code 1 --python tools/ses-blender.py

Optional environment settings SES_SRC, SES_BLEND, SES_JPEG, SES_WIDTH,
SES_SAMPLES, SES_RENDER=0. Blender 4.3+. Lighting environment from the
Blender studio library, Studio by Greg Zaal / Poly Haven, CC0.
"""
import bpy
import math
import os
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

src = os.getenv("SES_SRC", "/tmp/Sesfikile.glb")
dest = os.getenv("SES_BLEND", "/tmp/Sesfikile.blend")
preview = os.getenv("SES_JPEG", "/tmp/Sesfikile-Studio.jpg")
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = int(os.getenv("SES_SAMPLES", "32"))
scene.cycles.use_adaptive_sampling = True
scene.cycles.adaptive_threshold = .028
scene.cycles.max_bounces = 5
scene.cycles.diffuse_bounces = 2
scene.cycles.glossy_bounces = 3
scene.cycles.transparent_max_bounces = 14
scene.cycles.sample_clamp_indirect = 3.5
scene.cycles.use_denoising = bool(getattr(__import__('_cycles'), 'with_openimagedenoise', False))
scene.render.resolution_x = int(os.getenv('SES_WIDTH','1600'))
scene.render.resolution_y = round(scene.render.resolution_x*2/3)
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format='JPEG'
scene.render.image_settings.quality=97
scene.render.filepath=preview
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.view_settings.exposure=-.16

def collection(name,parent=scene.collection):
    c=bpy.data.collections.new(name)
    parent.children.link(c)
    return c

def relocate(obj,within):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    within.objects.link(obj)

def target(obj,pt):
    obj.rotation_euler=(Vector(pt)-obj.location).to_track_quat('-Z','Y').to_euler()

def glass(mat,role):
    # A thin tinted sheet transmits rays straight through the glazing.
    # Avoid volumetric refraction on the game's single-surface panes.
    cabin=role=='windshield'
    lens=role=='Lamp covers'
    nt=mat.node_tree
    nt.nodes.clear()
    def node(kind,x,y):
        n=nt.nodes.new('ShaderNode'+kind)
        n.location=(x,y)
        return n
    trans=node('BsdfTransparent',-250,150)
    trans.inputs[0].default_value=(.91,.944,.96,1) if lens else ((.71,.778,.797,1) if cabin else (.495,.556,.562,1))
    gloss=node('BsdfGlossy',-250,-50)
    gloss.inputs['Color'].default_value=(.83,.91,.99,1)
    gloss.inputs['Roughness'].default_value=.115 if lens else .072
    fresnel=node('Fresnel',-250,350)
    fresnel.inputs['IOR'].default_value=1.5 if lens else 1.59
    mix=node('MixShader',30,250)
    out=node('OutputMaterial',260,250)
    nt.links.new(fresnel.outputs[0],mix.inputs[0])
    nt.links.new(trans.outputs[0],mix.inputs[1])
    nt.links.new(gloss.outputs[0],mix.inputs[2])
    nt.links.new(mix.outputs[0],out.inputs[0])

taxi=collection("01   TOYOTA   /   Ses’fikile")
body=collection('01   Shell, paint and livery',taxi)
fittings=collection('02   Trim, badging and optics',taxi)
windows=collection('03   Glazing and decals',taxi)
interior=collection('04   Cabin',taxi)
wheels=collection('05   Wheel assemblies',taxi)
stage=collection('02   STUDIO')
lights=collection('03   LIGHTING')
cameras=collection('04   CAMERAS')
bpy.ops.import_scene.gltf(filepath=src,import_pack_images=True)
meshes=[obj for obj in list(scene.objects) if obj.type=='MESH']
root=next(obj for obj in scene.objects if obj.type=='EMPTY' and obj.parent is None)
relocate(root,taxi)
root.empty_display_size=.42
hubs={}
for obj in meshes:
    role=obj.get('part','')
    target_collection=fittings
    if role in ('paint','rear','side'):
        target_collection=body
    elif role in ('windshield','privacy','Taxi stickers'):
        target_collection=windows
    elif role in ('interior','Driver','Ses’fikile dashboard','Right-hand steering wheel'):
        target_collection=interior
    elif role in ('rim','rubber','shoulder'):
        target_collection=wheels
        wheel=obj['role']
        if wheel not in hubs:
            center=bpy.data.objects.new(wheel,None)
            wheels.objects.link(center)
            center.parent=root
            center.location=obj.location.copy()
            center.empty_display_type='PLAIN_AXES'
            center.empty_display_size=.12
            hubs[wheel]=center
        obj.parent=hubs[wheel]
        obj.location=(0,0,0)
    relocate(obj,target_collection)
    if role in ('windshield','privacy','Lamp covers'):
        glass(obj.active_material,role)
    if role=='Driver':
        obj.hide_render=True
        obj.hide_set(True)
    if role=='shoulder':
        nt=obj.active_material.node_tree
        if not nt.nodes.get('Bump'):
            tex=next(n for n in nt.nodes if n.type=='TEX_IMAGE')
            paint=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED')
            bump=nt.nodes.new('ShaderNodeBump')
            bump.location=(-320,-120)
            bump.inputs['Distance'].default_value=.0024
            bump.inputs['Strength'].default_value=.32
            nt.links.new(tex.outputs[0],bump.inputs['Height'])
            nt.links.new(bump.outputs[0],paint.inputs['Normal'])
    obj.data.name=obj.name
    obj.data.update()
bpy.context.view_layer.update()

# A continuous cove bends up behind the vehicle with no visible horizon.
def flat(name,color,rough):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    shader=m.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=(*color,1)
    shader.inputs['Roughness'].default_value=rough
    return m

floor=min((o.matrix_world@v.co).z for o in meshes for v in o.data.vertices)
axis=Vector((.692,-.722,0)).normalized()
across=Vector((axis.y,-axis.x,0))
profile=[(-24,floor+.001),(4.5,floor+.001)]
for i in range(1,33):
    a=i*math.pi/64
    profile.append((4.5+3*math.sin(a),floor+3*(1-math.cos(a))))
profile.append((7.5,22))
vertices=[axis*s+across*w+Vector((0,0,z)) for s,z in profile for w in (-22,22)]
faces=[(2*i,2*i+1,2*i+3,2*i+2) for i in range(len(profile)-1)]
cove=bpy.data.meshes.new('Seamless backdrop')
cove.from_pydata(vertices,[],faces)
for poly in cove.polygons:
    poly.use_smooth=True
cove.materials.append(flat('Cyclorama • warm grey',(.131,.142,.158),.336))
stage.objects.link(bpy.data.objects.new('Seamless backdrop',cove))

# Pack the reflection source into the .blend. The studio still works on
# installations where the optional bundled studio environment is absent.
world=bpy.data.worlds.new('Studio environment')
scene.world=world
world.use_nodes=True
bg=world.node_tree.nodes.get('Background')
bg.inputs['Color'].default_value=(.32,.343,.37,1)
bg.inputs['Strength'].default_value=.37
hdri=os.path.join(bpy.utils.system_resource('DATAFILES'),'studiolights/world/studio.exr')
if os.path.isfile(hdri):
    tex=world.node_tree.nodes.new('ShaderNodeTexEnvironment')
    tex.location=(-540,170)
    tex.image=bpy.data.images.load(hdri)
    tex.image.name='Studio • Greg Zaal, Poly Haven (CC0)'
    tex.image.pack()
    world.cycles.sampling_method='NONE'
    path=world.node_tree.nodes.new('ShaderNodeLightPath')
    path.location=(-540,500)
    mix=world.node_tree.nodes.new('ShaderNodeMixRGB')
    mix.location=(-300,300)
    mix.inputs[1].default_value=(.30,.31,.34,1)
    world.node_tree.links.new(path.outputs['Is Glossy Ray'],mix.inputs[0])
    world.node_tree.links.new(tex.outputs[0],mix.inputs[2])
    world.node_tree.links.new(mix.outputs[0],bg.inputs['Color'])

def area(name,loc,aim,watts,size,height,colour):
    light=bpy.data.lights.new(name,'AREA')
    light.shape='RECTANGLE'
    light.size=size
    light.size_y=height
    light.energy=watts
    light.color=colour
    o=bpy.data.objects.new(name,light)
    lights.objects.link(o)
    o.location=loc
    target(o,aim)
    return o
area('A   Overhead silk',(-2.7,2.8,6.5),(0,.6,.83),505,5.2,3.2,(1,.935,.878))
area('B   Offside rim',(3,-3.25,4.1),(.1,-.55,1),590,5,.72,(.93,.966,1))
area('C   Near side reflection',(-4.4,-2.1,3.99),(0,-.85,1.3),199,5.6,.74,(.89,.931,1))
area('D   Front softbox',(1.9,5.9,2.95),(.1,2.2,1.1),295,3.5,2.5,(1,.971,.945))
area('E   Cove bounce',(2.3,-3.8,4.3),(4.95,-5.22,2),480,4.6,1.78,(.943,.964,1))

area('F   Seat light',(0,.06,1.867),(0,.10,1.06),6,.83,2.99,(1,.904,.764))
area('G   Cab fill',(0,1.96,1.785),(0,1.32,1.14),2.5,1.0,.41,(1,.893,.829))
area('H   Wheel fill',(-3.2,1.9,.51),(-.93,1.3,.37),38,1.8,.74,(1,.928,.859))
def camera(name,location,look,lens):
    data=bpy.data.cameras.new(name)
    o=bpy.data.objects.new(name,data)
    cameras.objects.link(o)
    o.location=location
    data.lens=lens
    data.clip_start=.08
    target(o,look)
    return o
hero=camera('Front • Passenger side',(-5.77,7.71,1.40),(0,.365,1.056),64)
camera('Side • Passenger side',(-12.72,.04,1.25),(0,.04,1.125),69)
camera('Rear • Driver side',(7.6,-8.7,1.95),(0,-.305,1.099),64)
camera('Cabin • Dashboard',(0,.05,1.697),(0,2.15,1.315),24)
camera('Cabin • Passenger seats',(0,1.17,1.774),(0,-2.21,1.346),22)
scene.camera=hero
bpy.context.view_layer.update()
def bounds():
    xy=[world_to_camera_view(scene,hero,o.matrix_world@v.co) for o in meshes for v in o.data.vertices]
    return min(i.x for i in xy),max(i.x for i in xy),min(i.y for i in xy),max(i.y for i in xy)
left,right,bottom,top=bounds()
hero.data.lens*=min(.899/(right-left),.811/(top-bottom))
left,right,bottom,top=bounds()
hero.data.shift_x=(left+right)/2-.5
hero.data.shift_y=((bottom+top)/2-.505)*scene.render.resolution_y/scene.render.resolution_x
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        space=area.spaces.active
        space.region_3d.view_perspective='CAMERA'
        space.region_3d.view_camera_zoom=0
        space.overlay.show_overlays=False
        space.shading.type='MATERIAL'
        space.shading.use_scene_world=True
        space.shading.use_scene_lights=True
        space.shading.color_type='TEXTURE'
        space.shading.light='STUDIO'
if not scene.cycles.use_denoising:
    # Debian's CPU build omits OpenImageDenoise. A gentle edge-aware
    # pass works on that build and can be disabled in the compositor.
    bpy.context.view_layer.cycles.denoising_store_passes=True
    scene.use_nodes=True
    nodes=scene.node_tree.nodes
    a=nodes.get('Render Layers')
    b=nodes.get('Composite')
    denoise=nodes.new('CompositorNodeBilateralblur')
    denoise.location=(40,300)
    denoise.sigma_color=.098
    denoise.sigma_space=2.2
    denoise.iterations=1
    scene.node_tree.links.new(a.outputs['Image'],denoise.inputs[0])
    scene.node_tree.links.new(a.outputs.get('Denoising Albedo') or a.outputs['Image'],denoise.inputs[1])
    scene.node_tree.links.new(denoise.outputs[0],b.inputs[0])
bpy.ops.object.select_all(action='DESELECT')
bpy.context.view_layer.objects.active=root
bpy.context.preferences.filepaths.save_version=0
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=dest)
print('Saved',dest,len(meshes),'meshes',len(hubs),'wheels',flush=True)
if os.getenv('SES_RENDER')!='0':
    bpy.ops.render.render(write_still=True)
