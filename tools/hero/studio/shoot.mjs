// node shoot.mjs out.png cols size 'JSON shots' [port]
import {createRequire} from 'module';const require=createRequire('/opt/');const pw=require('playwright');import fs from 'fs';import {execFileSync} from 'child_process';
const [,,out,cols,size,shots,port='5173']=process.argv;
const b=await pw.chromium.launch({args:['--enable-unsafe-webgpu','--enable-features=Vulkan','--use-vulkan=swiftshader','--use-webgpu-adapter=swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage();let n=0;p.on('console',m=>{if(!/vite|roughness/.test(m.text())&&n++<6)console.log('C',m.text().slice(0,500))});p.on('pageerror',e=>{if(n++<6)console.log('E',e.message.slice(0,400))});
const t=Date.now();await p.goto(`http://127.0.0.1:${port}/.scratch/studio/index.html?size=${size}&shots=${encodeURIComponent(shots)}`);
await p.waitForFunction(()=>window.out||window.fail,null,{timeout:45000}).catch(e=>console.log(''+e));
const r=await p.evaluate(()=>({out:window.out,fail:window.fail}));if(r.fail)console.log(r.fail);
await b.close();if(!r.out)process.exit(1);
const f=r.out.map((d,i)=>{const q=`${out}.${i}.png`;fs.writeFileSync(q,Buffer.from(d.split(',')[1],'base64'));return q});
execFileSync('python3',['-I','-c',`import sys
from PIL import Image
c=int(sys.argv[2]);I=[Image.open(x).convert('RGB') for x in sys.argv[3:]];w,h=I[0].size
o=Image.new('RGB',(w*min(c,len(I)),h*(-(-len(I)//c))))
for i,m in enumerate(I):o.paste(m,(i%c*w,i//c*h))
o.save(sys.argv[1])`,out,cols,...f]);console.log('s',(Date.now()-t)/1000);
