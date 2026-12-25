import numpy as np, cv2, subprocess, sys, json
a=json.loads(sys.argv[1]) if len(sys.argv)>1 else {}
W,H=a.get('w',1000),a.get('h',1500); SS=a.get('ss',3); N=a.get('n',52000); K=110; rg=np.random.default_rng(5); w,h=W*SS,H*SS; pi=np.pi
t=np.linspace(0,1,K)[None,:]
sm=lambda e0,e1,x:(lambda q:q*q*(3-2*q))(np.clip((x-e0)/(e1-e0),0,1))
# пряди: крупные локоны из мелких прядок
NL=24; lock=rg.integers(0,NL,N); lu=(np.arange(NL)+.5)/NL*2-1; LR=np.random.default_rng(3).uniform(-1,1,(NL,8)); sub=rg.integers(0,14,N); SR=np.random.default_rng(9).normal(0,1,(NL*14,6)); sid=lock*14+sub
u0=lu[lock]+rg.normal(0,.040,N)+SR[sid,0]*.050+LR[lock,0]*.02; u=u0[:,None]; lr=LR[lock]; sr=SR[sid]
# поток: входит сверху справа, мягкой волной уходит вниз за край
cx=.565+.115*np.cos(2*pi*(t*.80+.03))+.02*t; half=.345*(1-.13*np.sin(pi*np.clip(t*1.15,0,1))**2+.12*t)
wave=lambda ph,f,x:np.sin(2*pi*f*x+ph)
grow=sm(.04,.45,t)
x=cx+half*u*(1+.05*lr[:,1:2]*grow)+grow*(.026+.009*lr[:,2:3])*wave(1.3+.9*u+.55*lr[:,0:1],1.9,t)+grow*.0065*sr[:,1:2]*wave(sr[:,2:3]*2.5,2.4,t)
zz=.10*np.cos(u*pi*.5)+(.3+.7*grow)*(.031+.006*lr[:,3:4])*wave(.35+1.0*u+.62*lr[:,0:1],1.9,t)+.026*lr[:,4:5]*(.45+t)+.012*sr[:,3:4]*(.5+t)+rg.normal(0,.0060,(N,1))*(1+.6*t)
y=-.03+1.12*t+.006*lr[:,6:7]*t
fl=(rg.random(N)<.03)[:,None]; x=x+fl*sm(.05,.6,t)*(rg.normal(0,.016,(N,1))*np.sin(2*pi*(rg.uniform(.6,1.8,(N,1))*t)+rg.uniform(0,6,(N,1)))+rg.normal(0,.014,(N,1))*t)
kk=rg.uniform(0,2*pi,(N,1)); x=x+.0009*np.sin(9*t+kk)*(1+t)
end=np.ones((N,1))
idx=np.linspace(0,1,K)[None,:]*end*(K-1); i0=np.clip(np.floor(idx).astype(int),0,K-2); fr=idx-i0; row=np.arange(N)[:,None]
g=lambda v:v[row,i0]*(1-fr)+v[row,i0+1]*fr
P=np.stack([g(np.broadcast_to(x,(N,K)))*w,g(np.broadcast_to(y,(N,K)))*h*1.0,g(np.broadcast_to(zz,(N,K)))*w],-1).astype(np.float32)
R=(rg.uniform(.75,1.35,N)*SS*.46).astype(np.float32); Q=np.clip(.5+.16*sr[:,4]+rg.normal(0,.17,N)+.08*lr[:,3],0,1).astype(np.float32)
with open('p.bin','wb') as f: f.write(P.tobytes()); f.write(R.tobytes()); f.write(Q.tobytes())
subprocess.run(['./ras',str(N),str(K),str(w),str(h),'p.bin','o.bin'],check=True)
o=np.fromfile('o.bin',np.float32).reshape(5,h,w); Z,TX,TZ,TT,RN=o; A=(Z>-1e8).astype(np.float32)
D=lambda v:cv2.resize(v,(W,H),interpolation=cv2.INTER_AREA)
al=D(A); da=np.maximum(al,1e-4); m=lambda v:D(v*A)/da
z=Z/w; z[A==0]=0
# тень между прядями: насколько волос ниже соседей
zs=m(z); front=cv2.GaussianBlur(cv2.dilate(zs*(al>.5)+(al<=.5)*-1,np.ones((9,9))),(0,0),7); gap=np.clip(front-zs,0,1); occ=np.exp(-gap*26)
zb=cv2.GaussianBlur(zs,(0,0),34)/np.maximum(cv2.GaussianBlur((al>.5).astype(np.float32),(0,0),34),.05); occ2=np.clip(.5+(zs-zb)*8.5,0.12,1)
fine=np.exp(-np.clip(cv2.dilate(z,np.ones((SS*2+1,SS*2+1)))-z,0,1)*70); fine=m(fine)
det=np.clip(occ*(.35+.65*occ2)*(.35+.65*fine)*(.62+.76*m(RN)),0,1)
np.savez('g.npz',al=al,tx=m(TX),tz=m(TZ),t=m(TT),det=det,rn=m(RN))
np.save('u.npy',u0)
cv2.imwrite('det.png',(det*255*(al>0)).astype(np.uint8)); cv2.imwrite('al.png',(al*255).astype(np.uint8)); cv2.imwrite('tz.png',np.clip(m(TZ)*127*2+127,0,255).astype(np.uint8))
print('ok',det.mean(),al.mean())

import os
os.makedirs('img',exist_ok=True)
def webp(n,im,q): cv2.imwrite('img/'+n,im,[cv2.IMWRITE_WEBP_QUALITY,q]); print(n,os.path.getsize('img/'+n)//1024,'KB')
fill=lambda v,k:(lambda b,c:np.where(al>.6,v,b/np.maximum(c,1e-3)))(cv2.GaussianBlur(v*(al>.6),(0,0),k),cv2.GaussianBlur((al>.6).astype(np.float32),(0,0),k))
webp('hair-a.webp',np.clip(np.concatenate([fill(det,6),al],1)*255,0,255).astype(np.uint8),a.get('q',72))
hs=lambda v:cv2.GaussianBlur(cv2.resize(v.astype(np.float32),(W*2//5,H*2//5),interpolation=cv2.INTER_AREA),(0,0),1.1)
at=np.concatenate([hs(fill(m(TX),14)*.5+.5),hs(np.clip(fill(m(TZ),9)*1.25+.5,0,1)),hs(np.clip(fill(m(TT),14)*1.12,0,1))],1); at=np.clip(at*255,0,255).astype(np.uint8); cv2.imwrite('b.png',at); subprocess.run(['cwebp','-quiet','-lossless','-m','6','b.png','-o','img/hair-b.webp']) if __import__('shutil').which('cwebp') else cv2.imwrite('img/hair-b.webp',at,[cv2.IMWRITE_WEBP_QUALITY,101]); print('b',os.path.getsize('img/hair-b.webp')//1024,'KB')
