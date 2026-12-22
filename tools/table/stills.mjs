// Takes the still pictures from the live engine, so the two always match.
// npm i puppeteer-core @sparticuz/chromium; run the site, then: node stills.mjs OUTDIR [place...]
// Save the PNGs as WebP (quality 82) in web/public/world/still/.
import puppeteer from 'puppeteer-core'; import chromium from '@sparticuz/chromium'; import {mkdirSync} from 'fs';
const out=process.argv[2], only=process.argv.slice(3); mkdirSync(out,{recursive:true});
const names=['stall','plant','journal','party','books','ember','cake']; const places=only.length?only:['lamp','lamp:desk','lamp:read','phone',...names,...names.map(n=>n+':close')];
const b=await puppeteer.launch({executablePath:await chromium.executablePath(),headless:'shell',protocolTimeout:600000,args:[...chromium.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--hide-scrollbars']});
for(const [k,w,h] of [['tall',930,1500],['wide',1920,1200]]){ const p=await b.newPage(); p.on('pageerror',e=>console.log('ERR',e.message));
 await p.setViewport({width:w,height:h,deviceScaleFactor:1}); await p.goto((process.env.BASE||'http://localhost:3000')+'/?3d',{waitUntil:'load',timeout:120000});
 await p.waitForFunction('document.querySelector(".world canvas")?.full',{timeout:180000});
 await p.addStyleTag({content:'nextjs-portal,main,header,footer,.skip,.bar,.menu,.foot{display:none!important}.world{height:100vh!important}'}); await p.evaluate(()=>window.__world.size());
 for(const s of places){ await p.evaluate(s=>window.__world.still({a:s,b:s,t:0},1,false),s); await new Promise(r=>setTimeout(r,700)); await p.screenshot({path:`${out}/${s.replace(':','-')}-${k}.png`}); console.log(s,k); } await p.close(); }
await b.close();
