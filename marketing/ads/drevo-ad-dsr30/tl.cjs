const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch({args:['--allow-file-access-from-files']});const p=await b.newPage({viewport:{width:540,height:960}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.goto('file://'+__dirname+'/index.html');await p.waitForFunction(()=>window.ready===true,null,{timeout:15000}).catch(e=>errs.push('notready'));
const r=await p.evaluate(()=>({TL:window.TL,SECT:window.SECT,CUES:window.CUES}));
require('fs').writeFileSync(__dirname+'/cues.json',JSON.stringify({cues:r.CUES,sect:r.SECT,tl:r.TL},null,0));
console.log('ERR',errs);console.log('END',r.TL.END,'SECT',JSON.stringify(r.SECT));
for(const s of r.TL.SHOTS)console.log('SHOT',s.join(' '));for(const c of r.TL.CAPS)console.log('CAP',c.join(' | '));console.log('FINES',JSON.stringify(r.TL.FINES));
await b.close()})();
