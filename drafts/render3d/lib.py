import bpy, math, random, sys, json, time
import numpy as np
from mathutils import Vector, Matrix, Euler
pi=math.pi
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    return bpy.context.scene
def link(o,col=None):
    (col or bpy.context.scene.collection).objects.link(o); return o
def mesh(name,v,f,mat=None,smooth=True,parent=None):
    m=bpy.data.meshes.new(name); m.from_pydata([tuple(x) for x in v],[],[tuple(x) for x in f]); m.update()
    o=link(bpy.data.objects.new(name,m))
    if smooth: m.shade_smooth()
    if mat: m.materials.append(mat)
    if parent: o.parent=parent
    return o
def auto_smooth(o,deg=35):
    bpy.context.view_layer.objects.active=o; o.select_set(True)
    try: bpy.ops.object.shade_auto_smooth(angle=math.radians(deg))
    except Exception: pass
    o.select_set(False)
def lathe(name,prof,n=128,mat=None,axis='Y',closed=True,parent=None,arc=2*pi,smooth=35):
    """prof: [(r, h)], вращение вокруг оси axis, h вдоль оси"""
    v=[];f=[];k=len(prof); full=abs(arc-2*pi)<1e-6; cols=n if full else n+1
    for i in range(cols):
        a=arc*i/n; c,s=math.cos(a),math.sin(a)
        for r,h in prof: v.append((r*c,h,r*s) if axis=='Y' else (r*c,r*s,h))
    for i in range(n):
        j=(i+1)%cols
        for q in range(k if closed else k-1):
            w=(q+1)%k; a=(i*k+q,j*k+q,j*k+w,i*k+w)
            f.append(a if axis=='Z' else a[::-1])
    o=mesh(name,v,f,mat,parent=parent); clean(o)
    if smooth: auto_smooth(o,smooth)
    return o
def clean(o):
    import bmesh
    b=bmesh.new(); b.from_mesh(o.data); bmesh.ops.remove_doubles(b,verts=b.verts,dist=1e-5); bmesh.ops.dissolve_degenerate(b,edges=b.edges,dist=1e-6); bmesh.ops.recalc_face_normals(b,faces=b.faces); b.to_mesh(o.data); b.free()
def bevel(o,w=.02,seg=3,ang=30):
    m=o.modifiers.new('b','BEVEL'); m.width=w; m.segments=seg; m.limit_method='ANGLE'; m.angle_limit=math.radians(ang); m.harden_normals=False
    return m
def apply_all(o):
    dg=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data=me
def boolean(o,cut,op='DIFFERENCE'):
    m=o.modifiers.new('x','BOOLEAN'); m.object=cut; m.operation=op; m.solver='EXACT'; bpy.context.view_layer.update(); apply_all(o); bpy.data.objects.remove(cut)
def prism(name,pts,y0,y1,mat=None,parent=None):
    """многоугольник в плоскости XZ, выдавленный по Y"""
    n=len(pts); v=[(x,y0,z) for x,z in pts]+[(x,y1,z) for x,z in pts]
    f=[tuple(range(n)),tuple(range(2*n-1,n-1,-1))]+[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)]
    o=mesh(name,v,f,mat,smooth=False,parent=parent); clean(o); return o
def join(objs,name):
    c=bpy.context; 
    for o in c.selected_objects: o.select_set(False)
    for o in objs: o.select_set(True)
    c.view_layer.objects.active=objs[0]; bpy.ops.object.join(); objs[0].name=name; objs[0].select_set(False); return objs[0]
def cyl(name,r,y0,y1,x=0,z=0,n=48,mat=None,axis='Y',b=0,parent=None):
    if b: prof=[(0,y0),(r-b,y0),(r-.3*b,y0+.3*b),(r,y0+b),(r,y1-b),(r-.3*b,y1-.3*b),(r-b,y1),(0,y1)]
    else: prof=[(0,y0),(r,y0),(r,y1),(0,y1)]
    o=lathe(name,prof,n,mat,axis,closed=False,parent=parent); 
    if axis=='Y': o.location=(x,0,z)
    else: o.location=(x,z,0)
    return o
def bake_loc(o):
    o.data.transform(o.matrix_basis); o.matrix_basis=Matrix()
# ---- материалы
def mat(name,color,rough=.5,metal=0,**k):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(*color,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    for a,v in k.items(): b.inputs[a.replace('_',' ')].default_value=v
    return m
def node(m,t,**k):
    n=m.node_tree.nodes.new(t)
    for a,v in k.items():
        if a in n.inputs: n.inputs[a].default_value=v
        else: setattr(n,a,v)
    return n
def wire(m,a,b): m.node_tree.links.new(a,b)
def bsdf(m): return m.node_tree.nodes['Principled BSDF']
def hexc(h):
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]; return tuple(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c)
def bump(m,scale=60,strength=.15,dist=.01,detail=4,kind='noise',coord='Object',rough=None):
    tc=node(m,'ShaderNodeTexCoord'); n=node(m,'ShaderNodeTexNoise'); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=detail
    wire(m,tc.outputs[coord],n.inputs['Vector']); bp=node(m,'ShaderNodeBump'); bp.inputs['Strength'].default_value=strength; bp.inputs['Distance'].default_value=dist
    out=n.outputs['Fac'] if 'Fac' in n.outputs else n.outputs[0]; wire(m,out,bp.inputs['Height']); wire(m,bp.outputs['Normal'],bsdf(m).inputs['Normal'])
    if rough:
        r=node(m,'ShaderNodeMapRange'); r.inputs['To Min'].default_value=rough[0]; r.inputs['To Max'].default_value=rough[1]; r.inputs['From Min'].default_value=.3; r.inputs['From Max'].default_value=.7; wire(m,out,r.inputs['Value']); wire(m,r.outputs[0],bsdf(m).inputs['Roughness'])
    return n
# ---- свет и камера
def area(name,loc,target,size,energy,color=(1,1,1),size_y=None,group=None,spread=None):
    l=bpy.data.lights.new(name,'AREA'); l.energy=energy; l.size=size; l.color=color
    if size_y: l.shape='RECTANGLE'; l.size_y=size_y
    if spread: l.spread=spread
    o=link(bpy.data.objects.new(name,l)); o.location=loc; o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    if group: o.lightgroup=group
    return o
def camera(loc,target,lens=70,shift=(0,0),roll=0):
    c=bpy.data.cameras.new('cam'); c.lens=lens; c.shift_x,c.shift_y=shift; c.clip_end=500
    o=link(bpy.data.objects.new('cam',c)); o.location=loc; q=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y')
    o.rotation_euler=(q.to_matrix()@Matrix.Rotation(roll,3,'Z')).to_euler(); bpy.context.scene.camera=o; return o
def world(color,strength=1):
    w=bpy.data.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True; b=w.node_tree.nodes['Background']; b.inputs[0].default_value=(*color,1); b.inputs[1].default_value=strength; return w
def setup(w,h,samples=48,alpha=True,view='AgX',look=None,exposure=0,bounces=6):
    s=bpy.context.scene; s.render.engine='CYCLES'; c=s.cycles; c.device='CPU'; c.samples=samples; c.use_adaptive_sampling=True; c.adaptive_threshold=.03
    c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.max_bounces=bounces; c.diffuse_bounces=3; c.glossy_bounces=4; c.transmission_bounces=4; c.caustics_reflective=False; c.caustics_refractive=False; c.sample_clamp_indirect=4
    s.render.resolution_x=w; s.render.resolution_y=h; s.render.film_transparent=alpha; s.render.use_persistent_data=True
    s.render.image_settings.file_format='PNG'; s.render.image_settings.color_mode='RGBA' if alpha else 'RGB'
    s.view_settings.view_transform=view; s.view_settings.exposure=exposure
    if look:
        try: s.view_settings.look=look
        except Exception as e: print('look',e)
def shoot(path):
    bpy.context.scene.render.filepath=path; t=time.time(); bpy.ops.render.render(write_still=True); print('%s %.1f s'%(path,time.time()-t),flush=True)
