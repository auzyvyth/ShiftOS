import fs from 'fs'; import { createRequire } from 'module';
const require=createRequire(new URL('../../package.json', import.meta.url));
const ort=require('onnxruntime-web');
ort.env.wasm.numThreads=1;
const [inp,out]=process.argv.slice(2);
const s=await ort.InferenceSession.create(fs.readFileSync(new URL('../../public/models/isnet-wq8-v1.onnx', import.meta.url)),{executionProviders:['wasm']});
const buf=fs.readFileSync(inp); const x=new Float32Array(buf.buffer,buf.byteOffset,buf.length/4);
const r=await s.run({[s.inputNames[0]]:new ort.Tensor('float32',x,[1,3,1024,1024])});
fs.writeFileSync(out,Buffer.from(r[s.outputNames[0]].data.buffer)); console.log('ok');
