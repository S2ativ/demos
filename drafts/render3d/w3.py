from wheel import *
import os
from bpy_extras.object_utils import world_to_camera_view as w2c
a=json.loads(sys.argv[-1]); s=reset(); P=build()
FINAL={'bolts':(0,-9.7,0),'wheel':(0,-6.7,0),'rotor':(0,-2.75,0),'caliper':(.35,-2.35,1.95),'pads':(.2,-1.55,1.0),'hub':(0,-1.1,0),'knuckle':(0,.2,0),'strut':(0,.2,0),'spring':(0,.2,0)}
WHEN={'bolts':(.0,.62),'wheel':(.14,.78),'caliper':(.34,.88),'pads':(.40,.92),'rotor':(.42,.95),'hub':(.52,1.),'knuckle':(.6,1.),'strut':(.6,1.),'spring':(.6,1.)}
def ease(x): x=min(1,max(0,x)); return x*x*x*(x*(6*x-15)+10)
def mix(a,b,k): return a+(b-a)*k
cam=camera((0,-40,0),(0,0,0),85)
def pose(t):
    for k,o in FINAL.items():
        b,e=WHEN[k]; q=ease((t-b)/(e-b)); P[k].location=Vector(o)*q
    P['wheel'].rotation_euler=(0,math.radians(-34)*ease((t-.14)/.64)+math.radians(12),0)
    P['bolts'].rotation_euler=(0,math.radians(12),0); P['rotor'].rotation_euler=(0,math.radians(12),0); P['hub'].rotation_euler=(0,math.radians(12),0)
    q=ease(t*1.2); az=math.radians(mix(28,58,q)); el=math.radians(mix(7,12,q)); D=mix(31.5,40.5,q); tg=Vector((0,mix(-.1,-3.0,q),mix(1.62,1.42,q)))
    cam.location=tg+Vector((math.sin(az)*math.cos(el),-math.cos(az)*math.cos(el),math.sin(el)))*D; cam.rotation_euler=(tg-cam.location).to_track_quat('-Z','Y').to_euler()
setup(a.get('w',1240),a.get('h',1120),a.get('s',24),alpha=True,view=a.get('view','Khronos PBR Neutral'),exposure=a.get('exp',0))
def card(loc,target,sx,sy,power,color=(1,1,1)): return area('c',loc,target,sx,power,color,size_y=sy)
w=world((.6,.65,.7),.62); nt=w.node_tree; tc=nt.nodes.new('ShaderNodeTexCoord'); g=nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Generated'],g.inputs[0]); r=nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(g.outputs[2],r.inputs[0]); r.color_ramp.elements[0].position=.40; r.color_ramp.elements[0].color=(.07,.08,.095,1); r.color_ramp.elements[1].position=.60; r.color_ramp.elements[1].color=(.74,.80,.88,1); nt.links.new(r.outputs[0],nt.nodes['Background'].inputs[0])
k=a.get('light',1)
card((-7,-12,13),(0,-2,1),8,6,2300*k,(1,.97,.93)); card((12,-4,9),(0,-3,1),2,9,1300*k); card((-15,-6,4),(0,-3,1),1.5,10,800*k); card((4,-20,9),(0,-4,0),9,1.4,1000*k); card((6,9,8),(0,0,2),6,4,1700*k,(.9,.95,1))
pl=mesh('floor',[(-60,-60,-3.33),(60,-60,-3.33),(60,60,-3.33),(-60,60,-3.33)],[(0,1,2,3)]); pl.is_shadow_catcher=True
if a.get('ids'):
    # маски деталей: по три детали в одном кадре, каждая в своем канале
    pose(1); pl.hide_render=True; s=bpy.context.scene; s.cycles.use_denoising=False; s.cycles.samples=16; s.view_settings.view_transform='Raw' if 'Raw' in [i.name for i in type(s.view_settings).bl_rna.properties['view_transform'].enum_items] else 'Standard'; s.render.film_transparent=False; s.render.image_settings.color_mode='RGB'; bpy.context.scene.world.node_tree.nodes['Background'].inputs[1].default_value=0
    for o in list(bpy.data.objects):
        if o.type=='LIGHT': o.hide_render=True
    def em(c):
        m=bpy.data.materials.new('e'); m.use_nodes=True; n=m.node_tree; e=n.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value=(*c,1); n.links.new(e.outputs[0],n.nodes['Material Output'].inputs[0]); return m
    M={'0':em((0,0,0)),'r':em((1,0,0)),'g':em((0,1,0)),'b':em((0,0,1))}
    for i,sets in enumerate(([('pads','r'),('caliper','r'),('rotor','g'),('strut','b')],[('spring','r'),('hub','g'),('wheel','b')])):
        d=dict(sets)
        for n,e in P.items():
            for c in e.children: c.data.materials.clear(); c.data.materials.append(M[d.get(n,'0')])
        shoot(a['ids']+'-%d.png'%i)
    sys.exit()
os.makedirs(a['dir'],exist_ok=True); info={}
AN={'pads':('caliper',(1.15,-.68,.95)),'rotor':('rotor',(-.2,-.14,1.35)),'strut':('strut',(0,.55,1.95)),'spring':('spring',(.86,.6,4.9)),'hub':('hub',(.1,.0,.62)),'wheel':('wheel',(-1.6,-1.1,2.45))}
for i in a['frames']:
    t=i/a['n']; pose(t); bpy.context.view_layer.update()
    info[i]={k:[round(v,4) for v in (lambda c:(c.x,1-c.y))(w2c(bpy.context.scene,cam,P[p].matrix_world@Vector(v)))] for k,(p,v) in AN.items()}
    f='%s/%03d.png'%(a['dir'],i)
    if not os.path.exists(f): shoot(f)
json.dump(info,open('%s/anchors-%d.json'%(a['dir'],a['frames'][0]),'w'))
