const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),{execFileSync}=require('child_process');const srv=http.createServer((q,r)=>fs.readFile('.'+q.url.split('?')[0],(e,d)=>{r.writeHead(e?404:200,{'content-type':q.url.includes('.webp')?'image/webp':'text/html'});r.end(d)})).listen(8141);
const D='/home/claude/demos/sites/pryad/';
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const p=await b.newPage({viewport:{width:900,height:1350}});
for(const [n,c] of Object.entries({med:'b9501f',vishnya:'5f0d24',shokolad:'40241a',blond:'dcb987',pepel:'9d938f'})){await p.goto(`http://127.0.0.1:8141/t.html?a=${c}&f=0&x=.42&y=.34`);await p.waitForFunction(()=>document.title==='ok');await p.screenshot({path:`p-${n}.png`,omitBackground:true});execFileSync('convert',[`p-${n}.png`,'-quality','78',D+`fx/${n}.webp`])}
await b.close();srv.close()})()
