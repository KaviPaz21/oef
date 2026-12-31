// Turns raw .glb files into web-ready ones: KTX2 textures and meshopt geometry.
// usage: node tools/pack-models.mjs <rawDir> <outDir> [part/of]
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS,KHRTextureBasisu,EXTMeshoptCompression} from '@gltf-transform/extensions';
import {dedup,prune,weld,resample,listTextureSlots,quantize,reorder} from '@gltf-transform/functions';
import {MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer';
import {toKtx} from './ktx.mjs';
import sharp from 'sharp';import fs from 'fs';import path from 'path';
const [raw,out,part='0/1',only]=process.argv.slice(2);const [k,n]=part.split('/').map(Number);
await MeshoptEncoder.ready;await MeshoptDecoder.ready;fs.mkdirSync(out,{recursive:true});
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});
const PLANT=/^(tree|bush|scrub|grass|fence$)/;
const HERO=/^(carbine|pistol)/;
const files=fs.readdirSync(raw).filter(f=>f.endsWith('.glb')).sort((a,b)=>fs.statSync(raw+'/'+b).size-fs.statSync(raw+'/'+a).size);
for(const [i,f] of files.entries()){
  if(i%n!==k)continue; const o=path.join(out,f); if(only&&!new RegExp(only).test(f))continue;
  if(!only&&fs.existsSync(o)&&fs.statSync(o).mtimeMs>fs.statSync(path.join(raw,f)).mtimeMs)continue;
  const t0=Date.now(),doc=await io.read(path.join(raw,f)),name=f.slice(0,-4);
  await doc.transform(dedup(),prune({keepAttributes:false}),weld(),...(name==='anims'?[resample({tolerance:2e-4})]:[]));
  for(const t of doc.getRoot().listTextures()){
    const slots=listTextureSlots(t),nor=slots.some(s=>/normal/i.test(s)),col=slots.some(s=>/baseColor|emissive/i.test(s));
    let im=sharp(t.getImage());const m=await im.metadata();
    let w=Math.min(m.width,2048),h=Math.min(m.height,2048);
    if(!col&&!nor&&!/^(carbine)/.test(name)){w=Math.max(256,w/2);h=Math.max(256,h/2)}
    
    if(col&&PLANT.test(name))im=sharp(await cutout(t.getImage()));
    const p2=x=>2**Math.round(Math.log2(x));
    t.setImage(await toKtx(await im.resize(p2(w),p2(h),{fit:'fill'}).png().toBuffer(),{srgb:col,normal:nor,uastc:nor&&HERO.test(name)}));t.setMimeType('image/ktx2');
  }
  if(PLANT.test(name))for(const m of doc.getRoot().listMaterials())m.setAlphaMode('MASK').setAlphaCutoff(.4).setDoubleSided(true);
  doc.createExtension(KHRTextureBasisu).setRequired(true);
  await doc.transform(reorder({encoder:MeshoptEncoder}),quantize({quantizePosition:14,quantizeTexcoord:12,quantizeNormal:8}));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.QUANTIZE});
  await io.write(o,doc);process.stderr.write(`${name} ${(fs.statSync(o).size/1e6).toFixed(2)}MB ${Date.now()-t0}ms\n`);
}

// the published leaf sheets use black for empty space: turn that into transparency and bleed leaf colour outwards
async function cutout(buf){
  const {data,info}=await sharp(buf).removeAlpha().raw().toBuffer({resolveWithObject:true});const{width:w,height:h}=info,n=w*h;
  const a=new Float32Array(n);let black=0;for(let i=0;i<n;i++){const m=Math.max(data[i*3],data[i*3+1],data[i*3+2]);a[i]=Math.min(1,Math.max(0,(m-9)/16));if(m<9)black++}
  if(black<n*.1)a.fill(1);
  const pre=Buffer.alloc(n*4);for(let i=0;i<n;i++){for(let k=0;k<3;k++)pre[i*4+k]=data[i*3+k]*(a[i]>.6?1:0);pre[i*4+3]=a[i]>.6?255:0}
  const out=Buffer.alloc(n*4),got=new Uint8Array(n);for(let i=0;i<n;i++)if(a[i]>.6){for(let k=0;k<3;k++)out[i*4+k]=data[i*3+k];got[i]=1}
  for(const s of[1.2,3,9,30,90]){const ch=[];for(let k=0;k<4;k++){const c=Buffer.alloc(n);for(let i=0;i<n;i++)c[i]=pre[i*4+k];ch.push(await sharp(c,{raw:{width:w,height:h,channels:1}}).blur(s).extractChannel(0).raw().toBuffer())}
    for(let i=0;i<n;i++)if(!got[i]&&ch[3][i]>10){for(let k=0;k<3;k++)out[i*4+k]=Math.min(255,ch[k][i]*255/ch[3][i]);got[i]=1}}
  for(let i=0;i<n;i++)out[i*4+3]=a[i]*255;
  return sharp(out,{raw:{width:w,height:h,channels:4}}).png().toBuffer();
}
