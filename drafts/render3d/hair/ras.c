// растеризация волос: глубина, направление, доля длины, случайность. Вход: float pts[N][K][3], rad[N], rnd[N]
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
int main(int c,char**v){int N=atoi(v[1]),K=atoi(v[2]),W=atoi(v[3]),H=atoi(v[4]);
 float*P=malloc(12L*N*K),*R=malloc(4L*N),*Q=malloc(4L*N);FILE*f=fopen(v[5],"rb");fread(P,12,(long)N*K,f);fread(R,4,N,f);fread(Q,4,N,f);fclose(f);
 long S=(long)W*H;float*Z=malloc(4*S),*tx=calloc(S,4),*tz=calloc(S,4),*tt=calloc(S,4),*rn=calloc(S,4);for(long i=0;i<S;i++)Z[i]=-1e9;
 for(int n=0;n<N;n++)for(int k=0;k<K-1;k++){float*a=P+3L*(n*(long)K+k),*b=a+3;float dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],L=sqrtf(dx*dx+dy*dy+dz*dz)+1e-6f,l=sqrtf(dx*dx+dy*dy)+1e-6f;
  int st=(int)(l*1.6f)+1;float r=R[n]*((float)k/(K-1)>.92f?1-(((float)k/(K-1))-.92f)*8:1);if(r<.35f)r=.35f;float nx=-dy/l,ny=dx/l;int hw=(int)ceilf(r);
  for(int s=0;s<st;s++){float q=(float)s/st,x=a[0]+dx*q,y=a[1]+dy*q,z=a[2]+dz*q;
   for(int o=-hw;o<=hw;o++){if(fabsf(o)>r+.01f&&o)continue;int X=(int)floorf(x+nx*o+.5f),Y=(int)floorf(y+ny*o+.5f);if(X<0||Y<0||X>=W||Y>=H)continue;long i=(long)Y*W+X;float zz=z+(1-(o*o)/(r*r+1))*r*.5f;if(zz>Z[i]){Z[i]=zz;tx[i]=dx/L;tz[i]=dz/L;tt[i]=((float)k+q)/(K-1);rn[i]=Q[n]+.25f*(float)o/(r+.5f);}}}}
 f=fopen(v[6],"wb");fwrite(Z,4,S,f);fwrite(tx,4,S,f);fwrite(tz,4,S,f);fwrite(tt,4,S,f);fwrite(rn,4,S,f);fclose(f);return 0;}
