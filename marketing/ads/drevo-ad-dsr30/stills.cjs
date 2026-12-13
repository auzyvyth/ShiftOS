const { chromium } = require('playwright');
(async()=>{const times=process.argv[2].split(',').map(Number),out=process.argv[3]||'st';const b=await chromium.launch({args:['--allow-file-access-from-files']});
const p=await b.newPage({viewport:{width:540,height:960},deviceScaleFactor:2});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+__dirname+'/index.html');await p.waitForFunction(()=>window.ready===true,null,{timeout:15000});const el=await p.$('canvas');
require('fs').mkdirSync(__dirname+'/'+out,{recursive:true});
for(const [i,t] of times.entries()){await p.evaluate(async t=>{await window.prep(t);window.draw(t)},t);await el.screenshot({path:`${__dirname}/${out}/${String(i).padStart(2,'0')}.png`})}
console.log('ERR',errs);await b.close()})();
