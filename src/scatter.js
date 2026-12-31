// Plants, stones and boulders: placed once from the terrain masks, drawn as instances with distance detail.
import * as THREE from 'three';
import {time,SUN_DIR} from './shading.js';
import {growTypes,plant,wet,POOL} from './green.js';
const CELL=32,N=1024/CELL;
export function rng(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296}}
// model, variants, per-lod distances, draw radius
const TYPES={
  grass:{k:'plant',v:['grass/a','grass/c','grass/d'],d:[5,12,25],thin:.42,far:52,fade:1},
  scrub:{k:'plant',v:['scrub/a','scrub/b','scrub/c','scrub/d'],d:[9,24,44],thin:.3,far:150},
  bush:{k:'plant',v:['bush_a','bush_b','bush_c/a','bush_c/d'],d:[11,34,62],thin:.24,far:380},
  tree:{k:'plant',v:['tree_a','tree_b'],d:[16,52,100],thin:.24,far:900},
  pebble:{k:'rock',v:['rocks_s/a','rocks_s/b','rocks_s/c','rocks_s/d'],d:[7],far:46},
  rock:{k:'rock',v:['rocks_m/a','rocks_m/b'],d:[9,30],far:150},
  slab:{k:'rock',v:['stones'],d:[14,45],far:170},
  boulder:{k:'rock',v:['boulder_a','boulder_b','boulder_c'],d:[22,75],far:800},
  cliff:{k:'rock',v:['cliff_a','cliff_b'],d:[45,150],far:1200},
  wood:{k:'rock',v:['branch/a','branch/b','trunk'],d:[12],far:110},
};
// far plants: keep a share of the leaf cards and enlarge them so the crown stays as full
function thin(geo,keep,seed){const r=rng(seed),ix=geo.index.array,P=geo.attributes.position,n=P.count,pr=new Int32Array(n);for(let i=0;i<n;i++)pr[i]=i;const f=x=>{while(pr[x]!==x)x=pr[x]=pr[pr[x]];return x};for(let i=0;i<ix.length;i+=3){pr[f(ix[i])]=f(ix[i+1]);pr[f(ix[i+1])]=f(ix[i+2])}
  const c=new Map();for(let i=0;i<n;i++){const k=f(i);let q=c.get(k);if(!q)c.set(k,q={x:0,y:0,z:0,n:0,on:r()<keep});q.x+=P.getX(i);q.y+=P.getY(i);q.z+=P.getZ(i);q.n++}const g=geo.clone(),a=g.attributes.position,s=Math.min(2,.92/Math.sqrt(keep));for(let i=0;i<n;i++){const q=c.get(f(i));a.setXYZ(i,q.x/q.n+(P.getX(i)-q.x/q.n)*s,q.y/q.n+(P.getY(i)-q.y/q.n)*s,q.z/q.n+(P.getZ(i)-q.z/q.n)*s)}const o=[];for(let i=0;i<ix.length;i+=3)if(c.get(f(ix[i])).on)o.push(ix[i],ix[i+1],ix[i+2]);g.setIndex(o);return g}
// an instanced detail level only needs drawing into the shadow maps that cover its distance
export function shadowRange(im,csm,near,far,pad){im.onBeforeShadow=(r,o,c,sc)=>{const i=csm.lights.findIndex(l=>l.shadow.camera===sc);if(i<0)return;const F=Math.min(csm.camera.far,csm.maxFar),a=(i?csm.breaks[i-1]:0)*F,b=csm.breaks[i]*F;o.userData.keep=o.count;if(near-pad>b||far+pad<a)o.count=0};im.onAfterShadow=(r,o)=>{if(o.userData.keep!==undefined){o.count=o.userData.keep;o.userData.keep=undefined}}}
export class Scatter{
  constructor(scene,assets,shading,terrain,q,keepOut){
    this.q=q;this.scene=scene;this.types={};this.last=new THREE.Vector3(1e9,0,0);this.lastDir=new THREE.Vector3();this.solids=[];
    this.fr=new THREE.Frustum();this.pm=new THREE.Matrix4();
    for(const[name,t]of Object.entries({...TYPES,...growTypes()})){
      const T=this.types[name]={name,...t,vars:t.geo?t.geo.map(L=>({lods:L.map(l=>l.map(p=>({geo:p.geo,mat:this.material(p.mat,t.k,shading,name)}))),cells:Array.from({length:N*N},()=>null),box:L[0][0].geo.boundingBox})):t.v.map(v=>{const[m,x='']=v.split('/');const lods=assets.lods(m,x).map(parts=>parts.map(p=>({geo:p.geo,mat:this.material(p.mat,t.k,shading,name)})));if(t.thin){const l=lods[lods.length-1];lods.push(l.map((p,i)=>({geo:/bark|trunk|branch|stem/i.test(p.mat.name)&&!p.mat.alphaTest?p.geo:thin(p.geo,t.thin,31+i),mat:p.mat})))}return{lods,cells:Array.from({length:N*N},()=>null),box:lods[0][0].geo.boundingBox}})};
      for(const v of T.vars)v.meshes=v.lods.map((parts,li)=>parts.map(p=>{const im=new THREE.InstancedMesh(p.geo,p.mat,1);im.count=0;im.frustumCulled=false;im.receiveShadow=true;im.castShadow=!['pebble','grass','turf','crop'].includes(name)&&(li<(name==='scrub'?1:2)||name==='cliff'||name==='boulder');im.matrixAutoUpdate=false;im.visible=false;if(im.castShadow)shadowRange(im,shading.csm,li?t.d[li-1]*q.lod:0,li<t.d.length?t.d[li]*q.lod:1e9,name==='tree'||name==='palm'||name==='cliff'||name==='boulder'?18:6);scene.add(im);return im}));
      for(const v of T.vars)for(const ms of v.meshes)for(const im of ms)im.instanceMatrix=ms[0].instanceMatrix; // parts of one plant share their positions
    }
    this.place(terrain,keepOut);
  }
  material(src,kind,shading,name){
    this.cache??=new Map();const key=src.uuid+kind+(name==='grass'?1:0);if(this.cache.has(key))return this.cache.get(key);
    if(kind==='grown')return this.grown(src,key,shading);
    const m=src.clone();m.metalness=0;m.metalnessMap=null;m.envMapIntensity=1;
    if(kind==='plant'){
      m.side=THREE.DoubleSide;m.transparent=false;m.depthWrite=true;const leafy=/lea|twig|grass|shrub|didelta/i.test(src.name)||src.alphaTest>0||src.transparent;if(leafy)m.alphaTest=.42;m.alphaToCoverage=false;
      m.userData.key='plant'+leafy+(name==='grass');m.color.setRGB(...(name==='grass'?[3.1,2.7,1.9]:name==='tree'?[1.45,1.4,1.1]:name==='scrub'?[2.5,2.3,1.75]:[1.7,1.55,1.2]));
      shading.use(m,s=>{s.uniforms.uT=time;
        s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float uT;').replace('#include <begin_vertex>',`#include <begin_vertex>
#ifdef USE_INSTANCING
{vec3 b=instanceMatrix[3].xyz;float hh=max(transformed.y,0.);float g=sin(uT*.9+b.x*.08+b.z*.05)*.5+.5;float w=(sin(uT*2.1+b.x*.7+b.z*.9+transformed.x*2.)*.6+sin(uT*4.7+b.x+transformed.y*3.+transformed.z*4.)*.4)*(.25+g);transformed.xz+=vec2(.9,.45)*w*${name==='grass'?'.16*hh':'.018*min(hh,2.5)'};}
#endif`);
        s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
{vec3 L=normalize((viewMatrix*vec4(${SUN_DIR.toArray().map(x=>x.toFixed(4)).join(',')},0.)).xyz);vec3 V=normalize(vViewPosition);float t=pow(max(dot(-V,L),0.),3.)*.55+max(dot(-normal,L),0.)*.35;float sh=clamp(dot(reflectedLight.directDiffuse,vec3(1.))*2.+.35,0.,1.);reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.,.82,.5)*t*sh*${leafy?'1.1':'0.'};}`)
        
        .replace('#include <map_fragment>',`#include <map_fragment>
{float l=dot(diffuseColor.rgb,vec3(.3,.59,.11));${name==='grass'?'diffuseColor.rgb=vec3(.62,.49,.27)*(.45+min(l,1.)*.9);':name==='scrub'?'diffuseColor.rgb=mix(vec3(.42,.35,.21)*(.35+min(l,1.)),diffuseColor.rgb,.35);':'diffuseColor.rgb=mix(vec3(l)*vec3(1.08,1.02,.80),diffuseColor.rgb,.62);'}}`)
        .replace('#include <opaque_fragment>','outgoingLight*=mix(.62,1.,smoothstep(0.,.35,vHt));\n#include <opaque_fragment>').replace('#include <common>','#include <common>\nvarying float vHt;');
        s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying float vHt;').replace('#include <project_vertex>','vHt=position.y;\n#include <project_vertex>')});
    }else{
      m.userData.key='rock'+(name==='cliff'?2:name==='wood'?0:1);const dust=name==='wood'?0.:name==='cliff'?.9:.75;
      if(name!=='wood')m.color.setRGB(1.10,.98,.84);
      shading.use(m,s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vRW;varying vec3 vRN;varying float vRy;').replace('#include <project_vertex>',`#include <project_vertex>
{vec4 q=vec4(transformed,1.);vec3 nn=objectNormal;
#ifdef USE_INSTANCING
q=instanceMatrix*q;nn=mat3(instanceMatrix)*nn;
#endif
vRW=(modelMatrix*q).xyz;vRN=normalize(nn);vRy=position.y;}`);
        s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vRW;varying vec3 vRN;varying float vRy;float rh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float rn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(rh(i),rh(i+vec2(1,0)),f.x),mix(rh(i+vec2(0,1)),rh(i+1.),f.x),f.y);}')
        .replace('#include <map_fragment>',`#include <map_fragment>
{float nn=rn(vRW.xz*2.3)*.6+rn(vRW.xz*9.)*.4;float up=smoothstep(.45,.95,normalize(vRN).y+(nn-.5)*.5)*${dust.toFixed(2)};float ft=(1.-smoothstep(0.,.35,vRy+(nn-.5)*.2))*.7;vec3 sand=vec3(.42,.315,.205)*(.85+.3*nn);
float l=dot(diffuseColor.rgb,vec3(.3,.59,.11));diffuseColor.rgb=mix(vec3(l),diffuseColor.rgb,.85);diffuseColor.rgb=mix(diffuseColor.rgb,sand,clamp(max(up*.62,ft*${dust>0?'1.':'.5'}),0.,1.));}`)});
    }
    this.cache.set(key,m);return m;
  }
  // code-grown plants: wind, light through the leaf, darker towards the root
  grown(src,key,shading){const m=src.clone(),bark=!/leaf|turf/.test(src.name),turf=/turf/.test(src.name);m.envMapIntensity=1;m.userData.key='grown'+src.name;
    shading.use(m,s=>{s.uniforms.uT=time;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float uT;varying float vHt;').replace('#include <begin_vertex>',`#include <begin_vertex>
vHt=position.y;
#ifdef USE_INSTANCING
{vec3 b=instanceMatrix[3].xyz;float hh=max(transformed.y,0.);float g=sin(uT*.9+b.x*.08+b.z*.05)*.5+.5;float ph=b.x*.7+b.z*.9;float w=(sin(uT*1.7+ph)*.6+sin(uT*3.9+ph+transformed.x*1.3+transformed.z*1.7)*.4)*(.3+g);float k=${turf?'.30*hh':'hh<3.?.045*hh*hh/(1.+hh*.4):.006*hh*hh/(1.+hh*.16)'};transformed.xz+=vec2(.9,.45)*w*k;${bark?'':'transformed.y+=sin(uT*5.1+ph+transformed.x*3.+transformed.z*2.6)*.018*g*smoothstep(.3,3.,hh);'}}
#endif`);
      if(!bark)s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
{vec3 L=normalize((viewMatrix*vec4(${SUN_DIR.toArray().map(x=>x.toFixed(4)).join(',')},0.)).xyz);vec3 V=normalize(vViewPosition);float t=pow(max(dot(-V,L),0.),3.)*.9+max(dot(-normal,L),0.)*.55;float sh=clamp(dot(reflectedLight.directDiffuse,vec3(1.))*2.+.3,0.,1.);reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.05,.98,.5)*t*sh*1.25;}`);
      s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float vHt;').replace('#include <opaque_fragment>',`outgoingLight*=mix(${turf?'.5,1.,smoothstep(0.,.13,vHt)':'.6,1.,smoothstep(0.,.5,vHt)'});\n#include <opaque_fragment>`)});
    this.cache.set(key,m);return m}
  place(T,keepOut){
    const r=rng(9917),up=new THREE.Vector3(0,1,0),n=new THREE.Vector3(),q=new THREE.Quaternion(),q2=new THREE.Quaternion(),p=new THREE.Vector3(),s=new THREE.Vector3(),m=new THREE.Matrix4();let grassCells=[];
    const put=(name,vi,x,z,sc,tilt,sink=0,yaw=r()*6.283,own)=>{const t=this.types[name],v=t.vars[vi];T.normal(x,z,n);n.lerp(up,1-tilt).normalize();q.setFromUnitVectors(up,n);q2.setFromAxisAngle(up,yaw);q.multiply(q2);p.set(x,T.height(x,z)-sink*sc,z);s.set(sc*(.92+r()*.16),sc*(.88+r()*.24),sc*(.92+r()*.16));m.compose(p,q,s);if(!own&&Math.hypot(x-POOL.x,z-POOL.z)<POOL.r+(name==='boulder'||name==='tree'||name==='cliff'?9:1.5))return;
      const ci=Math.min(N-1,Math.max(0,(x+512)/CELL|0))+N*Math.min(N-1,Math.max(0,(z+512)/CELL|0));(v.cells[ci]??=[]).push(...m.elements);
      if(name==='boulder'||name==='cliff'||name==='tree'||name==='palm')this.solids.push({kind:name==='palm'?'tree':name,geo:v.lods[Math.min(name==='tree'?0:2,v.lods.length-1)][0].geo,m:m.clone(),x,z,sc});};
    const G=this.q.plants,rd=()=>r()*1010-505;
    const free=(x,z,pad)=>!keepOut(x,z,pad);
    const veg=(x,z)=>T.mask(1,2,x,z),road=(x,z)=>T.mask(0,0,x,z),rock=(x,z)=>T.mask(0,2,x,z),grav=(x,z)=>T.mask(0,1,x,z);
    for(let i=0;i<30000*G;i++){const x=rd(),z=rd(),v=veg(x,z);if(r()<v*v*1.1&&road(x,z)<.2&&free(x,z,.6)){const c=1+(r()*3|0);for(let k=0;k<c;k++)put('scrub',r()*4|0,x+(r()-.5)*2.6,z+(r()-.5)*2.6,.8+r()*1.1,.4,.02)}}
    for(let i=0;i<15000*G;i++){const x=rd(),z=rd(),v=veg(x,z);if(r()<v*v*.5&&road(x,z)<.1&&free(x,z,1.6)){const k=r();put('bush',k<.3?0:k<.6?1:k<.75?2:3,x,z,.7+r()*.6,.15,.04)}}
    for(let i=0;i<4200;i++){const x=rd(),z=rd(),v=veg(x,z);if(v>.5&&r()<.17&&road(x,z)<.05&&free(x,z,5))put('tree',r()<.45?0:1,x,z,.8+r()*.55,0,.05)}
    for(let i=0;i<60000*G;i++){const x=rd(),z=rd();if(r()<grav(x,z)*.75*(1-road(x,z)*.6)&&free(x,z,.3))put('pebble',r()*4|0,x,z,.5+r()*1.2,1,.03)}
    for(let i=0;i<8000*G;i++){const x=rd(),z=rd();if(r()<grav(x,z)*.42*(1-road(x,z))&&free(x,z,.5))put('rock',r()*2|0,x,z,.6+r()*r()*2.2,.8,.05)}
    for(let i=0;i<1500;i++){const x=rd(),z=rd();if(r()<grav(x,z)*.25&&road(x,z)<.05&&free(x,z,3)&&T.slope(x,z)<.35)put('slab',0,x,z,.7+r()*.6,1,.12)}
    for(let i=0;i<3400;i++){const x=rd(),z=rd(),k=grav(x,z);if(r()<k*k*.30&&road(x,z)<.02&&free(x,z,3.5)){const g=1+(r()*r()*4|0);for(let j=0;j<g;j++){const x2=x+(r()-.5)*5*(j>0),z2=z+(r()-.5)*5*(j>0);if(road(x2,z2)<.02&&free(x2,z2,2.6))put('boulder',r()*3|0,x2,z2,(j?.45:.8)+r()*r()*(j?.6:1.7),.55,.14)}}}
    for(let i=0;i<2600;i++){const x=rd(),z=rd();const sl=T.slope(x,z);if(sl>.62&&sl<1.5&&r()<.11&&road(x,z)<.01&&free(x,z,14)){T.normal(x,z,n);const yaw=Math.atan2(n.x,n.z)+Math.PI+(r()-.5)*.5;put('cliff',r()<.55?0:1,x,z,.5+r()*.6,.12,1.0,yaw)}}
    for(let i=0;i<500*G;i++){const x=rd(),z=rd();if(veg(x,z)>.35&&r()<.4&&free(x,z,1.5)&&road(x,z)<.1)put('wood',r()<.45?0:r()<.8?1:2,x,z,.7+r()*.6,1,.0)}
    {const r2=rng(77);plant((n,vi,x,z,sc,tilt,sink=0)=>put(n,vi,x,z,sc,tilt,sink,r2()*6.283,true),T,G,free)}
    for(const t of Object.values(this.types))for(const v of t.vars)v.cells=v.cells.map(c=>c&&new Float32Array(c));
    this.grassAt=(ci)=>{ // tufts are generated the first time a cell comes near
      const g=this.types.grass;const cx=(ci%N)*CELL-512,cz=(ci/N|0)*CELL-512,R=rng(ci*7919+13);const lists=g.vars.map(()=>[]);const cnt=CELL*CELL*2.6*this.q.grass;
      for(let i=0;i<cnt;i++){const x=cx+R()*CELL,z=cz+R()*CELL,v=veg(x,z),cl=.5+.5*Math.sin(x*.33+Math.sin(z*.21)*2.)*Math.cos(z*.29+x*.07);if(R()>v*v*2.0*cl*cl+.03||road(x,z)>.45||rock(x,z)>.5||keepOut(x,z,.2))continue;
        const vi=(z=>z<.55?0:z<.82?1:2)(R());T.normal(x,z,n);n.lerp(up,.5).normalize();q.setFromUnitVectors(up,n);q2.setFromAxisAngle(up,R()*6.283);q.multiply(q2);const sc=1.1+R()*1.3;m.compose(p.set(x,T.height(x,z)-.015,z),q,s.set(sc,sc*(.8+R()*.5),sc));lists[vi].push(...m.elements)}
      g.vars.forEach((v,i)=>v.cells[ci]=new Float32Array(lists[i]))};
    this.turfAt=ci=>{const g=this.types.turf,cx=(ci%N)*CELL-512,cz=(ci/N|0)*CELL-512,R=rng(ci*6101+5),lists=g.vars.map(()=>[]);const cnt=CELL*CELL*15*Math.min(1.2,this.q.grass);if(Math.max(wet(cx+16,cz+16),wet(cx,cz),wet(cx+32,cz),wet(cx,cz+32),wet(cx+32,cz+32),wet(cx+16,cz),wet(cx+16,cz+32),wet(cx,cz+16),wet(cx+32,cz+16))>0)
      for(let i=0;i<cnt;i++){const x=cx+R()*CELL,z=cz+R()*CELL,k=R(),w=wet(x,z);if(!w)continue;const cl=.5+.5*Math.sin(x*.55+Math.sin(z*.43)*2.2)*Math.cos(z*.61+x*.13);if(k>w*1.15*(.25+cl)||road(x,z)>.62&&k>.12||Math.hypot(x-POOL.x,z-POOL.z)<POOL.r-.5)continue;T.normal(x,z,n);n.lerp(up,.4).normalize();q.setFromUnitVectors(up,n);q2.setFromAxisAngle(up,R()*6.283);q.multiply(q2);const sc=.7+R()*.7+w*.3;m.compose(p.set(x,T.height(x,z)-.01,z),q,s.set(sc,sc*(.7+R()*.6),sc));lists[R()*3|0].push(...m.elements)}
      g.vars.forEach((v,i)=>v.cells[ci]=new Float32Array(lists[i]))};
    this.grassDone=new Uint8Array(N*N);this.turfDone=new Uint8Array(N*N);
  }
  update(cam,force){
    const p=cam.position;cam.getWorldDirection(this._d??=new THREE.Vector3());
    if(!force&&p.distanceToSquared(this.last)<2.2&&this._d.dot(this.lastDir)>.985)return;
    this.last.copy(p);this.lastDir.copy(this._d);
    // slightly widened view so nothing pops at the edge between refreshes
    const c2=this._c??=new THREE.PerspectiveCamera();c2.copy(cam,false);c2.fov=Math.min(cam.fov+24,130);c2.aspect=Math.max(cam.aspect,1);c2.updateProjectionMatrix();c2.updateMatrixWorld(true);c2.matrixWorldInverse.copy(c2.matrixWorld).invert();this.fr.setFromProjectionMatrix(this.pm.multiplyMatrices(c2.projectionMatrix,c2.matrixWorldInverse));
    const sph=this._s??=new THREE.Sphere();
    const k=this.q.lod;
    for(const t of Object.values(this.types)){
      const far=Math.min(t.far*(t.name==='grass'||t.name==='turf'?Math.sqrt(this.q.lod):Math.max(.7,k)),1400);const x0=Math.max(0,(p.x-far+512)/CELL|0),x1=Math.min(N-1,(p.x+far+512)/CELL|0),z0=Math.max(0,(p.z-far+512)/CELL|0),z1=Math.min(N-1,(p.z+far+512)/CELL|0);
      const pick=[];
      for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){const cx=x*CELL-512+16,cz=z*CELL-512+16,dx=Math.max(Math.abs(p.x-cx)-16,0),dz=Math.max(Math.abs(p.z-cz)-16,0),d=Math.hypot(dx,dz);if(d>far)continue;const ci=z*N+x;
        if(t.name==='grass'&&!this.grassDone[ci]){this.grassAt(ci);this.grassDone[ci]=1}if(t.name==='turf'&&!this.turfDone[ci]){this.turfAt(ci);this.turfDone[ci]=1}
        if(d>34){sph.center.set(cx,p.y,cz);sph.radius=t.name==='cliff'?55:46;if(!this.fr.intersectsSphere(sph))continue}
        pick.push(ci,d)}
      for(const v of t.vars){const L=v.lods.length,cnt=new Array(L).fill(0),near=[];
        // cells close by are sorted per plant, the rest per cell
        for(let i=0;i<pick.length;i+=2){const a=v.cells[pick[i]];if(!a||!a.length)continue;if(pick[i+1]<t.d[t.d.length-1]*k){for(let j=0;j<a.length;j+=16){const d=Math.hypot(a[j+12]-p.x,a[j+13]-p.y,a[j+14]-p.z);let l=0;while(l<L-1&&d>t.d[l]*k)l++;cnt[l]+=16;near.push(l)}}else{let l=0;while(l<L-1&&pick[i+1]>t.d[l]*k)l++;cnt[l]+=a.length}}
        const buf=cnt.map((c,l)=>this.ensure(v,l,c/16)),w=new Array(L).fill(0);let ni=0;
        for(let i=0;i<pick.length;i+=2){const a=v.cells[pick[i]];if(!a||!a.length)continue;if(pick[i+1]<t.d[t.d.length-1]*k){for(let j=0;j<a.length;j+=16){const l=near[ni++],b=buf[l];let o=w[l];for(let e=0;e<16;e++)b[o+e]=a[j+e];w[l]=o+16}}else{let l=0;while(l<L-1&&pick[i+1]>t.d[l]*k)l++;buf[l].set(a,w[l]);w[l]+=a.length}}
        for(let l=0;l<L;l++)for(const im of v.meshes[l]){im.count=cnt[l]/16;im.visible=im.count>0;if(im.visible){im.instanceMatrix.clearUpdateRanges();im.instanceMatrix.addUpdateRange(0,cnt[l]);im.instanceMatrix.needsUpdate=true}}
      }
    }
  }
  ensure(v,l,count){const ms=v.meshes[l];let a=ms[0].instanceMatrix;if(a.count<count){const b=new THREE.InstancedBufferAttribute(new Float32Array(Math.ceil(count*1.4+32)*16),16);b.setUsage(THREE.DynamicDrawUsage);for(const m of ms){m.instanceMatrix.dispose?.();m.dispatchEvent({type:'dispose'});m.instanceMatrix=b}a=b}return a.array}
}
