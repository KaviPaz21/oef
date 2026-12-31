// Ground and wall texture sets -> KTX2. usage: node tools/pack-textures.mjs <outDir> [part/of]
import {toKtx} from './ktx.mjs';import sharp from 'sharp';import fs from 'fs';import path from 'path';
const [out,part='0/1']=process.argv.slice(2);const [k,n]=part.split('/').map(Number);fs.mkdirSync(out,{recursive:true});
const S='/root/src/ph/';const G=2048,B=1024;
const set={gravelly_sand:G,coast_sand_01:G,dry_ground_rocks:G,rock_face_03:G,cliff_side:G,sandy_gravel_02:G,clay_plaster:B,patterned_clay_plaster:B,damaged_plaster:B,rough_plaster_broken:B,corrugated_iron_02:B,worn_corrugated_iron:B,green_metal_rust:512,rusty_metal_02:512,concrete_wall_008:B,concrete_floor_worn_001:B,worn_asphalt:B,wood_planks_grey:B,weathered_planks:512};
const dirs={};for(const r of fs.readdirSync(S))if(r.startsWith('polyhaven-textures'))for(const a of fs.readdirSync(S+r))if(set[a])dirs[a]=S+r+'/'+a;
const jobs=[];for(const a in set){const d=dirs[a],res=fs.readdirSync(d)[0],fl=fs.readdirSync(path.join(d,res),{recursive:true}).map(String);
  const pick=re=>{const f=fl.find(x=>re.test(x));return f&&path.join(d,res,f)};
  jobs.push([a,'c',pick(/diff.*jpg$/)],[a,'n',pick(/nor_gl.*(jpg|png)$/)],[a,'r',pick(/_arm.*jpg$/)||pick(/rough.*jpg$/)])}
for(const [i,[a,t,f]] of jobs.entries()){if(i%n!==k)continue;if(!f){console.error('MISSING',a,t);continue}
  const o=`${out}/${a}_${t}.ktx2`;if(fs.existsSync(o))continue;const s=set[a]===G&&t==='r'?1024:set[a];
  let im=sharp(f).resize(s,s);if(t==='r'&&!/arm/.test(f))im=im.toColourspace('srgb');
  if(set[a]===G&&t==='c'){/* pack height (from displacement) in alpha for height blending */
    const h=fl0(a);if(h){const hb=await sharp(h).resize(s,s).normalise().greyscale().extractChannel(0).raw().toBuffer();im=sharp(await im.removeAlpha().raw().toBuffer(),{raw:{width:s,height:s,channels:3}}).joinChannel(hb,{raw:{width:s,height:s,channels:1}})}}
  fs.writeFileSync(o,await toKtx(await im.png().toBuffer(),{srgb:t==='c',normal:t==='n',uastc:false}));process.stderr.write(`${a}_${t} ${(fs.statSync(o).size/1e6).toFixed(2)}\n`)}
function fl0(a){const d=dirs[a],res=fs.readdirSync(d)[0];const f=fs.readdirSync(path.join(d,res),{recursive:true}).map(String).find(x=>/disp.*(jpg|png)$/.test(x));return f&&path.join(d,res,f)}
