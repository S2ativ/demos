from cake import *
import os
a=json.loads(sys.argv[-1]); s=reset(); bg=hexc(a.get('bg','#ffc4cf'))
def rad(n): return 1.62+1.55*((n-6)/24)**.72
def scene_(job):
    for o in list(bpy.data.objects): bpy.data.objects.remove(o,do_unlink=True)
    for me in list(bpy.data.meshes): bpy.data.meshes.remove(me)
    for m in list(bpy.data.materials): bpy.data.materials.remove(m)
    import cake as C; C._r.clear(); C.CAP.clear()
    st=job.get('style',{}); M=mats(st); n=job['n']; R=job.get('R') or rad(n); cut=math.radians(job.get('cut',-30))
    root,piece=cake(M,R,n,job.get('out',1.35),cut,st)
    berries(M,R,n,root,piece,cut,kinds=job.get('kinds','rb'),base=job.get('base',20))
    if 'extra' in job: getattr(__import__('decor'),job['extra'])(M,R,n,root,piece,cut)
    board(M,R)
    az=0; el=math.radians(job.get('el',24)); D=36; tg=Vector(job.get('t',(.42,0,.62))); loc=tg+Vector((0,-math.cos(el),math.sin(el)))*D
    camera(loc,tg,job.get('lens',118))
    area('key',(-7,-6,9),(0,0,.5),4,900,(1,.95,.88)); area('rim',(5,9,8),(0,0,.8),9,520,(1,.97,.95)).visible_glossy=False; area('fill',(8,-8,4),(0,0,.5),6,230,(1,.94,.96)).visible_glossy=False; area('top',(0,-1,11),(0,0,0),3.5,260)
    pl=mesh('floor',[(-60,-60,-.07),(60,-60,-.07),(60,60,-.07),(-60,60,-.07)],[(0,1,2,3)]); pl.is_shadow_catcher=True
setup(a.get('w',1240),a.get('h',980),a.get('s',26),alpha=True,view='Khronos PBR Neutral',bounces=8); bpy.context.scene.cycles.diffuse_bounces=4; bpy.context.scene.render.use_persistent_data=False
world(tuple(.55*x+.45 for x in bg),.55)
# глазурь отражает темнее, чем освещена: иначе верх серый
w=bpy.context.scene.world; nt=w.node_tree; lp=nt.nodes.new('ShaderNodeLightPath'); b1=nt.nodes['Background']; b2=nt.nodes.new('ShaderNodeBackground'); b2.inputs[0].default_value=(*[.5*x for x in bg],1); b2.inputs[1].default_value=a.get('gl',.18); mx=nt.nodes.new('ShaderNodeMixShader'); out=nt.nodes['World Output'] if 'World Output' in nt.nodes else [n for n in nt.nodes if n.type=='OUTPUT_WORLD'][0]
nt.links.new(lp.outputs['Is Glossy Ray'],mx.inputs[0]); nt.links.new(b1.outputs[0],mx.inputs[1]); nt.links.new(b2.outputs[0],mx.inputs[2]); nt.links.new(mx.outputs[0],out.inputs[0])
for job in a['jobs']:
    if os.path.exists(job['file']): continue
    os.makedirs(os.path.dirname(job['file']),exist_ok=True); scene_(job); shoot(job['file'])
