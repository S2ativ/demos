from lib import *
def build():
    P={}
    def part(n,parent=None):
        e=bpy.data.objects.new(n,None); link(e); P[n]=e
        if parent: e.parent=P[parent]
        return e
    # материалы
    rubber=mat('rubber',(.012,.012,.013),.62); bump(rubber,38,.12,.02,6,rough=(.5,.78)); bsdf(rubber).inputs['Specular IOR Level'].default_value=.35
    alloy=mat('alloy',hexc('#c9ccd0'),.24,1); alloy_in=mat('alloy_in',hexc('#53575d'),.38,1)
    iron=mat('iron',hexc('#5c5f63'),.55,1); bump(iron,30,.35,.02,5,rough=(.45,.7))
    steel=mat('steel',hexc('#d4d6d8'),.18,1); zinc=mat('zinc',hexc('#b9b6a8'),.3,1); black=mat('black',(.012,.012,.014),.38); bump(black,60,.05,.01)
    accent=mat('accent',hexc('#ff4a12'),.32); bsdf(accent).inputs['Coat Weight'].default_value=.8; bsdf(accent).inputs['Coat Roughness'].default_value=.06
    pad=mat('pad',hexc('#3b3733'),.9); bump(pad,25,.6,.03,6)
    plate=mat('plate',hexc('#24272b'),.45,.4)
    # диск: след от колодок кольцевыми рисками
    rotor=mat('rotor',hexc('#cfd1d3'),.26,1); bsdf(rotor).inputs['Anisotropic'].default_value=.75
    tg=node(rotor,'ShaderNodeTangent',direction_type='RADIAL',axis='Y'); wire(rotor,tg.outputs[0],bsdf(rotor).inputs['Tangent'])
    tc=node(rotor,'ShaderNodeTexCoord'); sx=node(rotor,'ShaderNodeSeparateXYZ'); wire(rotor,tc.outputs['Object'],sx.inputs[0]); cx=node(rotor,'ShaderNodeCombineXYZ'); wire(rotor,sx.outputs[0],cx.inputs[0]); wire(rotor,sx.outputs[2],cx.inputs[1])
    ln=node(rotor,'ShaderNodeVectorMath',operation='LENGTH'); wire(rotor,cx.outputs[0],ln.inputs[0]); nz=node(rotor,'ShaderNodeTexNoise'); nz.noise_dimensions='1D'; nz.inputs['Scale'].default_value=55; nz.inputs['Detail'].default_value=6; wire(rotor,ln.outputs['Value'],nz.inputs['W'])
    mr=node(rotor,'ShaderNodeMapRange'); mr.inputs['To Min'].default_value=.18; mr.inputs['To Max'].default_value=.42; wire(rotor,nz.outputs[0],mr.inputs['Value']); wire(rotor,mr.outputs[0],bsdf(rotor).inputs['Roughness'])
    bp=node(rotor,'ShaderNodeBump'); bp.inputs['Strength'].default_value=.12; bp.inputs['Distance'].default_value=.01; wire(rotor,nz.outputs[0],bp.inputs['Height']); wire(rotor,bp.outputs[0],bsdf(rotor).inputs['Normal'])

    # ---------- шина: профиль + рисунок протектора настоящей геометрией
    w=part('wheel'); R=3.3; H=1.08
    side=[(2.28,-.86),(2.36,-1.0),(2.52,-1.08),(2.75,-1.15),(2.95,-1.13),(3.08,-1.07),(3.17,-.99)]
    N=720; tread=np.linspace(-.93,.93,75); prof=[(r,h) for r,h in side]+[(None,h) for h in tread]+[(r,-h) for r,h in side[::-1]]+[(2.2,.7),(2.2,-.7)]
    V=[];F=[];K=len(prof)
    grooves=[-.5,-.17,.17,.5]
    for i in range(N):
        a=2*pi*i/N; c,s=math.cos(a),math.sin(a)
        for q,(r,h) in enumerate(prof):
            if r is None:
                r=R-.055*(abs(h)/.93)**2.6; d=0
                for g in grooves:
                    if abs(h-g)<.042: d=.13
                u=a*62/(2*pi)
                if abs(h)>.5: # плечо: крупные косые прорези
                    ph=(u+abs(h)*.55+(.25 if h>0 else 0))%1
                    if ph<.13: d=max(d,.1)
                elif abs(h)>.17:
                    ph=(u*1.0+h*1.4)%1
                    if ph<.09: d=max(d,.07)
                else:
                    ph=(u+h*2.4+.5)%1
                    if ph<.05 : d=max(d,.05)
                r-=d
            elif 2.6<r<3.1: # тонкие кольца на боковине
                r=r
            V.append((r*c,h,r*s))
    for i in range(N):
        j=(i+1)%N
        for q in range(K): z=(q+1)%K; F.append((i*K+q,i*K+z,j*K+z,j*K+q))
    t=mesh('tyre',V,F,rubber,parent=w); clean(t); auto_smooth(t,28)
    for rr,hh in((2.62,-1.118),(2.98,-1.118)): 
        k=lathe('ring',[(rr-.018,hh+.02),(rr-.01,hh-.012),(rr+.01,hh-.012),(rr+.018,hh+.02)],220,rubber,parent=w)
    # ---------- литой диск
    barrel=lathe('barrel',[(2.30,-.93),(2.38,-.99),(2.40,-.95),(2.33,-.86),(2.26,-.80),(2.24,-.55),(2.12,-.35),(2.10,.55),(2.24,.8),(2.32,.86),(2.38,.95),(2.3,.95),(2.2,.8),(2.02,.6),(2.02,-.4),(2.14,-.62),(2.17,-.84),(2.22,-.93)],200,alloy,parent=w)
    face=lathe('face',[(0,-.62),(.36,-.62),(.42,-.64),(.72,-.66),(1.2,-.74),(1.75,-.84),(2.2,-.91),(2.24,-.88),(2.24,-.72),(1.9,-.62),(1.4,-.50),(.9,-.38),(.78,-.30),(0,-.30)],200,alloy,closed=False,parent=w)
    def window(a0,half_in,half_out,r0,r1,n=10):
        pts=[]
        def arcp(r,h0,h1): 
            for i in range(n+1): a=a0+h0+(h1-h0)*i/n; pts.append((r*math.cos(a),r*math.sin(a)))
        arcp(r1,-half_out,half_out); arcp(r0,half_in,-half_in); return pts
    def rounded(pts,rad=.09):
        import cv2
        S=300; im=np.zeros((1500,1500),np.uint8); p=(np.array(pts)*S/1.0+750).astype(np.int32); cv2.fillPoly(im,[p],255); k=int(rad*S)|1; e=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(k*2+1,k*2+1)); im=cv2.morphologyEx(im,cv2.MORPH_OPEN,e); c=max(cv2.findContours(im,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)[0],key=cv2.contourArea)[:,0,:].astype(float)
        m=len(c); g=np.exp(-.5*(np.arange(-14,15)/6.)**2); g/=g.sum(); c=np.stack([np.convolve(np.r_[c[-14:,q],c[:,q],c[:14,q]],g,'valid') for q in(0,1)],1); idx=np.linspace(0,m,72,endpoint=False).astype(int); return [tuple((x-750)/S) for x in c[idx]]
    cuts=[]
    for i in range(5):
        a=pi/2+2*pi*i/5
        cuts.append(prism('w1',rounded(window(a,.10,.17,1.0,2.02)),-1.3,.2))
        cuts.append(prism('w2',rounded(window(a+pi/5,.21,.285,.95,2.06)),-1.3,.2))
    for c in cuts: boolean(face,c)
    for i in range(5):
        a=pi/2+pi/5+2*pi*i/5; h=cyl('lh',.135,-1.2,.2,.56*math.cos(a),.56*math.sin(a),40); bake_loc(h); boolean(face,h)
    clean(face); bevel(face,.022,3,38); auto_smooth(face,40)
    cap=lathe('cap',[(0,-.74),(.18,-.738),(.27,-.72),(.31,-.68),(.31,-.6),(0,-.6)],64,plate,closed=False,parent=w)
    # ---------- болты
    b=part('bolts')
    for i in range(5):
        a=pi/2+pi/5+2*pi*i/5; x,z=.56*math.cos(a),.56*math.sin(a)
        hexa=[(x+.105*math.cos(pi/3*k+a),z+.105*math.sin(pi/3*k+a)) for k in range(6)]
        o=prism('hex',hexa,-.80,-.60,zinc,parent=b); bevel(o,.018,3); auto_smooth(o,40)
        for pr in([(0,-.62),(.128,-.62),(.128,-.58),(.07,-.5),(0,-.5)],[(0,-.5),(.062,-.5),(.062,.05),(.05,.08),(0,.08)]):
            q=lathe('shank',pr,32,zinc,closed=False,parent=b); q.location=(x,0,z)
        for k in range(16):
            q=lathe('th',[(.058,-.46+k*.032),(.07,-.45+k*.032),(.058,-.44+k*.032)],24,zinc,closed=False,parent=b); q.location=(x,0,z)
    # ---------- тормозной диск
    d=part('rotor'); y=.02
    for y0,y1 in((-.14,-.045),(.045,.14)):
        r=lathe('ring',[(.98,y0),(1.0,y0-.0),(1.70,y0),(1.72,y0+.02),(1.72,y1-.02),(1.70,y1),(.98,y1)],256,rotor,parent=d)
        for ring,(rr,off) in enumerate(((1.16,0),(1.36,.09),(1.56,.18))):
            cs=[]
            for i in range(20 if ring%2==0 else 20):
                a=2*pi*i/20+off; c=cyl('h',.036,-.4,.4,rr*math.cos(a),rr*math.sin(a),20); bake_loc(c); cs.append(c)
            boolean(r,join(cs,'hs'))
        auto_smooth(r,30)
    for i in range(40):
        a=2*pi*i/40; o=prism('v',[(1.02,-.018),(1.66,-.018),(1.66,.018),(1.02,.018)],-.05,.05,iron,parent=d); o.rotation_euler=(0,-a,0)
    hat=lathe('hat',[(.30,-.42),(.74,-.42),(.80,-.38),(.82,-.30),(.83,-.05),(1.0,-.05),(1.0,.04),(.76,.04),(.75,-.30),(.72,-.35),(.30,-.35)],160,iron,parent=d)
    for i in range(5):
        a=pi/2+pi/5+2*pi*i/5; h=cyl('lh',.085,-.8,.2,.56*math.cos(a),.56*math.sin(a),32); bake_loc(h); boolean(hat,h)
    bevel(hat,.014,2,40); auto_smooth(hat,35)
    # ---------- суппорт и колодки
    def sector(r0,r1,a0,a1,n=18): return [(r1*math.cos(a0+(a1-a0)*i/n),r1*math.sin(a0+(a1-a0)*i/n)) for i in range(n+1)]+[(r0*math.cos(a1+(a0-a1)*i/n),r0*math.sin(a1+(a0-a1)*i/n)) for i in range(n+1)]
    c=part('caliper'); A=math.radians(38); h=.52
    body=prism('outer',sector(1.02,1.95,A-h*.92,A+h*.92),-.62,-.26,accent,parent=c); bevel(body,.07,5,25); auto_smooth(body,45)
    inner=prism('inner',sector(1.02,1.95,A-h*.92,A+h*.92),.26,.66,accent,parent=c); bevel(inner,.07,5,25); auto_smooth(inner,45)
    br=prism('bridge',sector(1.76,2.06,A-h*.92,A+h*.92),-.52,.56,accent,parent=c); win=prism('w',sector(1.6,2.3,A-.2,A+.2),-.2,.24); boolean(br,win); bevel(br,.05,4,25); auto_smooth(br,45)
    for s in(-.24,.24):
        q=cyl('pist',.25,-.70,-.58,1.46*math.cos(A+s),1.46*math.sin(A+s),64,accent,b=.04,parent=c)
        q=cyl('pin',.045,-.69,.72,1.86*math.cos(A+s*1.75),1.86*math.sin(A+s*1.75),24,steel,b=.012,parent=c)
    # скоба суппорта с болтами и тормозной шланг
    k_=prism('brk',sector(1.52,1.80,A-h*1.42,A+h*1.42),.44,.74,iron,parent=c); w_=prism('w',sector(1.40,1.66,A-h*.78,A+h*.78),.3,.9); boolean(k_,w_); bevel(k_,.035,3,30); auto_smooth(k_,40)
    for s_ in(-1.24,1.24):
        px,pz=1.66*math.cos(A+h*s_),1.66*math.sin(A+h*s_); q=cyl('kb',.095,.70,.86,px,pz,6,zinc,b=.012,parent=c); q=cyl('gp',.075,-.30,.46,1.90*math.cos(A+h*s_*.78),1.90*math.sin(A+h*s_*.78),28,black,parent=c)
    fx,fz=1.50*math.cos(A+.02),1.50*math.sin(A+.02); cyl('bj',.12,.64,.86,fx,fz,6,zinc,b=.012,parent=c)
    hp=[(fx,.80,fz),(fx-.10,1.02,fz+.22),(fx-.40,1.28,fz+.62),(fx-.62,1.36,fz+1.05),(fx-.66,1.28,fz+1.42)]; hc=bpy.data.curves.new('hose','CURVE'); hc.dimensions='3D'; hc.bevel_depth=.062; hc.bevel_resolution=6; hc.use_fill_caps=True; sp_=hc.splines.new('NURBS'); sp_.points.add(len(hp)-1); sp_.use_endpoint_u=True; sp_.order_u=4; sp_.resolution_u=16
    for t_,p_ in enumerate(hp): sp_.points[t_].co=(*p_,1)
    ho=link(bpy.data.objects.new('hose',hc)); hc.materials.append(rubber); ho.parent=c
    q=lathe('fit',[(0,-.12),(.085,-.12),(.085,.10),(.055,.14),(.055,.24),(0,.24)],24,zinc,axis='Z',closed=False,parent=c); q.location=hp[-1]
    pd=part('pads')
    for y0,y1,bp0,bp1 in((-.27,-.165,-.31,-.27),(.165,.27,.27,.31)):
        o=prism('lin',sector(1.08,1.68,A-h*.7,A+h*.7),y0,y1,pad,parent=pd); g=prism('g',[(1.0*math.cos(A)-.02*math.sin(A),1.0*math.sin(A)+.02*math.cos(A)),(1.0*math.cos(A)+.02*math.sin(A),1.0*math.sin(A)-.02*math.cos(A)),(1.8*math.cos(A)+.02*math.sin(A),1.8*math.sin(A)-.02*math.cos(A)),(1.8*math.cos(A)-.02*math.sin(A),1.8*math.sin(A)+.02*math.cos(A))],y0 if y0<0 else y1-.05,y0+.05 if y0<0 else y1); 
        bpy.data.objects.remove(g); bevel(o,.018,2); auto_smooth(o,40)
        o=prism('back',sector(1.05,1.74,A-h*.76,A+h*.76),bp0,bp1,plate,parent=pd); bevel(o,.012,2); auto_smooth(o,40)
    # ---------- ступица с подшипником
    u=part('hub')
    lathe('flange',[(0,-.30),(.26,-.30),(.29,-.28),(.29,-.18),(.70,-.16),(.72,-.13),(.72,-.06),(.70,-.03),(.40,-.02),(.38,.06),(0,.06)],96,steel,closed=False,parent=u)
    lathe('bear',[(.40,.02),(.62,.02),(.66,.06),(.66,.44),(.62,.48),(.40,.48)],96,iron,parent=u); lathe('seal',[(.44,-.0),(.58,-.0),(.58,.03),(.44,.03)],96,black,parent=u)
    for i in range(5):
        a=pi/2+pi/5+2*pi*i/5; q=lathe('hole',[(.06,-.165),(.082,-.165),(.082,-.158),(.06,-.158)],24,black,parent=u); q.location=(.56*math.cos(a),0,.56*math.sin(a))
    # ---------- поворотный кулак и рычаг
    kn=part('knuckle')
    o=prism('k',[(-.62,-.9),(-.28,-1.5),(.28,-1.5),(.62,-.9),(.78,0),(.62,.75),(.34,1.5),(-.34,1.5),(-.62,.75),(-.78,0)],.5,.95,iron,parent=kn); hh=cyl('x',.5,.2,1.3); boolean(o,hh); bevel(o,.09,4,25); auto_smooth(o,45)
    lathe('axle',[(0,.45),(.3,.45),(.34,.5),(.34,1.0),(.52,1.02),(.56,1.08),(.56,1.45),(.44,1.62),(.2,1.7),(.2,3.4),(0,3.4)],64,black,closed=False,parent=kn)
    for k in range(6): lathe('boot',[(.30,1.72+k*.13),(.50-.035*k,1.78+k*.13),(.30,1.84+k*.13)],64,black,closed=False,parent=kn)
    # штампованный рычаг: две балки к втулкам, окно, отбортовка, шаровая с пыльником
    import cv2
    def outline(shapes,sm=7.,S=260,n=150):
        im=np.zeros((2200,2200),np.uint8)
        P=lambda p:(int(p[0]*S+1100),int(p[1]*S+200))
        for k,*q in shapes:
            if k=='line': cv2.line(im,P(q[0]),P(q[1]),255,int(q[2]*S),cv2.LINE_AA)
            if k=='disc': cv2.circle(im,P(q[0]),int(q[1]*S),255,-1,cv2.LINE_AA)
            if k=='poly': cv2.fillPoly(im,[np.array([P(p) for p in q[0]],np.int32)],255)
        im=cv2.GaussianBlur(im,(0,0),16); im=((im>127)*255).astype(np.uint8)
        c=max(cv2.findContours(im,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)[0],key=cv2.contourArea)[:,0,:].astype(float); m=len(c); g=np.exp(-.5*(np.arange(-20,21)/sm)**2); g/=g.sum(); c=np.stack([np.convolve(np.r_[c[-20:,q],c[:,q],c[:20,q]],g,'valid') for q in(0,1)],1); return [((c[t][0]-1100)/S,(c[t][1]-200)/S) for t in np.linspace(0,m,n,endpoint=False).astype(int)]
    def slab(name,pts,z0,z1,m=None,parent=None):
        n=len(pts); a=sum(pts[t][0]*pts[(t+1)%n][1]-pts[(t+1)%n][0]*pts[t][1] for t in range(n)); pts=pts if a>0 else pts[::-1]
        return mesh(name,[(x,y,z0) for x,y in pts]+[(x,y,z1) for x,y in pts],[tuple(range(n))[::-1],tuple(range(n,2*n))]+[(t,(t+1)%n,(t+1)%n+n,t+n) for t in range(n)],m,smooth=False,parent=parent)
    O,A1,A2=(0,.74),(-1.35,3.25),(1.45,3.0)
    body=slab('arm',outline([('line',O,A1,.62),('line',O,A2,.62),('disc',O,.44),('poly',[(-.3,.9),(.3,.9),(.72,1.75),(-.68,1.85)])]),-1.86,-1.56,iron,kn)
    inn=slab('i',outline([('line',O,A1,.34),('line',O,A2,.34),('disc',O,.24),('poly',[(-.2,1.0),(.2,1.0),(.6,1.68),(-.56,1.76)])]),-1.70,-1.2); boolean(body,inn)
    for hx,hy,hr in((0,1.52,.2),(-.86,2.32,.12),(.92,2.18,.12)):
        c_=lathe('ho',[(0,-2.2),(hr,-2.2),(hr,-1.2),(0,-1.2)],40,None,axis='Z',closed=False); c_.location=(hx,hy,0); bake_loc(c_); boolean(body,c_)
    clean(body); bevel(body,.025,3,40); auto_smooth(body,42)
    for (bx,by),ax in((A1,'X'),(A2,'X')):
        for nm,pr,m_ in(('bo',[(.27,-.30),(.33,-.30),(.33,.30),(.27,.30)],iron),('ru',[(.13,-.33),(.26,-.31),(.27,-.24),(.27,.24),(.26,.31),(.13,.33)],rubber),('sl',[(.07,-.40),(.13,-.40),(.13,.40),(.07,.40)],zinc)):
            q=lathe(nm,pr,56,m_,parent=kn); q.rotation_euler=(0,0,math.radians(90)); q.location=(bx,by,-1.70)
    q=lathe('bj',[(0,-2.02),(.20,-2.02),(.27,-1.97),(.30,-1.84),(.30,-1.60),(.26,-1.55),(0,-1.55)],56,zinc,axis='Z',closed=False,parent=kn); q.location=(0,.74,0)
    q=lathe('bb',[(.10,-1.56),(.27,-1.55),(.30,-1.48),(.23,-1.42),(.25,-1.36),(.16,-1.30),(.11,-1.26)],56,black,axis='Z',closed=False,parent=kn); q.location=(0,.74,0)
    q=lathe('bs',[(0,-1.4),(.10,-1.4),(.10,-1.0),(0,-1.0)],32,steel,axis='Z',closed=False,parent=kn); q.location=(0,.74,0)
    # ---------- амортизатор
    sh=part('strut'); X=0; Yp=.95
    def z(name,pr,m,n=80,closed=False): q=lathe(name,pr,n,m,axis='Z',closed=closed,parent=sh); q.location=(X,Yp,0); return q
    z('tube',[(0,.75),(.34,.75),(.36,.79),(.36,3.35),(.33,3.42),(.12,3.42),(.12,3.3),(0,3.3)],black)
    z('rod',[(0,3.3),(.095,3.3),(.095,6.35),(.07,6.4),(0,6.4)],steel)
    z('seat',[(.36,2.28),(.98,2.38),(1.04,2.46),(1.04,2.56),(.98,2.54),(.9,2.46),(.36,2.40)],black,closed=True)
    z('bump',[(.1,4.0),(.2,4.02),(.25,4.15),(.2,4.3),(.27,4.45),(.2,4.6),(.28,4.75),(.22,4.9),(.1,4.9)],black)
    z('top',[(0,5.62),(.9,5.6),(1.02,5.66),(1.04,5.78),(.7,5.86),(.62,6.02),(.36,6.1),(0,6.1)],black)
    z('nut',[(0,6.15),(.17,6.15),(.17,6.3),(0,6.3)],zinc,n=6)
    for i in range(3):
        a=2*pi*i/3+.4; q=lathe('st',[(0,5.7),(.055,5.7),(.055,6.3),(0,6.3)],20,zinc,axis='Z',closed=False,parent=sh); q.location=(.78*math.cos(a),Yp+.78*math.sin(a),0)
    clamp=lathe('clamp',[(.36,.74),(.44,.74),(.48,.79),(.48,1.5),(.44,1.55),(.36,1.55)],80,iron,axis='Z',parent=sh); clamp.location=(X,Yp,0)
    for zz in(.95,1.32):
        ear=prism('ear',[(-.2,zz-.12),(.2,zz-.12),(.2,zz+.12),(-.2,zz+.12)],.36,.6,iron,parent=sh); bevel(ear,.04,3); auto_smooth(ear,40); bt=cyl('eb',.075,.28,.4,0,zz,6,zinc,parent=sh)
    # пружина
    sp=part('spring'); turns=5.6; n=int(turns*64); pts=[]
    for i in range(n+1):
        t=i/n; e=min(1,t/.09,(1-t)/.09); zz=2.60+ (5.50-2.60)*( (t-.0) ); a=2*pi*turns*t; pts.append((.86*math.cos(a),Yp+.86*math.sin(a),zz))
    cu=bpy.data.curves.new('sp','CURVE'); cu.dimensions='3D'; cu.bevel_depth=.105; cu.bevel_resolution=8; cu.use_fill_caps=True; s=cu.splines.new('POLY'); s.points.add(len(pts)-1)
    for i,p in enumerate(pts): s.points[i].co=(*p,1)
    s.use_smooth=True; o=link(bpy.data.objects.new('spring_c',cu)); cu.materials.append(accent); o.parent=sp
    return P
