from cake import *
import cake as C
def ring(M,R,n,cut,cnt,fn,r0=None,half=.2):
    """предметы по кругу, на линию разреза ничего не попадает"""
    w=2*pi/n; r0=r0 or R-.42
    for i in range(cnt):
        a=2*pi*(i+.5)/cnt; da=(a-cut+pi)%(2*pi)-pi; inp=abs(da)<w/2; e=half/r0
        if abs(abs(da)-w/2)<e: a=cut+math.copysign(max(0,w/2-e) if inp else w/2+e,da or 1)
        fn(i,a,r0,inp)
def Z(st=True): return H+(.055 if st else 0)
def kiss_mesh(m,r=.21,h=.36,ribs=8):
    k='k'+m.name
    if k in C._r: return C._r[k]
    V=[];F=[];N=ribs*8;K=26
    for i in range(K+1):
        t=i/K; rr=r*(1-t)**.62*(1-.12*math.cos(t*20)*(1-t)); z=h*t**.9+.0
        for j in range(N): a=2*pi*j/N+t*2.4; q=rr*(1+.16*math.cos(ribs*(2*pi*j/N))*(1-t*.6)); V.append((q*math.cos(a),q*math.sin(a),z))
    for i in range(K):
        for j in range(N): F.append((i*N+j,i*N+(j+1)%N,(i+1)*N+(j+1)%N,(i+1)*N+j))
    F.append(tuple(range(N))[::-1]); me=bpy.data.meshes.new('kiss'); me.from_pydata(V,[],F); me.shade_smooth(); me.materials.append(m); C._r[k]=me; return me
def ball(name,m,r,sx=1,sz=1,bmpf=None):
    if name in C._r: return C._r[name]
    b=bmesh.new(); bmesh.ops.create_uvsphere(b,u_segments=40,v_segments=28,radius=r)
    for v in b.verts:
        v.co.z*=sz; v.co.x*=sx
        if bmpf: bmpf(v)
    me=bpy.data.meshes.new(name); b.to_mesh(me); b.free(); me.shade_smooth(); me.materials.append(m); C._r[name]=me; return me
def cherry(M,x,y,z,par,s=1,seed=0):
    m=M.setdefault('cherry',mat('cherry',hexc('#7d0a1c'),.08)); bsdf(m).inputs['Coat Weight'].default_value=1; bsdf(m).inputs['Subsurface Weight'].default_value=.2; bsdf(m).inputs['Subsurface Scale'].default_value=.1
    def dent(v):
        d=math.hypot(v.co.x,v.co.y)
        if v.co.z>0 and d<.1: v.co.z-=.06*(1-d/.1)**.8
    put(ball('ch',m,.2,1,.94,dent),(x,y,z+.18*s),(.1,.1,0),s,par)
    st=M.setdefault('stem',mat('stem',hexc('#5c6b22'),.5)); rg=random.Random(seed); a=rg.uniform(0,6.3); cu=bpy.data.curves.new('st','CURVE'); cu.dimensions='3D'; cu.bevel_depth=.014; cu.materials.append(st); sp=cu.splines.new('POLY'); k=10; sp.points.add(k)
    for i in range(k+1): t=i/k; sp.points[i].co=(.22*t*t*math.cos(a),.22*t*t*math.sin(a),.52*t,1)
    o=link(bpy.data.objects.new('st',cu)); o.location=(x,y,z+.32*s); o.parent=par
def choco(M,R,n,root,piece,cut):
    cr=mat('kc',hexc('#6a3a24'),.4); bsdf(cr).inputs['Subsurface Weight'].default_value=.1
    def f(i,a,r,inp):
        p=piece if inp else root; x,y=r*math.cos(a),r*math.sin(a); put(kiss_mesh(cr,.25,.34),(x,y,Z()),(0,0,i),1,p); cherry(M,x,y,Z()+.16,p,.95,i)
    ring(M,R,n,cut,n,f,R-.46,.05)
def caramel(M,R,n,root,piece,cut):
    cr=mat('kc',hexc('#fff0da'),.42); bsdf(cr).inputs['Subsurface Weight'].default_value=.3; bsdf(cr).inputs['Subsurface Scale'].default_value=.1
    nut=mat('nut',hexc('#a8652c'),.45); bump(nut,9,.3,.02,5)
    def sh(v): v.co.z*=1.05 if v.co.z>0 else .92
    def f(i,a,r,inp):
        p=piece if inp else root; x,y=r*math.cos(a),r*math.sin(a); put(kiss_mesh(cr,.27,.36),(x,y,Z()),(0,0,i),1,p); put(ball('nut',nut,.16,1,1.02,sh),(x,y,Z()+.36),(.4*math.sin(i),.4*math.cos(i*2),i),1,p)
    ring(M,R,n,cut,n,f,R-.46,.05)
def lemon(M,R,n,root,piece,cut):
    pe=mat('peel',hexc('#ffe02e'),.35); bump(pe,30,.3,.01,3); wh=mat('pith',hexc('#fff6d2'),.5); fl=mat('pulp',hexc('#ffe873'),.12); b=bsdf(fl); b.inputs['Subsurface Weight'].default_value=.6; b.inputs['Subsurface Scale'].default_value=.15; b.inputs['Coat Weight'].default_value=.6; bump(fl,22,.5,.02,2)
    def slice_(par,loc,rot):
        e=link(bpy.data.objects.new('ls',None)); e.location=loc; e.rotation_euler=rot; e.parent=par; T=.055
        lathe('p',[(.36,-T),(.40,-T*.6),(.40,T*.6),(.36,T)],64,pe,axis='Z',parent=e); lathe('w',[(0,-T*.9),(.365,-T*.9),(.365,T*.9),(0,T*.9)],64,wh,axis='Z',closed=False,parent=e)
        for k in range(9):
            a=2*pi*k/9; q=.30; pts=[]; h=pi/9*.80
            for z in(-T*1.12,T*1.12):
                pts.append([(.045*math.cos(a),.045*math.sin(a),z)]+[((.325)*math.cos(a+h*(-1+2*j/8)),(.325)*math.sin(a+h*(-1+2*j/8)),z) for j in range(9)])
            K=10; V=pts[0]+pts[1]; F=[tuple(range(K))[::-1],tuple(range(K,2*K))]+[(j,(j+1)%K,(j+1)%K+K,j+K) for j in range(K)]; o=mesh('s',V,F,fl,smooth=False,parent=e); bevel(o,.018,3,20); auto_smooth(o,50)
    cr=mat('kc',hexc('#fffbea'),.42); bsdf(cr).inputs['Subsurface Weight'].default_value=.3; bsdf(cr).inputs['Subsurface Scale'].default_value=.1
    def f(i,a,r,inp):
        p=piece if inp else root; x,y=r*math.cos(a),r*math.sin(a); put(kiss_mesh(cr,.25,.3),(x,y,Z()),(0,0,i),1,p)
        if i%2==0 or inp: slice_(p,(x,y,Z()+.44),(math.radians(68),0,a+pi/2+.35))
        else: put(blue_mesh(M),(x,y,Z()+.34),(.2,.3,i),1,p); put(leaf_mesh(M),(x,y,Z()+.2),(.5,0,a),.9,p)
    ring(M,R,n,cut,n,f,R-.5,.05)
def crumbs(M,R,n,root,piece,cut,m=None,cnt=900,side=True):
    m=m or M['sponge']; rg=random.Random(2); w=2*pi/n
    ms=[]
    for k in range(4):
        b=bmesh.new(); bmesh.ops.create_icosphere(b,subdivisions=2,radius=.05)
        for v in b.verts: v.co*=1+.55*noise.noise(v.co*28+Vector((k*9,0,0)))
        me=bpy.data.meshes.new('cr%d'%k); b.to_mesh(me); b.free(); me.shade_smooth(); me.materials.append(m); ms.append(me)
    top=Z(False)+(.055 if M.get('_glaze') else 0)
    for i in range(cnt):
        a=rg.uniform(0,2*pi); da=(a-cut+pi)%(2*pi)-pi; inp=abs(da)<w/2; p=piece if inp else root
        if i<cnt*.42: r=R-.08-abs(rg.gauss(0,.20)); z=top+.02
        else:
            if not side: continue
            r=R+.012; z=min(H-.1,.03+abs(rg.gauss(0,.33)))
        if abs(abs(da)-w/2)*r<.05: continue
        put(ms[i%4],(r*math.cos(a),r*math.sin(a),z),(rg.uniform(0,6),rg.uniform(0,6),0),rg.uniform(.5,1.5),p)
def honey(M,R,n,root,piece,cut):
    crumbs(M,R,n,root,piece,cut,cnt=1500)
    g=mat('comb',hexc('#f0a01c'),.12); b=bsdf(g); b.inputs['Transmission Weight'].default_value=.35; b.inputs['Subsurface Weight'].default_value=.4; b.inputs['Subsurface Scale'].default_value=.2; b.inputs['Coat Weight'].default_value=.8
    def comb(par,x,y,rz):
        e=link(bpy.data.objects.new('cm',None)); e.location=(x,y,H+.02); e.rotation_euler=(math.radians(58),0,rz); e.parent=par
        for q in range(-1,3):
            for t in range(-1,3):
                cx=.19*(q+t*.5); cy=.165*t+.22
                if math.hypot(cx-.05,cy-.32)>.36: continue
                pr=[];
                for rr in(.107,.078): pr.append([(cx+rr*math.cos(pi/3*k+pi/6),cy+rr*math.sin(pi/3*k+pi/6)) for k in range(6)])
                V=[(u,v,z) for ringp in pr for z in(-.09,.09) for u,v in ringp]; F=[]
                for k in range(6):
                    j=(k+1)%6; F+= [(k,j,j+6,k+6),(12+j,12+k,18+k,18+j),(6+k,6+j,18+j,18+k),(j,k,12+k,12+j)]
                o=mesh('c',V,F,g,smooth=False,parent=e); clean(o); bevel(o,.012,2,30); auto_smooth(o,40)
                lathe('hn',[(0,-.05),(.085,-.05),(.085,.055),(0,.062)],6,g,axis='Z',closed=False,parent=e).location=(cx,cy,0)
    comb(root,-.45,.35,.25)
    def f(i,a,r,inp):
        if not inp and i%3==1: return
        put(blue_mesh(M),(r*math.cos(a),r*math.sin(a),H+.13),(.3,.3,i),1.05,piece if inp else root)
    ring(M,R,n,cut,14,f,R-.4,.16)
def velvet(M,R,n,root,piece,cut):
    M['_glaze']=1; crumbs(M,R,n,root,piece,cut,cnt=1100)
    def f(i,a,r,inp): put(rasp_mesh(M),(r*math.cos(a),r*math.sin(a),Z()+.12),(.2*math.sin(i),.2*math.cos(i),i),1.12,piece if inp else root)
    ring(M,R,n,cut,n,f,R-.42,.05)
def bento(M,R,n,root,piece,cut):
    cr=mat('kc',hexc('#ff8fa3'),.42); bsdf(cr).inputs['Subsurface Weight'].default_value=.3; bsdf(cr).inputs['Subsurface Scale'].default_value=.1
    for i in range(16):
        a=2*pi*i/16; put(kiss_mesh(cr,.17,.2),((R-.17)*math.cos(a),(R-.17)*math.sin(a),H),(0,0,i),1,root); put(kiss_mesh(cr,.15,.2),((R+.05)*math.cos(a+.2),(R+.05)*math.sin(a+.2),0),(0,0,i),1,root)
    put(rasp_mesh(M),(0,0,H+.13),(0,0,0),1.2,root); put(leaf_mesh(M),(.12,.05,H+.05),(.3,0,-1),.9,root); put(leaf_mesh(M),(-.12,.05,H+.05),(.3,0,1.2),.9,root)

def bento2(M,R,n,root,piece,cut):
    """торт под надпись: верх пустой, по краю кремовая кайма"""
    cr=mat('kc',hexc('#ff9db0'),.42); bsdf(cr).inputs['Subsurface Weight'].default_value=.3; bsdf(cr).inputs['Subsurface Scale'].default_value=.1
    k=24
    n_=128; V=[(0,0,H+.004)]+[((R-.1)*math.cos(2*pi*q/n_),(R-.1)*math.sin(2*pi*q/n_),H+.004) for q in range(n_)]; mesh('lid',V,[(0,q+1,(q+1)%n_+1) for q in range(n_)],M['coat'],parent=root)
    for i in range(k):
        a=2*pi*i/k; put(kiss_mesh(cr,.19,.2),((R-.18)*math.cos(a),(R-.18)*math.sin(a),H),(0,0,i),1,root); put(kiss_mesh(cr,.17,.2),((R+.06)*math.cos(a+.13),(R+.06)*math.sin(a+.13),0),(0,0,i),1,root)
