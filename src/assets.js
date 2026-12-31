// Loads the packed models, ground textures and sounds, and reports progress.
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {KTX2Loader} from 'three/examples/jsm/loaders/KTX2Loader.js';
import {HDRLoader} from 'three/examples/jsm/loaders/HDRLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
export const BASE=import.meta.env.BASE_URL+'a/';
export const MODELS=['boulder_a','boulder_b','boulder_c','rocks_m','cliff_a','cliff_b','rocks_s','stones','tree_a','tree_b','bush_a','bush_b','bush_c','scrub','grass','branch','trunk','barrier_a','barrier_b','fence','fence_post','pole_a','pole_b','shutter','barrel_a','barrel_b','jerrycan','cement','box','propane','ammo','crate_mil','crate_long','crate_wood','generator','powerbox','seclight','car','tyre','binoculars','radio','camera','desk','chair','shelves','table','clipboard','cctv','ladder','aircon','walllamp','toolchest','handtruck','trashbag','basket','pot','pistol','container','container_b','sandbag','jeep','van','plane','carbine','ak','guard_a','guard_b','guard_c','guard_d','officer','contact','civ_a','civ_b','anims'];
export const SURFACES=['clay_plaster','patterned_clay_plaster','damaged_plaster','rough_plaster_broken','corrugated_iron_02','worn_corrugated_iron','green_metal_rust','rusty_metal_02','concrete_wall_008','concrete_floor_worn_001','worn_asphalt','wood_planks_grey','weathered_planks'];
export const GROUND=['gravelly_sand','coast_sand_01','dry_ground_rocks','rock_face_03','cliff_side','sandy_gravel_02'];
export class Assets{
  constructor(renderer,q){
    this.q=q;this.renderer=renderer;this.models={};this.surf={};this.ground={};
    this.ktx=new KTX2Loader().setTranscoderPath(BASE).detectSupport(renderer);
    this.gltf=new GLTFLoader().setKTX2Loader(this.ktx).setMeshoptDecoder(MeshoptDecoder);
    this.maxAniso=Math.min(q.aniso,renderer.capabilities.getMaxAnisotropy());
  }
  async load(onProgress){
    let done=0;const jobs=[];const total=MODELS.length+SURFACES.length+GROUND.length+4;const tick=x=>{done++;onProgress?.(done/total);return x};
    const pool=lim(8);
    for(const n of MODELS)jobs.push(pool(()=>this.gltf.loadAsync(BASE+'m/'+n+'.glb')).then(g=>{this.models[n]=g;this.prep(g)}).then(tick));
    const tex=async(n,k)=>{const t=await pool(()=>this.ktx.loadAsync(`${BASE}t/${n}_${k}.ktx2`));t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=this.maxAniso;t.colorSpace=k==='c'?THREE.SRGBColorSpace:THREE.NoColorSpace;t.minFilter=THREE.LinearMipmapLinearFilter;t.needsUpdate=true;return t};
    for(const n of SURFACES)jobs.push(Promise.all(['c','n','r'].map(k=>tex(n,k))).then(([c,nn,r])=>{this.surf[n]={c,n:nn,r}}).then(tick));
    for(const n of GROUND)jobs.push(Promise.all(['c','n','r'].map(k=>tex(n,k))).then(([c,nn,r])=>{this.ground[n]={c,n:nn,r}}).then(tick));
    const W=BASE+'w/';
    jobs.push(fetch(W+'meta.json').then(r=>r.json()).then(async m=>{this.meta=m;[this.h,this.hf]=await Promise.all([grid(W+'h.bin',m.n,m.min,m.sc),grid(W+'f.bin',m.fn,m.fmin,m.fsc)])}).then(tick));
    jobs.push(Promise.all(['ma','mb','fn','fa'].map(async k=>{const b=await createImageBitmap(await(await fetch(W+k+'.png')).blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'});const t=new THREE.Texture(b);t.flipY=false;t.colorSpace=THREE.NoColorSpace;t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;t.anisotropy=4;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.needsUpdate=true;this[k]=t;if(k==='ma'||k==='mb')this[k+'px']=pixels(b)})).then(tick));
    jobs.push(new HDRLoader().loadAsync(W+'sky.hdr').then(t=>{t.mapping=THREE.EquirectangularReflectionMapping;t.wrapS=THREE.RepeatWrapping;this.sky=t}).then(tick));
    jobs.push(document.fonts?.ready.then(tick)??Promise.resolve(tick()));
    await Promise.all(jobs);
    for(const k of['c','n','r'])this['ground_'+k]=stack(GROUND.map(n=>this.ground[n][k]),this.maxAniso);
    for(const n of GROUND)for(const k of['c','n','r'])this.ground[n][k].dispose();
  }
  prep(g){g.scene.updateMatrixWorld(true);g.scene.traverse(o=>{if(!o.isMesh)return;for(const m of[o.material]){if(m.transmission>0){m.transmission=0;m.transparent=true;m.opacity=.35;m.depthWrite=false;m.roughness=Math.min(m.roughness,.15)} // three.js draws the whole scene twice for real transmission
    for(const k of['map','normalMap','roughnessMap'])if(m[k])m[k].anisotropy=Math.min(4,this.maxAniso)}})}
  // plain (un-quantised, transform baked) geometry + material pairs for one named node
  parts(model,node){
    const g=this.models[model].scene,out=[];const root=node?g.getObjectByName(node):g;if(!root)throw new Error('no node '+model+'/'+node);
    root.traverse(o=>{if(o.isMesh)out.push({geo:bake(o),mat:o.material})});return out;
  }
  lods(model,variant=''){const r=[];const g=this.models[model].scene;for(let i=0;i<4;i++){const n=`${model}${variant?'_'+variant:''}_L${i}`;if(!g.getObjectByName(n))break;r.push(this.parts(model,n))}if(!r.length)throw new Error('no lods '+model+variant);return r}
}
export function bake(mesh){
  const s=mesh.geometry,g=new THREE.BufferGeometry();
  for(const k of['position','normal','uv','color']){const a=s.attributes[k];if(!a)continue;const f=new Float32Array(a.count*(k==='color'?3:a.itemSize)),n=k==='color'?3:a.itemSize;for(let i=0;i<a.count;i++)for(let j=0;j<n;j++)f[i*n+j]=a.getComponent(i,j);g.setAttribute(k,new THREE.BufferAttribute(f,n))}
  if(s.index)g.setIndex(new THREE.BufferAttribute(new Uint32Array(s.index.array),1));
  if(mesh.material.map&&mesh.material.map.matrix&&!mesh.material.map.matrixAutoUpdate){}
  g.applyMatrix4(mesh.matrixWorld);g.computeBoundingSphere();g.computeBoundingBox();return g;
}
function lim(n){let a=0;const q=[];const run=()=>{while(a<n&&q.length){a++;const[f,r,j]=q.shift();f().then(r,j).finally(()=>{a--;run()})}};return f=>new Promise((r,j)=>{q.push([f,r,j]);run()})}
async function gunzip(u){const r=await fetch(u);if(!r.ok)throw new Error(u);const b=new Uint8Array(await r.arrayBuffer());if(b[0]!==0x1f||b[1]!==0x8b)return b;return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())}
async function grid(u,n,min,sc){const b=await gunzip(u),N=n*n,o=new Float32Array(N);let first=0;for(let y=0;y<n;y++){let acc=0;for(let x=0;x<n;x++){const i=y*n+x,z=b[i]|(b[i+N]<<8),d=(z>>1)^-(z&1);if(x===0){first+=d;acc=first}else acc+=d;o[i]=acc*sc+min}}return o}
function pixels(b){const c=new OffscreenCanvas(b.width,b.height),x=c.getContext('2d',{willReadFrequently:true});x.drawImage(b,0,0);return{w:b.width,h:b.height,d:x.getImageData(0,0,b.width,b.height).data}}
// joins equally sized compressed textures into one array texture
function stack(ts,aniso){
  const a=ts[0],mips=a.mipmaps.map((m,i)=>{const len=m.data.byteLength,d=new Uint8Array(len*ts.length);ts.forEach((t,k)=>d.set(new Uint8Array(t.mipmaps[i].data.buffer,t.mipmaps[i].data.byteOffset,len),k*len));return{data:d,width:m.width,height:m.height}});
  const t=new THREE.CompressedArrayTexture(mips,a.image.width,a.image.height,ts.length,a.format,a.type);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.anisotropy=aniso;t.colorSpace=a.colorSpace;t.needsUpdate=true;return t;
}
