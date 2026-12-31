// Surfaces and shapes made by code: tiling colour, relief and roughness maps computed from height functions, and mesh helpers.
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {rng} from './scatter.js';
const hsh=(x,y,s)=>{let h=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(s,2147483647)|0;h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967296};
const sm=t=>t*t*(3-2*t),mix=(a,b,t)=>a+(b-a)*t,cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),step=(a,b,x)=>sm(cl((x-a)/(b-a)));
// value noise that repeats every p cells, and a few octaves of it
const vn=(x,y,p,s)=>{const i=Math.floor(x),j=Math.floor(y),u=sm(x-i),v=sm(y-j),w=a=>((a%p)+p)%p;return mix(mix(hsh(w(i),w(j),s),hsh(w(i+1),w(j),s),u),mix(hsh(w(i),w(j+1),s),hsh(w(i+1),w(j+1),s),u),v)};
export const fbm=(u,v,p,s=1,o=4)=>{let a=.5,r=0,n=0;for(let k=0;k<o;k++){r+=a*vn(u*p,v*p,p,s+k*7);n+=a;a*=.5;p*=2}return r/n};
// f(u,v) returns {h height 0..1, c [r,g,b] 0..1 sRGB, r roughness, a alpha}
export function surface(size,f,{bump=2,alpha=false}={}){
  const H=new Float32Array(size*size),c=new Uint8Array(size*size*4),n=new Uint8Array(size*size*4),r=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){const i=y*size+x,s=f((x+.5)/size,(y+.5)/size,x,y);H[i]=s.h;for(let k=0;k<3;k++)c[i*4+k]=cl(s.c[k])*255;c[i*4+3]=alpha?cl(s.a??1)*255:255;r[i*4]=255;r[i*4+1]=cl(s.r??.9)*255;r[i*4+2]=0;r[i*4+3]=255}
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){const w=a=>(a+size)%size,i=y*size+x;const dx=(H[y*size+w(x-1)]-H[y*size+w(x+1)])*bump*size/64,dy=(H[w(y-1)*size+x]-H[w(y+1)*size+x])*bump*size/64,l=1/Math.hypot(dx,dy,1);n[i*4]=(dx*l*.5+.5)*255;n[i*4+1]=(dy*l*.5+.5)*255;n[i*4+2]=(l*.5+.5)*255;n[i*4+3]=255}
  const t=(d,cs)=>{const x=new THREE.DataTexture(d,size,size,THREE.RGBAFormat);x.wrapS=x.wrapT=THREE.RepeatWrapping;x.magFilter=THREE.LinearFilter;x.minFilter=THREE.LinearMipmapLinearFilter;x.generateMipmaps=true;x.anisotropy=8;if(cs)x.colorSpace=THREE.SRGBColorSpace;x.needsUpdate=true;return x};
  return{map:t(c,true),normalMap:t(n),roughnessMap:t(r)}}
const C=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t)),shade=(c,k)=>c.map(v=>v*k);
const LIB={
  // date palm trunk: rows of cut leaf bases
  palmbark:()=>surface(256,(u,v)=>{const rows=8,cols=6,y=v*rows,j=Math.floor(y),x=u*cols+(j%2)*.5,fx=x-Math.floor(x)-.5,fy=y-j;const w=.46-.30*fy;const e=Math.abs(fx)/w,inn=1-step(.75,1.05,e);const g=fbm(u,v,24,5,3),st=fbm(u*1,v,8,9,2),id=hsh(Math.floor(x)%cols,j,3);const h=inn*(.35+.65*fy)*(.85+.15*g)+.1*g;const c=C([.20,.145,.095],C([.52,.41,.28],[.40,.33,.25],id),inn*(.35+.65*fy));return{h,c:shade(c,.72+.45*g*st*2),r:.93}},{bump:2.6}),
  // coarse woven cloth
  weave:()=>surface(256,(u,v)=>{const n=48,x=u*n,y=v*n,o=(Math.floor(x)+Math.floor(y))%2;const a=Math.sin((x%1)*Math.PI),b=Math.sin((y%1)*Math.PI),h=o?a*.8+.2*b:b*.8+.2*a;const f=fbm(u,v,6,11,4),k=.70+.22*h+.26*(f-.5);return{h:h*.8+f*.2,c:[k,k,k],r:.95}},{bump:.9}),
  // heavy nylon webbing
  nylon:()=>surface(128,(u,v)=>{const n=32,x=u*n,y=v*n,h=.5+.5*Math.sin((x+Math.floor(y)*.5)*Math.PI*2)*Math.sin((y%1)*Math.PI);const f=fbm(u,v,8,21,3),k=.66+.2*h+.3*(f-.5);return{h,c:[k,k*.99,k*.96],r:.82}},{bump:.7}),
  // checked headscarf
  scarf:()=>surface(256,(u,v)=>{const n=16,x=u*n,y=v*n,fx=x%1,fy=y%1;const d=Math.min(Math.abs(fx-fy),Math.abs(fx+fy-1)),line=1-step(.07,.13,d),dot=1-step(.12,.17,Math.hypot(fx-.5,fy-.5));const t=.5+.5*Math.sin(u*256*Math.PI*.5)*Math.sin(v*256*Math.PI*.5),f=fbm(u,v,5,31,4);const c=C([.72,.66,.54],[.115,.11,.10],cl(line+dot));return{h:t*.4+f*.6,c:shade(c,.72+.42*f),r:.95}},{bump:.8}),
  // knotted wool rug
  rug:()=>surface(512,(u,v)=>{const A=[.36,.085,.06],B=[.085,.09,.15],D=[.66,.55,.38],E2=[.40,.25,.12];const mx=Math.abs(u-.5)*2,my=Math.abs(v-.5)*2,e=Math.max(mx,my),q=x=>Math.floor(x*96)/96;const qu=q(u),qv=q(v);const m1=Math.abs(qu-.5),m2=Math.abs(qv-.5);let c=A;if(e>.96)c=B;else if(e>.93)c=D;else if(e>.76){const s=(mx>my?qv:qu)*22,z=Math.abs((s%1)-.5)*2;const k=(e-.76)/.17;c=z<.55&&Math.abs(k-.5)<.33*(1-z)+.08?D:Math.abs(k-.5)>.44?E2:B}else{const d=m1+m2*.72;const r1=Math.abs(((d*13)%1)-.5);c=d<.085?D:d<.13?B:d<.16?D:d<.30?(r1<.13?E2:A):(r1<.1?D:C(A,B,.35));const sx=Math.abs(((qu*8)%1)-.5)+Math.abs(((qv*8)%1)-.5);if(d>.31&&sx<.16)c=sx<.07?D:B}
    const k=.5+.5*Math.sin(u*512*1.05)*Math.sin(v*512*1.05),f=fbm(u,v,7,41,4),worn=step(.60,.80,f);return{h:k*.6+f*.4,c:shade(C(c,[.42,.34,.25],worn*.5),.66+.42*f+.12*k),r:.97}},{bump:.5}),
  // broad awning stripes, sun-bleached
  stripe:()=>surface(256,(u,v)=>{const s=Math.floor(u*8)%2,f=fbm(u,v,5,51,4),t=.5+.5*Math.sin(u*256*Math.PI*.5)*Math.sin(v*256*Math.PI*.5);const c=s?[.93,.86,.70]:[.66,.33,.20];return{h:t*.5+f*.5,c:shade(c,.68+.5*f),r:.94}},{bump:.5}),
  // fired clay
  clay:()=>surface(128,(u,v)=>{const f=fbm(u,v,5,61,4),ring=.5+.5*Math.sin(v*Math.PI*2*18+f*2);return{h:f*.6+ring*.4,c:shade([.60,.36,.22],.68+.5*f),r:.88}},{bump:.7}),
  // rough-sawn timber
  timber:()=>surface(256,(u,v)=>{const w=fbm(u,v,4,71,3),g=fbm(u*1,v,3,72,2),k=.5+.5*Math.sin((u*16+w*1.8)*Math.PI*2),f=fbm(u,v,32,73,2);return{h:k*.35+f*.65,c:shade(C([.44,.33,.22],[.30,.225,.155],k),.62+.55*g+.25*(f-.5)),r:.9}},{bump:1.1}),
  // galvanised, ribbed tank skin with rust
  tank:()=>surface(256,(u,v)=>{const rib=.5+.5*Math.cos(v*Math.PI*2*10),f=fbm(u,v,5,81,5),run=fbm(u*1,v*.0,24,82,2)*step(.35,.75,f);const c=C([.55,.55,.52],[.33,.18,.09],cl(step(.55,.72,f)*.8+run*.35));return{h:rib*.8+f*.2,c:shade(c,.72+.35*f),r:mix(.48,.92,step(.5,.7,f))}},{bump:1.6}),
  // cut stone
  stone:()=>surface(256,(u,v)=>{const f=fbm(u,v,6,91,5),g=fbm(u,v,24,92,3);return{h:f*.7+g*.3,c:shade([.56,.47,.36],.5+.65*f+.2*(g-.5)),r:.95}},{bump:2.2}),
  // camouflage net: ragged leaves of cloth with holes
  net:()=>surface(256,(u,v)=>{const f=fbm(u,v,14,101,3),g=fbm(u,v,5,102,3),e=fbm(u,v,30,103,2);const a=f+.25*(e-.5)>.47?1:0;const lx=Math.min((u*24)%1,(v*24)%1);const c=C([.36,.32,.21],g>.52?[.25,.26,.16]:[.46,.38,.25],.8);return{h:f,c:shade(c,.65+.6*e),r:.95,a:a||lx<.09?1:0}},{bump:1.8,alpha:true}),
  // suede glove with stitched seams
  glove:()=>surface(256,(u,v)=>{const f=fbm(u,v,6,111,5),g=fbm(u,v,40,112,2),x=Math.abs((u*2)%1-.5),seam=1-step(.012,.03,x),st=seam*(.5+.5*Math.sin(v*Math.PI*2*36));const c=shade([.27,.225,.155],.55+.7*f+.25*(g-.5));return{h:f*.55+g*.25-seam*.25+st*.3,c:C(c,[.10,.085,.06],seam*.7),r:.92}},{bump:.9}),
};
const cache={};export const tex=n=>cache[n]??=LIB[n]();
// a physically based material on one of the surfaces above
export function pbr(name,{color=0xffffff,rep=[1,1],bump=1,rough=1,metal=0,side=THREE.FrontSide,alpha,env,vc=false}={}){const t=tex(name),k=t=>{if(rep[0]===1&&rep[1]===1)return t;const c=t.clone();c.repeat.set(...rep);c.needsUpdate=true;return c};
  const m=new THREE.MeshStandardMaterial({map:k(t.map),normalMap:k(t.normalMap),roughnessMap:k(t.roughnessMap),color,roughness:rough,metalness:metal,side,vertexColors:vc});m.normalScale.setScalar(bump);if(alpha)m.alphaTest=.5;if(env){m.envMap=env;m.envMapIntensity=.7}m.name='proc:'+name;return m}
export const glow=(color,power)=>{const m=new THREE.MeshStandardMaterial({color:0x1a1814,emissive:color,emissiveIntensity:power,roughness:.4});m.name='glow';return m};
// ---------------------------------------------------------------- mesh helpers
export class Mesh3{constructor(){this.p=[];this.u=[];this.c=[];this.i=[];this.n=[]}
  v(x,y,z,u=0,v=0,c=[1,1,1],n){this.p.push(x,y,z);this.u.push(u,v);this.c.push(...c);if(n)this.n.push(...n);return this.p.length/3-1}
  tri(...a){this.i.push(...a)}
  geo(){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(this.u,2));g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));g.setIndex(this.i);if(this.n.length===this.p.length)g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));else g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();return g}}
export const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
// tube along points with a radius per point
export function tube(pts,rad,seg=8,{uv=[1,1],col}={}){const m=new Mesh3(),n=pts.length;let N=V(1,0,0);const t=V(),b=V();let len=0;for(let k=0;k<n;k++){t.subVectors(pts[Math.min(n-1,k+1)],pts[Math.max(0,k-1)]).normalize();N.addScaledVector(t,-N.dot(t));if(N.lengthSq()<1e-6)N.set(0,0,1).addScaledVector(t,-t.z);N.normalize();b.crossVectors(t,N);if(k)len+=pts[k].distanceTo(pts[k-1]);const r=typeof rad==='function'?rad(k/(n-1)):rad;for(let j=0;j<=seg;j++){const a=j/seg*6.28319,x=Math.cos(a),y=Math.sin(a);m.v(pts[k].x+(N.x*x+b.x*y)*r,pts[k].y+(N.y*x+b.y*y)*r,pts[k].z+(N.z*x+b.z*y)*r,j/seg*uv[0],len*uv[1],col?col(k/(n-1)):[1,1,1])}}
  const w=seg+1;for(let k=0;k<n-1;k++)for(let j=0;j<seg;j++){const a=k*w+j;m.tri(a,a+1,a+w,a+1,a+w+1,a+w)}return m.geo()}
// turned shape from a profile of [radius, height]
export function lathe(prof,seg=20,rep=[2,2]){const g=new THREE.LatheGeometry(prof.map(([r,y])=>new THREE.Vector2(r,y)),seg);const u=g.attributes.uv;for(let i=0;i<u.count;i++)u.setXY(i,u.getX(i)*rep[0],u.getY(i)*rep[1]);return white(g)}
export function white(g,c=[1,1,1]){const n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++)a.set(c,i*3);g.setAttribute('color',new THREE.BufferAttribute(a,3));return g}
export function box(w,h,d,x=0,y=0,z=0,{rx=0,ry=0,rz=0,s=1,c}={}){const g=new THREE.BoxGeometry(w,h,d),u=g.attributes.uv,dim=[[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]];for(let i=0;i<u.count;i++){const f=dim[i/4|0];u.setXY(i,u.getX(i)*f[0]*s,u.getY(i)*f[1]*s)}g.applyMatrix4(new THREE.Matrix4().compose(V(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz,'YXZ')),V(1,1,1)));return white(g,c)}
// soft-edged box: a squashed sphere, for packs, pouches and pads
export function pillow(w,h,d,e=.45,seg=12,rep=3){const g=new THREE.SphereGeometry(1,seg,Math.max(6,seg*.66|0)),p=g.attributes.position,u=g.attributes.uv,f=x=>Math.sign(x)*Math.abs(x)**e;for(let i=0;i<p.count;i++)p.setXYZ(i,f(p.getX(i))*w/2,f(p.getY(i))*h/2,f(p.getZ(i))*d/2);for(let i=0;i<u.count;i++)u.setXY(i,u.getX(i)*rep*2,u.getY(i)*rep);g.computeVertexNormals();return white(g)}
export const at=(g,x=0,y=0,z=0,rx=0,ry=0,rz=0,s=1)=>{g=g.clone();g.applyMatrix4(new THREE.Matrix4().compose(V(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz,'YXZ')),typeof s==='number'?V(s,s,s):V(...s)));return g};
export const join=l=>{for(const g of l){if(!g.attributes.color)white(g);if(!g.index)g.setIndex([...Array(g.attributes.position.count).keys()]);for(const k of Object.keys(g.attributes))if(!['position','normal','uv','color'].includes(k))g.deleteAttribute(k)}const g=mergeGeometries(l);g.computeBoundingBox();g.computeBoundingSphere();return g};
// cloth held at its edges: f(u,v) gives a point, sag drops the middle
export function cloth(nu,nv,f,rep=[1,1]){const m=new Mesh3();for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const p=f(i/nu,j/nv);m.v(p.x,p.y,p.z,i/nu*rep[0],j/nv*rep[1])}const w=nu+1;for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*w+i;m.tri(a,a+w,a+1,a+1,a+w,a+w+1)}return m.geo()}
export {rng};
