import { calm } from './ui.js';
/**
 * Живая сцена из обычных фото: свет ходит по складкам, снег и дождь идут за предметом и перед ним, планы чуть расходятся.
 * Кадры готовит base/tools/photo.py (mode: hero): <имя>-d для компьютера, <имя>-m для телефона, рядом карта глубины.
 *
 * createScene({ stage, photos, scenes, wide, aim, wake }) -> { set({ a, b, x }), light(x, y), need(i), ready }
 *   a - сцена слева от линии, b - справа, x - линия в долях ширины (0..1).
 *   scenes: [{ photo, snow, rain, fog, veil, sun, pane, lamp }] все 0..1. pane - свет из окна медленно идет по стене и предмету, lamp - круг лампы в темноте.
 *   wide - когда брать широкий кадр, aim - где по ширине стоит предмет, wake - сцена загорается из полутьмы за 3 секунды. Где в кадре предмет, записал photo.py
 * Светлое не пересвечивается: чем ярче точка снимка, тем меньше света ей добавляется (lit).
 * Рельеф гаснет у самого края вещи (rim): иначе по краю идет темная или светлая обводка.
 * Нет WebGL или просят меньше движения: те же кадры обычными картинками, линия работает.
 */
const FS = `precision highp float;
uniform sampler2D pa,ma,pb,mb;uniform vec4 ca,cb,wa,wb;uniform vec2 va,vb,R,L,P;uniform vec3 T;uniform float X,t,G;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float flakes(vec2 u,float s,float v,float r,float k,float amt){
  u*=s;u.y-=t*v;u.x+=sin(t*.35+k*2.+u.y*.55)*.35+t*.12*v;vec2 c=floor(u),f=fract(u)-.5;float a=h(c+k*17.);if(a>amt)return 0.;
  vec2 o=vec2(h(c+k*31.),h(c+k*57.))-.5;f-=o*.6;float q=r*(.5+a/amt*.6);return smoothstep(q,q*.25,length(f))*(.45+.55*h(c+k));}
float drops(vec2 u,float s,float v,float k,float amt){u=vec2(u.x*s+u.y*s*.09,u.y*s*.12-t*v);u.y+=h(vec2(floor(u.x),k*3.+1.))*9.;vec2 c=floor(u),f=fract(u);float a=h(c+k*13.);if(a>amt)return 0.;float o=.15+.7*h(c+k*7.);return smoothstep(.055,.0,abs(f.x-o))*smoothstep(0.,.25,f.y)*smoothstep(.8,.3,f.y);}
vec3 lit(vec3 o,vec3 g){float m=max(o.r,max(o.g,o.b));return o*(1.+(g-1.)*mix(vec3(1.),vec3(smoothstep(.98,.5,m)),step(vec3(1.),g)));}
vec3 scene(sampler2D p,sampler2D m,vec2 u,vec4 c,vec4 w,vec2 vs){
  float asp=R.x/R.y;vec2 q=u*c.xy+c.zw;float d=texture2D(m,q).g;q-=P*(d-.3)*c.xy;
  vec3 k=texture2D(m,q).rgb,o=texture2D(p,q).rgb;float it=smoothstep(.62,.95,k.r);k.r=smoothstep(.06,.46,k.r);vec2 e=vec2(1.6/900.,0.),y=vec2(0.,1.6/700.);
  vec3 a1=texture2D(m,q+e*7.).rgb,a2=texture2D(m,q-e*7.).rgb,a3=texture2D(m,q+y*7.).rgb,a4=texture2D(m,q-y*7.).rgb;float rim=smoothstep(.7,1.,min(min(a1.r,a2.r),min(a3.r,a4.r)));
  vec2 g=vec2(texture2D(m,q+e).b-texture2D(m,q-e).b,texture2D(m,q+y).b-texture2D(m,q-y).b)*2.6+vec2(a1.g-a2.g,a3.g-a4.g)*1.1;
  vec3 N=normalize(vec3(-g,1.)),D=normalize(vec3((L.x-u.x)*asp*1.5,(L.y-u.y)*1.5,.5));
  float r=distance(u*vec2(asp,1.),L*vec2(asp,1.)),f=exp(-r*r*(asp>1.?2.6:3.6)),rel=(dot(N,D)-D.z)*rim;
  vec3 warm=mix(vec3(1.),vec3(1.03,1.,.945),vs.y);
  o=lit(o,mix(vec3(1.),(1.+rel*.9*f*warm)*mix(vec3(1.),warm,f)*(1.+(f-.4)*.26*(.5+vs.y)),it));
  vec2 s=vec2(u.x*asp,u.y);
  if(w.w>0.){float z=t*.018,co=.94,si=.34;vec2 j=vec2(s.x*co+s.y*si-L.x*.22-z*.2,s.y*co-s.x*si*.55+L.y*.12);j.x-=(d-.3)*.1;vec2 q2=vec2(j.x*1.15,j.y*1.5),c2=abs(fract(q2)-.5);float b=.035+.03*n(s*3.);
    float win=smoothstep(.47,.47-b*2.,c2.x)*smoothstep(.46,.46-b*2.,c2.y);win*=.82+.36*n(s*4.+vec2(t*.22,t*.09))*n(s*9.-vec2(t*.3,0.));o=lit(o,mix(vec3(1.),mix(mix(vec3(.74,.77,.84),vec3(.9,.91,.94),k.r),vec3(1.2,1.13,1.),win),w.w));}
  if(w.w<0.){vec2 l2=(u-L)*vec2(asp,1.);float z=exp(-dot(l2,l2)*(asp>1.?2.4:4.2));o*=mix(vec3(1.),mix(vec3(.36,.34,.35),vec3(1.32,1.2,1.02),z),-w.w);}
  if(w.z>0.){float z=n(s*2.2+vec2(t*.05,-t*.015))*.6+n(s*5.+vec2(-t*.07,t*.02))*.4;o=mix(o,T,w.z*z*(1.-k.r*.85)*smoothstep(0.,.5,u.y)*.75);}
  if(vs.x>0.){float z=max(smoothstep(.5,.02,u.x)*step(1.,asp),smoothstep(.2,0.,u.y)*.8)*vs.x;o=mix(o,T,z*(1.-k.r));}
  if(w.x>0.){float b=flakes(s,26.,.9,.16,1.,.5*w.x)+flakes(s,17.,1.1,.17,2.,.45*w.x);o=mix(o,vec3(1.),min(b,1.)*(1.-k.r)*.85);
    float z=flakes(s,10.,1.15,.13,3.,.32*w.x)+flakes(s,5.5,1.05,.13,4.,.22*w.x)*.75;o=mix(o,vec3(1.),min(z,1.)*.9);}
  if(w.y>0.){float b=drops(s,60.,2.6,1.,.5*w.y)*(1.-k.r)*.35+drops(s,34.,3.2,2.,.3*w.y)*.4;o+=b*(vec3(.9,.95,1.)-o*.4)*.8;}
  return o;}
void main(){vec2 u=vec2(gl_FragCoord.x/R.x,1.-gl_FragCoord.y/R.y);float dx=(u.x-X)*R.x/R.y,near=exp(-abs(dx)*26.);bool on=X>.0005&&X<.9995;
  vec2 v=u;if(on)v.x+=sign(dx)*near*.012;vec3 o=u.x<X?scene(pa,ma,v,ca,wa,va):scene(pb,mb,v,cb,wb,vb);
  if(on){o+=near*near*.13*vec3(1.,.97,.9);}
  o=lit(o,vec3(1.+G));o+=(h(gl_FragCoord.xy)-.5)/200.;gl_FragColor=vec4(o,1.);}`;

/** Когда брать широкий кадр. Так же написано в <picture> первого экрана. */
export const WIDE = {
  full: '(min-width:1200px), (min-width:700px) and (max-width:899px), (max-height:500px) and (orientation:landscape)',
  split: '(min-width:700px), (max-height:500px) and (orientation:landscape)',
  poster: '(min-aspect-ratio:1/1)'
};
export function createScene({ stage, photos, scenes, tint = [.95, .96, .97], aim: put = .5, still, wide: media = WIDE.full, wake }) {
  const N = scenes.length, wide = matchMedia(media), key = i => `${scenes[i].photo}-${wide.matches ? 'd' : 'm'}`;
  const st = { a: 0, b: 0, x: 1 }, box = stage.querySelector('.flat'), cv = stage.querySelector('canvas');
  const url = (i, w) => { const p = photos[key(i)], s = p.sizes; return `img/${key(i)}-${s.find(v => v >= w) || s.at(-1)}.webp`; };
  const px = () => stage.clientWidth * Math.min(devicePixelRatio || 1, 2) * (wide.matches ? 1 : 1.05);

  /* ---- запасной вид: обычные картинки ---- */
  const imgs = new Map();
  const img = i => { const k = key(i); if (!imgs.has(k)) { const m = new Image(); m.decoding = 'async'; m.alt = ''; m.src = url(i, px()); imgs.set(k, m); } return imgs.get(k); };
  function flat() {
    for (const [i, side] of [[st.a, 0], [st.b, 1]]) { const m = img(i), at = photos[key(i)].at; if (m.parentNode !== box) box.append(m); m.style.objectPosition = at ? at.map(v => v * 100 + '%').join(' ') : ''; }
    for (const m of [...box.children]) { const l = m === img(st.a), r = m === img(st.b); m.style.visibility = l || r ? 'visible' : 'hidden'; m.style.clipPath = l && r ? '' : l ? `inset(0 ${100 - st.x * 100}% 0 0)` : `inset(0 0 0 ${st.x * 100}%)`; }
  }
  const plain = () => { gl = null; cv.classList.remove('on'); box.classList.add('on'); flat(); };

  let gl = still || calm() ? null : cv.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
  const api = {
    get live() { return !!gl; },
    set(s) { Object.assign(st, s); if (!gl) flat(); },
    light(x, y, ms = 2500) { aim = [x, y]; held = performance.now() + ms; },
    need: i => gl ? load(i) : img(i).decode().catch(() => {})
  };
  let aim = [.5, .4], held = 0, U = {}, pr;
  if (!gl) { plain(); return api; }
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); plain(); });
  const sh = (k, s) => { const o = gl.createShader(k); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(pr, o); };
  pr = gl.createProgram(); sh(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0,1);}'); sh(gl.FRAGMENT_SHADER, FS); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { plain(); return api; }
  gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(gl.getAttribLocation(pr, 'p'), 2, gl.FLOAT, false, 0, 0);
  for (const n of ['pa', 'ma', 'pb', 'mb', 'ca', 'cb', 'wa', 'wb', 'va', 'vb', 'R', 'L', 'P', 'T', 'X', 't', 'G']) U[n] = gl.getUniformLocation(pr, n);
  ['pa', 'ma', 'pb', 'mb'].forEach((n, i) => gl.uniform1i(U[n], i)); gl.uniform3fv(U.T, tint);

  /* ---- картинки ---- */
  const tex = new Map();
  const up = m => { const o = gl.createTexture(); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, o); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, m); for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, b); return o; };
  const get = async src => { const m = new Image(); m.src = src; await m.decode(); return m; };
  function load(i) {
    const k = key(i); if (!tex.has(k)) { const e = {}; tex.set(k, e); e.p = Promise.all([get(url(i, px())), get(`img/${k}-map.webp`)]).then(([a, b]) => { if (!gl) return; e.w = a.naturalWidth; e.h = a.naturalHeight; e.photo = up(a); e.map = up(b); }).catch(() => { tex.delete(k); if (gl) plain(); }); }
    return tex.get(k).p;
  }
  /** Кадр заполняет экран так, чтобы вещь стояла на месте put по ширине, а не там, куда попадет */
  const cover = (e, at = [.5, .5]) => { const s = Math.max(cv.width / e.w, cv.height / e.h) * 1.025, w = cv.width / (e.w * s), h = cv.height / (e.h * s), c = (v, m) => Math.min(m, Math.max(0, v)); return [w, h, c(at[0] - w * (side() ? put : .5), 1 - w), (1 - h) * .25]; };

  const side = () => cv.width / cv.height > (innerWidth < 900 ? 1.5 : 1.2);                 // вещь сбоку от текста, а не над ним
  let q = 1, slow = 0, seen = true, last = 0, born = 0, L = [.15, .3], P = [0, 0];
  const size = () => { const r = Math.min(devicePixelRatio || 1, wide.matches ? 1.5 : 2) * q, w = Math.round(stage.clientWidth * r), h = Math.round(stage.clientHeight * r); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); } };
  function frame(now) {
    if (!gl) return; requestAnimationFrame(frame);
    if (!seen || document.hidden) { last = 0; return; }
    const A = tex.get(key(st.a)), B = tex.get(key(st.b)); if (!A?.map || !B?.map) return;
    const dt = last ? now - last : 16; last = now; born ||= now; const a = (now - born) / 1000;
    if (a > 1 && q > .7 && !stage.dataset.sharp) { slow = dt > 30 ? slow + 1 : Math.max(0, slow - .5); if (slow > 24) { q = q > .8 ? .8 : .66; slow = 0; } }  // слабый телефон: меньше точек, та же плавность
    size();
    const free = now > held, lamp = scenes[st.x > .5 ? st.a : st.b].lamp, tx = free ? (lamp && side() ? put : .5) + Math.sin(a * .42 - 1.2) * (lamp ? .15 : .42) : aim[0], ty = free ? .38 + Math.sin(a * .27) * .16 : aim[1], e = 1 - Math.exp(-dt / (free ? 700 : 130));
    L[0] += (tx - L[0]) * e; L[1] += (ty - L[1]) * e;
    P[0] += ((L[0] - .5) * -.022 + Math.sin(a * .5) * .003 - P[0]) * .06; P[1] += ((L[1] - .4) * -.01 + Math.sin(a * .37) * .003 - P[1]) * .06;
    const S = i => { const s = scenes[i]; return [[s.snow || 0, s.rain || 0, s.fog || 0, s.lamp ? -s.lamp : s.pane || 0], [s.veil || 0, s.sun ?? .5]]; }, [wa, va] = S(st.a), [wb, vb] = S(st.b);
    [A.photo, A.map, B.photo, B.map].forEach((o, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, o); });
    gl.uniform4fv(U.ca, cover(A, photos[key(st.a)].at)); gl.uniform4fv(U.cb, cover(B, photos[key(st.b)].at)); gl.uniform4fv(U.wa, wa); gl.uniform4fv(U.wb, wb); gl.uniform2fv(U.va, va); gl.uniform2fv(U.vb, vb);
    gl.uniform2f(U.R, cv.width, cv.height); gl.uniform2fv(U.L, L); gl.uniform2fv(U.P, P); gl.uniform1f(U.X, st.x); gl.uniform1f(U.t, a); gl.uniform1f(U.G, wake ? -wake * Math.max(0, 1 - a / 2.8) ** 2 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3); cv.classList.add('on');
  }
  requestAnimationFrame(frame);
  new IntersectionObserver(([e]) => seen = e.isIntersecting).observe(stage);
  wide.addEventListener('change', () => { load(st.a); load(st.b); });
  return api;
}
