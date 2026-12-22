import puppeteer from 'puppeteer-core'; import chromium from '@sparticuz/chromium'; import {mkdirSync} from 'fs';
const W='/home/claude/lusion-smash/web/'; mkdirSync(W+'public/og',{recursive:true});
const b=await puppeteer.launch({executablePath:await chromium.executablePath(),headless:'shell',protocolTimeout:600000,args:[...chromium.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--hide-scrollbars']});
const p=await b.newPage(); await p.setViewport({width:1200,height:630,deviceScaleFactor:1});
for(const s of ['','naijahustle','zwcc-business-grant','jaesir',...process.argv.slice(2)]){ await p.goto('http://localhost:4200/'+(s?'work/'+s:'')+'?3d',{waitUntil:'load'}); await p.waitForFunction('document.querySelector(".world canvas")?.full',{timeout:180000});
 await p.addStyleTag({content:'.bar,.acts,.bar-links,.bar::before{display:none!important}.world{height:100vh!important}.t-xl{font-size:'+(s?4.6:3.7)+'rem!important}.t-md{font-size:1.7rem!important}.say{width:46%!important}.beat[data-pin] .say{bottom:'+(s?16:18)+'svh!important}'});
 await p.evaluate(()=>{const a=document.querySelector('[data-beat]').dataset.beat; __world.size(); __world.still(a,1)}); await new Promise(r=>setTimeout(r,900)); await p.screenshot({path:W+(s?`public/og/${s}.jpg`:'src/app/opengraph-image.jpg'),type:'jpeg',quality:86}); }
await b.close();
