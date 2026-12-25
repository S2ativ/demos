from lib import *
import bmesh
from mathutils import noise
H=1.95; LAYERS=[('sponge',0,.38),('cream',.38,.52),('sponge',.52,.88),('fill',.88,1.0),('cream',1.0,1.09),('sponge',1.09,1.44),('cream',1.44,1.57),('sponge',1.57,1.87)]
COAT=.075
def mats(style):
    M={}
    c=hexc(style.get('coat','#fbf3ea')); m=mat('coat',c,.42); bsdf(m).inputs['Subsurface Weight'].default_value=.25; bsdf(m).inputs['Subsurface Radius'].default_value=(.12,.06,.04); bsdf(m).inputs['Subsurface Scale'].default_value=.5; bump(m,3.2,.10,.05,3); M['coat']=m
    m=mat('glaze',hexc(style.get('glaze','#5a1220') or '#ffffff'),.09); b=bsdf(m); b.inputs['Coat Weight'].default_value=1; b.inputs['Coat Roughness'].default_value=.03; b.inputs['Subsurface Weight'].default_value=style.get('gsss',.1); b.inputs['Subsurface Radius'].default_value=(.2,.05,.04); b.inputs['Subsurface Scale'].default_value=.3; M['glaze']=m
    def crumb(n,col,col2,sc=20):
        m=mat(n,hexc(col),.92); tc=node(m,'ShaderNodeTexCoord'); v=node(m,'ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value=sc; nz=node(m,'ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=sc*1.4; nz.inputs['Detail'].default_value=8; wire(m,tc.outputs['Object'],v.inputs['Vector']); wire(m,tc.outputs['Object'],nz.inputs['Vector'])
        r=node(m,'ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.30; r.color_ramp.elements[0].color=(*hexc(col2),1); r.color_ramp.elements[1].position=.62; r.color_ramp.elements[1].color=(*hexc(col),1); wire(m,nz.outputs[0],r.inputs[0]); wire(m,r.outputs[0],bsdf(m).inputs['Base Color'])
        b1=node(m,'ShaderNodeBump'); b1.inputs['Strength'].default_value=.55; b1.inputs['Distance'].default_value=.035; wire(m,nz.outputs[0],b1.inputs['Height']); b2=node(m,'ShaderNodeBump'); b2.inputs['Strength'].default_value=.5; b2.inputs['Distance'].default_value=.04; wire(m,v.outputs['Distance'],b2.inputs['Height']); wire(m,b1.outputs[0],b2.inputs['Normal']); wire(m,b2.outputs[0],bsdf(m).inputs['Normal'])
        bsdf(m).inputs['Subsurface Weight'].default_value=.2; bsdf(m).inputs['Subsurface Scale'].default_value=.12; return m
    M['sponge']=crumb('sponge',style.get('sponge','#f0cb84'),style.get('sponge2','#dba552'))
    m=mat('cream',hexc(style.get('cream','#fff4e2')),.5); bsdf(m).inputs['Subsurface Weight'].default_value=.4; bsdf(m).inputs['Subsurface Scale'].default_value=.2; bump(m,9,.35,.03,5); M['cream']=m
    m=mat('fill',hexc(style.get('fill','#a3122b')),.18); bsdf(m).inputs['Subsurface Weight'].default_value=.5; bsdf(m).inputs['Subsurface Radius'].default_value=(.4,.05,.05); bsdf(m).inputs['Subsurface Scale'].default_value=.2; bsdf(m).inputs['Coat Weight'].default_value=.6; bump(m,14,.8,.05,3); M['fill']=m
    m=mat('rasp',hexc('#c4142f'),.32); b=bsdf(m); b.inputs['Subsurface Weight'].default_value=.55; b.inputs['Subsurface Radius'].default_value=(.35,.06,.05); b.inputs['Subsurface Scale'].default_value=.12; b.inputs['Coat Weight'].default_value=.35; b.inputs['Coat Roughness'].default_value=.2; M['rasp']=m
    m=mat('blue',hexc('#27325e'),.5); bump(m,7,.12,.02,4,rough=(.38,.7)); M['blue']=m
    m=mat('leaf',hexc('#3f7d2c'),.45); b=bsdf(m); b.inputs['Subsurface Weight'].default_value=.2; b.inputs['Subsurface Scale'].default_value=.05; M['leaf']=m
    M['plate']=mat('plate',hexc(style.get('plate','#ffffff')),.18); bsdf(M['plate']).inputs['Coat Weight'].default_value=.6
    M['choc']=mat('choc',hexc('#3a1a10'),.3); bsdf(M['choc']).inputs['Coat Weight'].default_value=.4
    return M
def wedge(name,r0,r1,z0,z1,a0,a1,m,seg=2.0,fr=None,round_top=0,caps=True,parent=None,wob=0):
    """кусок кольца от угла a0 до a1. round_top - скругление верхней кромки"""
    n=max(2,int(math.degrees(a1-a0)/seg)); prof=[(r0,z0),(r1,z0)]
    if round_top:
        k=6
        for i in range(k+1): t=pi/2*i/k; prof.append((r1-round_top+round_top*math.cos(t),z1-round_top+round_top*math.sin(t)))
    else: prof.append((r1,z1))
    prof.append((r0,z1)); K=len(prof); V=[];F=[]
    for i in range(n+1):
        a=a0+(a1-a0)*i/n
        for r,z in prof:
            rr=r
            if wob and r>.5: rr+=wob*noise.noise(Vector((math.cos(a)*2.2,math.sin(a)*2.2,z*2.5)))
            V.append((rr*math.cos(a),rr*math.sin(a),z))
    for i in range(n):
        for q in range(K): w=(q+1)%K; F.append((i*K+q,(i+1)*K+q,(i+1)*K+w,i*K+w))
    if caps and a1-a0<2*pi-1e-4: F.append(tuple(range(K))[::-1]); F.append(tuple(n*K+q for q in range(K)))
    o=mesh(name,V,F,m,parent=parent); clean(o); auto_smooth(o,40); return o
_D=None
def drip_len(a):
    """потеки: скругленные языки разной длины, место по углу постоянное при любом размере"""
    global _D
    if _D is None:
        rg=random.Random(11); _D=[]; k=19
        for i in range(k): _D.append((2*pi*(i+rg.uniform(-.28,.28))/k,rg.choice((.16,.24,.36,.5,.68))*rg.uniform(.85,1.12),math.radians(rg.uniform(4.6,6.6))))
    L=.10
    for p,l,w in _D:
        x=((a-p+pi)%(2*pi)-pi)/w; sh=.10*math.exp(-(x/1.7)**2); t=l*max(0,1-abs(x)**2.4)**.72 if abs(x)<1 else 0
        L=max(L,.10+sh+t)
    return L
def glaze(name,R,z,a0,a1,m,parent=None):
    """глазурь: гладкий верх и потеки по боку"""
    T=.055; n=max(3,int(math.degrees(a1-a0)/.32)); V=[];F=[]
    for i in range(n+1):
        a=a0+(a1-a0)*i/n; L=drip_len(a); prof=[(0,z+T)]
        for q in range(1,7): prof.append(((R-.12)*q/6,z+T))
        for q in range(1,6): t=pi/2*q/5; prof.append((R-.12+(.12+T)*math.sin(t),z-.12+(.12+T)*math.cos(t)))
        for q in range(1,11):
            f=q/10; d=z-.12-L*f; bulge=.028*math.exp(-((f-.86)/.16)**2)*(L>.2); th=T*(1-.25*f)+bulge if q<10 else .004; prof.append((R+th,d))
        prof.append((R-.01,z-.12-L)); prof.append((R-.03,z-.2)); prof.append((R-.12,z-.02)); prof.append((0,z-.02)); K=len(prof)
        for r,h in prof: V.append((r*math.cos(a),r*math.sin(a),h))
    for i in range(n):
        for q in range(K): w=(q+1)%K; F.append((i*K+q,(i+1)*K+q,(i+1)*K+w,i*K+w))
    if a1-a0<2*pi-1e-4:
        # срез глазури: отдельная матовая грань чуть впереди крема, иначе на срезе рябь и рыжая кайма
        from mathutils.geometry import tessellate_polygon
        cm=CAP.get(m.name) or CAP.setdefault(m.name,capmat(m)); e=.006
        for i,(nx,ny) in ((0,(math.sin(a0),-math.cos(a0))),(n,(-math.sin(a1),math.cos(a1)))):
            P=[Vector(V[i*K+q])+Vector((nx*e,ny*e,0)) for q in range(K)]; mesh(name+'cap',[tuple(p) for p in P],[tuple(t) for t in tessellate_polygon([P])],cm,parent=parent)
    o=mesh(name,V,F,m,parent=parent); clean(o); o.data.shade_smooth(); auto_smooth(o,50); return o
CAP={}
def capmat(m):
    c=bsdf(m).inputs['Base Color'].default_value; return mat('glcap',(c[0],c[1],c[2]),.38)
_r={}
def rasp_mesh(M):
    if 'r' in _r: return _r['r']
    V=[];F=[]; b=bmesh.new(); random.seed(4); rows=8
    for k in range(rows):
        t=k/(rows-1); rad=.20*math.sin(pi*(.16+.76*t))**.7; z=.30-.36*t; cnt=max(1,int(2*pi*rad/.092)) if k else 4
        for i in range(cnt):
            a=2*pi*(i+.5*(k%2))/cnt+random.uniform(-.06,.06); s=.056*random.uniform(.92,1.08)
            bmesh.ops.create_icosphere(b,subdivisions=2,radius=s,matrix=Matrix.Translation((rad*math.cos(a),rad*math.sin(a),z)))
    bmesh.ops.create_icosphere(b,subdivisions=2,radius=.13,matrix=Matrix.Translation((0,0,.12)))
    m=bpy.data.meshes.new('rasp'); b.to_mesh(m); b.free(); m.shade_smooth(); m.materials.append(M['rasp']); _r['r']=m; return m
def blue_mesh(M):
    if 'b' in _r: return _r['b']
    b=bmesh.new(); bmesh.ops.create_uvsphere(b,u_segments=32,v_segments=24,radius=.15)
    for v in b.verts:
        v.co.z*=.88
        if v.co.z>.085: # чашечка
            d=math.hypot(v.co.x,v.co.y); a=math.atan2(v.co.y,v.co.x)
            if d<.055: v.co.z-=.035
            elif d<.09: v.co.z+=.016*max(0,math.cos(5*a))
    m=bpy.data.meshes.new('blue'); b.to_mesh(m); b.free(); m.shade_smooth(); m.materials.append(M['blue']); _r['b']=m; return m
def leaf_mesh(M):
    if 'l' in _r: return _r['l']
    V=[];F=[]; n=12;k=6
    for i in range(n+1):
        t=i/n; w=.13*math.sin(pi*t**.8)*(1+.12*math.sin(t*38)); 
        for j in range(-k,k+1): u=j/k; V.append((u*w,.42*t,.08*math.sin(pi*t)+.05*abs(u)*w*4-.05*t*t))
    q=2*k+1
    for i in range(n):
        for j in range(2*k): F.append((i*q+j,i*q+j+1,(i+1)*q+j+1,(i+1)*q+j))
    m=bpy.data.meshes.new('leaf'); m.from_pydata(V,[],F); m.shade_smooth(); m.materials.append(M['leaf']); _r['l']=m; return m
def put(me,loc,rot=(0,0,0),s=1,parent=None):
    o=link(bpy.data.objects.new('i',me)); o.location=loc; o.rotation_euler=rot; o.scale=(s,s,s); o.parent=parent; return o
def cake(M,R,n,slice_out=1.0,cut_at=0.0,style={}):
    """R - радиус, n - на сколько кусков (можно дробное), slice_out - на сколько выдвинут кусок"""
    w=2*pi/n; root=bpy.data.objects.new('cake',None); link(root); piece=bpy.data.objects.new('piece',None); link(piece); piece.parent=root
    c=cut_at; a0,a1=c-w/2,c+w/2
    LY=LAYERS
    if style.get('thin'):
        k=style['thin']; st=1.87/k; LY=[q for i in range(k) for q in (('sponge',i*st,i*st+st*.66),('cream',i*st+st*.66,(i+1)*st))]
    def body(p,b0,b1):
        for nme,z0,z1 in LY: wedge(nme,0,R-COAT,z0,z1,b0,b1,M[nme],parent=p)
        wedge('coat',R-COAT,R,0,H,b0,b1,M['coat'],seg=1.2,round_top=.07,parent=p,wob=.012)
        wedge('coattop',0,R-COAT+.001,H-.08,H,b0,b1,M['coat'],parent=p)
        if style.get('glaze','x'): glaze('gl',R,H,b0,b1,M['glaze'],parent=p)
    body(root,a1,a0+2*pi); body(piece,a0,a1)
    d=Vector((math.cos(c),math.sin(c),0)); piece.location=d*(.95*slice_out)
    # надрезы на остальных кусках
    for k in range(1,int(n+.999)):
        a=a1+w*k
        if a>a0+2*pi-w*.35: break
        o=mesh('score',[(.15*math.cos(a)-.008*math.sin(a),.15*math.sin(a)+.008*math.cos(a),H+.0555),(.15*math.cos(a)+.008*math.sin(a),.15*math.sin(a)-.008*math.cos(a),H+.0555),((R-.02)*math.cos(a)+.008*math.sin(a),(R-.02)*math.sin(a)-.008*math.cos(a),H+.0555),((R-.02)*math.cos(a)-.008*math.sin(a),(R-.02)*math.sin(a)+.008*math.cos(a),H+.0555)],[(0,1,2,3)],M['cream'],parent=root)
    return root,piece
def berries(M,R,n,root,piece,cut_at,seed=3,kinds='rb',ring=None,base=20,top=None):
    """ягоды венком. Угол каждой постоянный: торт растет, промежутки расходятся, в них вырастают новые"""
    rg=random.Random(seed); w=2*pi/n; r0=ring or R-.42; z=H+.055; cnt=base*2; sm=lambda x:(lambda t:t*t*(3-2*t))(min(1,max(0,x)))
    for i in range(cnt):
        a=2*pi*(i+.5)/cnt+rg.uniform(-.03,.03); k=rg.random(); r=r0+rg.uniform(-.10,.10); sc=rg.uniform(.95,1.12); rx,ry,rz=rg.uniform(-.5,.5),rg.uniform(-.5,.5),rg.uniform(0,6); small=rg.random(); sr=rg.choice((-.24,.24)); lf=rg.random(); lr=rg.uniform(0,6.28); thr=rg.uniform(1.55,2.05)
        g=1 if i%2==0 else sm((r0-thr)/.35)
        if g<.05: continue
        def place(aa,rr,half):
            da=(aa-cut_at+pi)%(2*pi)-pi; inp=abs(da)<w/2; e=half/rr
            if abs(abs(da)-w/2)<e: aa=cut_at+math.copysign(max(0,w/2-e) if inp else w/2+e,da if da else 1)
            return aa,inp
        aa,inp=place(a,r,.19); par=piece if inp else root; x,y=r*math.cos(aa),r*math.sin(aa)
        if inp and w/2<.15/r: 
            if i%3: continue
        if ('r' in kinds and k<.62) or kinds=='r': put(rasp_mesh(M),(x,y,z+.10*g),(rx,ry,rz),sc*g,par)
        elif 'b' in kinds: put(blue_mesh(M),(x,y,z+.12*g),(rx,ry,rz),sc*g*1.05,par)
        if 'b' in kinds and small<.6 and g>.5:
            rr=r+sr; ab,ip=place(a+.07,rr,.15)
            if ip==inp: put(blue_mesh(M),(rr*math.cos(ab),rr*math.sin(ab),z+.11),(ry,rx,rz),.72+.25*small,par)
        if lf<.34: put(leaf_mesh(M),(x,y,z+.06),(.35+.4*lf,0,lr),.85*g,par)
def board(M,R):
    lathe('bd',[(0,-.07),(R+.28,-.07),(R+.31,-.055),(R+.31,-.015),(R+.28,0),(0,0)],200,M['plate'],axis='Z',closed=False)
def stand(M,R):
    lathe('st',[(0,-.02),(R,-.02),(R+.05,-.04),(R+.05,-.10),(R,-.13),(.6,-.2),(.45,-.35),(.42,-.95),(.7,-1.12),(1.25,-1.18),(1.25,-1.25),(0,-1.25)],160,M['plate'],axis='Z',closed=False)
