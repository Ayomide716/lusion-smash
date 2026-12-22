// The résumé as a file, from the print version of /cv: node pdf.mjs
import puppeteer from 'puppeteer-core'; import chromium from '@sparticuz/chromium';
const b=await puppeteer.launch({executablePath:await chromium.executablePath(),headless:'shell',args:chromium.args}); const p=await b.newPage(); await p.goto((process.env.BASE||'http://localhost:4200')+'/cv',{waitUntil:'networkidle0'});
await p.emulateMediaType('print'); const t=await p.evaluate(()=>document.querySelector('.paper').innerText); console.log(t.length, /localhost/.test(t)?'LOCALHOST IN TEXT':'ok');
await p.pdf({path:'/home/claude/lusion-smash/web/public/ayomide-famoyegun-resume.pdf',preferCSSPageSize:true,printBackground:true,tagged:true}); await b.close();
