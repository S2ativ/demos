import sys; ARG=sys.argv[-1]
sys.argv=[sys.argv[0],'{"w":1200,"h":900,"s":28,"dir":"/tmp/x","frames":[],"n":36}']
exec(open('w3.py').read().rsplit('json.dump',1)[0])
o_=json.loads(ARG); sc=bpy.context.scene; sc.render.resolution_x=o_.get('w',1200); sc.render.resolution_y=o_.get('h',900); sc.cycles.samples=o_.get('s',28)
pose(0)
for e in P.values():
    e.location=(0,0,0); e.rotation_euler=(0,0,0)
    for c in e.children: c.hide_render=True
def show(objs,v=True):
    for o in objs: o.hide_render=not v
def cam_at(tg,az,el,D,lens=90):
    tg=Vector(tg); az=math.radians(az); el=math.radians(el); cam.location=tg+Vector((math.sin(az)*math.cos(el),-math.cos(az)*math.cos(el),math.sin(el)))*D; cam.rotation_euler=(tg-cam.location).to_track_quat('-Z','Y').to_euler(); cam.data.lens=lens
def rusty(name,base,rough,metal,amount,scale=3,col='#634737'):
    m=mat(name,hexc(base),rough,metal); b=bsdf(m); nz=node(m,'ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=scale; nz.inputs['Detail'].default_value=9; nz.inputs['Roughness'].default_value=.68; tc=node(m,'ShaderNodeTexCoord'); wire(m,tc.outputs['Object'],nz.inputs['Vector'])
    r=node(m,'ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.62-amount*.3; r.color_ramp.elements[1].position=.70-amount*.26; wire(m,nz.outputs[0],r.inputs[0])
    mx=node(m,'ShaderNodeMix',data_type='RGBA'); mx.inputs[6].default_value=(*hexc(base)[:3],1); n2=node(m,'ShaderNodeTexNoise'); n2.inputs['Scale'].default_value=scale*7; n2.inputs['Detail'].default_value=8; wire(m,tc.outputs['Object'],n2.inputs['Vector']); r2=node(m,'ShaderNodeValToRGB'); r2.color_ramp.elements[0].position=.36; r2.color_ramp.elements[1].position=.66; r2.color_ramp.elements[0].color=(*hexc('#2a1a14')[:3],1); r2.color_ramp.elements[1].color=(*hexc(col)[:3],1); wire(m,n2.outputs[0],r2.inputs[0]); wire(m,r2.outputs[0],mx.inputs[7]); wire(m,r.outputs[0],mx.inputs[0]); wire(m,mx.outputs[2],b.inputs['Base Color'])
    q=node(m,'ShaderNodeMapRange'); q.inputs['To Min'].default_value=metal; q.inputs['To Max'].default_value=0; wire(m,r.outputs[0],q.inputs['Value']); wire(m,q.outputs[0],b.inputs['Metallic'])
    q=node(m,'ShaderNodeMapRange'); q.inputs['To Min'].default_value=rough; q.inputs['To Max'].default_value=.92; wire(m,r.outputs[0],q.inputs['Value']); wire(m,q.outputs[0],b.inputs['Roughness'])
    bp=node(m,'ShaderNodeBump'); bp.inputs['Strength'].default_value=.35; bp.inputs['Distance'].default_value=.02; wire(m,nz.outputs[0],bp.inputs['Height']); wire(m,bp.outputs[0],b.inputs['Normal']); return m
FL=pl.location.z
# ---------- колодки: новая толщина и почти голая пластина
def padset(worn):
    lin=mat('lin%d'%worn,hexc('#75695f' if not worn else '#6d6259'),.92 if not worn else .72); bump(lin,34,.9,.02,8)
    tc=node(lin,'ShaderNodeTexCoord'); vz=node(lin,'ShaderNodeTexVoronoi'); vz.inputs['Scale'].default_value=22; wire(lin,tc.outputs['Object'],vz.inputs['Vector']); rr=node(lin,'ShaderNodeValToRGB'); rr.color_ramp.elements[0].position=.10; rr.color_ramp.elements[0].color=(*hexc('#b9875f'),1); rr.color_ramp.elements[1].position=.17; rr.color_ramp.elements[1].color=(*hexc('#75695f' if not worn else '#6d6259'),1); wire(lin,vz.outputs['Distance'],rr.inputs[0]); wire(lin,rr.outputs[0],bsdf(lin).inputs['Base Color'])
    pt=rusty('plt%d'%worn,'#24272b',.45,.4,.22 if worn else .0,4) if worn else mat('plt0',hexc('#24272b'),.42,.4)
    orr=mat('pp%d'%worn,hexc('#ff4a12'),.35)
    T=.108 if worn else .36; out=[]
    A=pi/2; W=.56
    def sec(r0,r1,a,n=26): return [(r1*math.cos(A-a+2*a*i/n),r1*math.sin(A-a+2*a*i/n)-1.0) for i in range(n+1)]+[(r0*math.cos(A+a-2*a*i/n),r0*math.sin(A+a-2*a*i/n)-1.0) for i in range(n+1)]
    for k,(x,y,rz,flip) in enumerate(((0,0,0,0),)):   # одна колодка рабочей стороной к нам: толщина накладки видна по всей верхней дуге
        e=bpy.data.objects.new('padset',None); link(e)
        bk=prism('bk',sec(1.02,2.72,W),0,.13,pt if worn else orr if 0 else pt,parent=e); 
        for sx in(-1,1):
            t=prism('ear',[(sx*1.18,.62),(sx*1.62,.70),(sx*1.62,1.12),(sx*1.22,1.12)][::sx],0,.13,pt,parent=e); bevel(t,.025,3); out.append(t)
        l=prism('ln',sec(1.12,2.62,W*.93),-T,0,lin,parent=e)
        if not worn:
            g=prism('g',[(-.045,-.2),(.045,-.2),(.045,2),(-.045,2)],-T-.1,-T+.24); boolean(l,g)
        bevel(l,.05 if not worn else .012,3); auto_smooth(l,40); bevel(bk,.022,3); auto_smooth(bk,40)
        out+= [bk,l]; e.rotation_euler=(0,0,math.radians(rz)); e.location=(x,y,-3.33-.02-0)
    return out
sets={}
def rotors(worn):
    if not worn: return list(P['rotor'].children)
    # запиленный диск: глубокие борозды, буртик по краю, ржавчина на ступичной части
    R0=[]; y0=-.14; pr=[(.98,y0),(1.02,y0)]; rng=np.random.RandomState(4); r=1.05; amp=0
    while r<1.62: d=.008+.011*abs(math.sin(r*23))+rng.rand()*.013; pr+=[(r,y0+d),(r+.008,y0+d*.75)]; r+=.018
    pr+=[(1.635,y0+.012),(1.645,y0-.012),(1.72,y0-.012),(1.73,y0+.01),(1.73,-.045),(.98,-.045)]
    m=rusty('rw','#9aa0a5',.34,1,.18,2.2,'#5e4334'); a=lathe('wr',pr,300,m,parent=P['rotor'],smooth=20); R0.append(a)
    for ring,(rr,off) in enumerate(((1.16,0),(1.36,.09),(1.56,.18))):
        cs=[]
        for i in range(20):
            an=2*pi*i/20+off; c=cyl('h',.036,-.4,.4,rr*math.cos(an),rr*math.sin(an),20); bake_loc(c); cs.append(c)
        boolean(a,join(cs,'hs'))
    auto_smooth(a,20)
    ru=rusty('rr','#5b4a40',.8,.3,1.0,6); b=lathe('wr2',[(.98,.045),(1.72,.045),(1.73,.06),(1.73,.13),(.98,.14)],200,ru,parent=P['rotor']); R0.append(b)
    for c in P['rotor'].children:
        if c.name.startswith(('v','hat')):
            q=c.copy(); q.data=c.data.copy(); link(q); q.parent=P['rotor']; q.data.materials.clear(); q.data.materials.append(ru); R0.append(q)
    return R0
def springs(broken):
    base=[c for c in P['strut'].children]
    if not broken: return base+list(P['spring'].children)
    ac=rusty('ar','#ff4a12',.4,0,.42,2.6); ends=rusty('br','#8a5a3a',.8,.2,1,9,'#5a3a28'); turns=5.6; out=[]; ends_=[]
    for a0,a1,dz in((0,.310,0),(.329,1,-.29)):
        n=int(turns*64*(a1-a0)); cu=bpy.data.curves.new('sb','CURVE'); cu.dimensions='3D'; cu.bevel_depth=.105; cu.bevel_resolution=8; cu.use_fill_caps=True; s=cu.splines.new('POLY'); s.points.add(n)
        for i in range(n+1):
            t=a0+(a1-a0)*i/n; ph=2*pi*turns*t; rr=.86+(.13*max(0,1-(t-a0)*9)**2 if a0 else -.05*max(0,1-(a1-t)*9)**2)
            z=2.6+2.9*t+(dz*(1-(t-a0)/(1-a0)) if a0 else 0); p=(rr*math.cos(ph),.95+rr*math.sin(ph),z); s.points[i].co=(*p,1); ends_.append(p) if (i==0 and a0) or (i==n and not a0) else None
        s.use_smooth=True; o=link(bpy.data.objects.new('sb',cu)); cu.materials.append(ac); o.parent=P['spring']; out.append(o)
    for q,p in enumerate(ends_):
        v=[];f=[];rng=np.random.RandomState(q+2)
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4,radius=.103,location=p); o=bpy.context.object
        for vv in o.data.vertices: vv.co*=1+(rng.rand()-.5)*.07
        o.scale=(.45,1,1); o.rotation_euler=(0,math.radians(-8),math.radians(14)); o.data.materials.append(ends); o.parent=P['spring']; auto_smooth(o,60); out.append(o)
    return base+out
for name in o_['jobs']:
    kind,w=name.rsplit('-',1); worn=w=='old'; key=name
    if kind=='pads': objs=padset(worn); cam_at((0,-.10,-1.75),o_.get('az',0),o_.get('el',87.5),17,o_.get('lens',185)); pl.location.z=0
    if kind=='disc': objs=rotors(worn); P['rotor'].rotation_euler=(0,math.radians(12),math.radians(0)); P['rotor'].location=(0,0,0); cam_at((0,0,0),-30,10,15.5,112); pl.location.z=1.55
    if kind=='spring': objs=springs(worn); cam_at((.34,.95,3.72),14,6,15,112); pl.location.z=0
    show(objs); bpy.context.view_layer.update(); f=o_['dir']+'/'+name+'.png'; os.makedirs(o_['dir'],exist_ok=True)
    if not os.path.exists(f) or o_.get('force'): shoot(f)
    show(objs,False)
