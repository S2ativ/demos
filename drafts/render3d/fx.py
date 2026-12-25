import cv2,glob,os,sys,numpy as np
from PIL import Image
S='/home/claude/demos/sites/'; O='/home/claude/bl/out/'
def webp(im,p,q=80,m=5): im.save(p,quality=q,method=m,alpha_quality=70 if 'mask' in p else 95)
def soft(im):
    # тень сходит на нет к краям картинки, сами детали не трогаем
    a=np.asarray(im.convert('RGBA')).copy(); h,w=a.shape[:2]; x=np.arange(w)/w; y=np.arange(h)/h
    e=lambda v,k:np.clip(v/k,0,1)**2*(3-2*np.clip(v/k,0,1)); fall=np.outer(e(1-y,.20)*e(y,.12),e(x,.30)*e(1-x,.30))*.86
    A=a[...,3].astype(np.float32)/255; obj=np.clip((A-.80)/.16,0,1); a[...,3]=(A*(fall+(1-fall)*obj)*255).astype(np.uint8); return Image.fromarray(a)
def frames():
    d=S+'garazh/fx/'; os.makedirs(d,exist_ok=True)
    for f in sorted(glob.glob(O+'auto/*.png')):
        n=os.path.basename(f)[1:3]
        if os.path.exists(d+'m-%s.webp'%n) and '-f' not in sys.argv: continue
        try: im=Image.open(f); im.load()
        except Exception: continue
        im=soft(im); webp(im,d+'d-%s.webp'%n,80); webp(im.resize((760,638),Image.LANCZOS),d+'m-%s.webp'%n,80)
def big():
    f=O+'big/036.png'
    if os.path.exists(f): webp(soft(Image.open(f)),S+'garazh/fx/big.webp',82)
def masks():
    a=np.asarray(Image.open(O+'bigid-0.png').convert('RGB')).astype(float); b=np.asarray(Image.open(O+'bigid-1.png').convert('RGB')).astype(float)
    for n,(im,c) in dict(pads=(a,0),rotor=(a,1),strut=(a,2),spring=(b,0),hub=(b,1),wheel=(b,2)).items():
        m=np.clip((im[...,c]-26)*1.28,0,255).astype(np.uint8); r=np.zeros(m.shape+(4,),np.uint8); r[...,3]=m; webp(Image.fromarray(r).resize((1536,1289),Image.LANCZOS),S+'garazh/fx/mask-%s.webp'%n,50,6)
def flat(src,dst,bg,size=None,crop=None,fade=None):
    im=Image.open(src); im=fade(im) if fade else im; c=Image.new('RGB',im.size,bg); c.paste(im,(0,0),im)
    if crop: c=c.crop(crop)
    if size: c=c.resize(size,Image.LANCZOS)
    c.save(dst,quality=97,subsampling=0)
if __name__=='__main__':
    w=sys.argv[1:]
    if 'auto' in w:
        frames(); masks(); big(); os.makedirs(S+'garazh/src',exist_ok=True)
        for f in glob.glob(O+'wear/*.png'): flat(f,S+'garazh/src/%s.jpg'%os.path.basename(f)[:-4],'#d3d8db')
        if os.path.exists(O+'brake.png'): flat(O+'brake.png',S+'garazh/src/brake.jpg','#d3d8db')
        im=Image.open(O+'auto/036.png'); c=Image.new('RGB',(1200,630),'#d6dbde'); q=im.resize((860,722),Image.LANCZOS); c.paste(q,(400,-60),q); c.save(S+'garazh/src/og.jpg',quality=93)
        print(len(glob.glob(S+'garazh/fx/d-*')),'кадров',sum(os.path.getsize(f) for f in glob.glob(S+'garazh/fx/d-*'))//1024,'КБ,',sum(os.path.getsize(f) for f in glob.glob(S+'garazh/fx/m-*'))//1024,'КБ для телефона')
    if 'cake' in w:
        d=S+'tort/fx/'; os.makedirs(d,exist_ok=True); os.makedirs(S+'tort/src',exist_ok=True); B='#ffc4cf'
        def pinkfade(im):
            # тень сходит на нет к краям, торт не трогаем
            a=np.asarray(im.convert('RGBA')).copy(); h,wd=a.shape[:2]; x=np.arange(wd)/wd; y=np.arange(h)/h; X,Y=np.meshgrid(x,y); d_=np.sqrt(((X-.5)/.56)**2+((Y-.62)/.42)**2); t_=np.clip((d_-.45)/.55,0,1); ex=np.clip(np.minimum(X,1-X)/.10,0,1); fall=(1-t_*t_*(3-2*t_))*.85*ex; A=a[...,3].astype(np.float32)/255; fall=fall*np.clip((A-.05)/.16,0,1); ob=np.clip((A-.82)/.14,0,1); a[...,3]=(A*(fall+(1-fall)*ob)*255).astype(np.uint8); return Image.fromarray(a)
        def edge(im):
            # крупный кусок: торт уходит за край кадра, а тень до края не доходит
            a=np.asarray(im.convert('RGBA')).copy(); h,wd=a.shape[:2]; X,Y=np.meshgrid(np.arange(wd)/wd,np.arange(h)/h); A=a[...,3].astype(np.float32)/255; sm=lambda v:np.clip(v,0,1)**2*(3-2*np.clip(v,0,1)); fall=sm((1-X)/.12)*sm((1-Y)/.16)*sm(Y/.1); ob=np.clip((A-.82)/.14,0,1); a[...,3]=(A*(fall+(1-fall)*ob)*255).astype(np.uint8); return Image.fromarray(a)
        for n in range(6,31):
            f=O+'cake5/%02d.png'%n; f=f if os.path.exists(f) else O+'cake4/%02d.png'%n
            if os.path.exists(f): 
                try: im=Image.open(f); im.load()
                except Exception: continue
                if not os.path.exists(d+'%02d.webp'%n) or '-f' in w or os.path.getmtime(f)>os.path.getmtime(d+'%02d.webp'%n): webp(pinkfade(im),d+'%02d.webp'%n,82)
            elif 'draft' in w: webp(pinkfade(Image.open(O+'c2-%d.png'%(6 if n<10 else 14 if n<22 else 30))),d+'%02d.webp'%n,60)
        f=O+'bento2.png'
        if os.path.exists(f):   # торт под надпись стоит на малиновом: тень к краям сходит на нет
            a=np.asarray(Image.open(f).convert('RGBA')).copy(); h,wd=a.shape[:2]; X,Y=np.meshgrid(np.arange(wd)/wd,np.arange(h)/h); t_=np.clip((np.sqrt(((X-.5)/.5)**2+((Y-.52)/.5)**2)-.70)/.30,0,1); A=a[...,3].astype(np.float32)/255; ob=np.clip((A-.86)/.12,0,1); fall=1-t_*t_*(3-2*t_); a[...,3]=(A*(fall+(1-fall)*ob)*255).astype(np.uint8); im=Image.fromarray(a); webp(im,d+'words.webp',84)
        for i,n in enumerate(['malina','vishnya','fistashka','medovik','barhat','chernika','karamel','limon','slice']):
            f=next(p for p in ((O+'slice16.png',O+'slice15.png') if n=='slice' else (O+'cat5/%s.png'%n,O+'cat4/%s.png'%n)) if os.path.exists(p))
            if os.path.exists(f): flat(f,S+'tort/src/%s.jpg'%n,B,fade=edge if n=='slice' else pinkfade)
            elif 'draft' in w:
                if n=='slice': flat(O+'c1.png',S+'tort/src/slice.jpg',B)
                else: Image.open(O+'ct.jpg').crop((62+438*(i%5),44+438*(i//5),378+438*(i%5),360+438*(i//5))).resize((900,900)).save(S+'tort/src/%s.jpg'%n,quality=90)
        f=O+'cake4/20.png'; f=f if os.path.exists(f) else O+'c2-14.png'; im=Image.open(f); c=Image.new('RGB',(1200,630),B); q=im.resize((900,int(900*im.height/im.width)),Image.LANCZOS); c.paste(q,(340,-40),q); c.save(S+'tort/src/og.jpg',quality=93)
