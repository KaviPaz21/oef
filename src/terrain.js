// Ground: 1 m height field in chunks with distance detail, blended photo-scanned surfaces, and distant mountains.
import * as THREE from 'three';
import {WATER,POOL,dig} from './green.js';
export const HALF=512;
const LAYER=/* glsl */`
precision highp sampler2DArray;
uniform sampler2DArray gc,gn,gr;uniform sampler2D ma,mb,nh;uniform float hi;uniform vec4 oa[6];uniform vec4 po;
varying vec3 vW;
float hh2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh2(i),hh2(i+vec2(1,0)),f.x),mix(hh2(i+vec2(0,1)),hh2(i+1.),f.x),f.y);}
float fb(vec2 p){return vn(p)*.5+vn(p*2.13+7.)*.3+vn(p*4.7+3.)*.2;}
struct S{vec4 c;vec3 n;vec3 r;};
S smp(vec2 uv,float l,vec2 dx,vec2 dy){S s;s.c=textureGrad(gc,vec3(uv,l),dx,dy);s.n=textureGrad(gn,vec3(uv,l),dx,dy).xyz*2.-1.;s.r=textureGrad(gr,vec3(uv,l),dx,dy).xyz;
  if(l>4.5){float t=log2(float(textureSize(gc,0).x));s.c.rgb*=textureLod(gc,vec3(uv,l),t).rgb/max(textureLod(gc,vec3(uv,l),t-3.).rgb,vec3(.01));} // evens out the bands scanned into this one surface
  return s;}
void add(inout vec4 C,inout vec3 N,inout vec3 R,S s,vec3 tint,float w){C+=vec4(s.c.rgb*tint,s.c.a)*w;N+=s.n*w;R+=s.r*w;}
`;
export class Terrain{
  constructor(assets,shading,scene,q){
    const{h,hf,meta}=assets;this.h=h;this.n=meta.n;dig(h,this.n);this.hf=hf;this.fn=meta.fn;this.group=new THREE.Group();scene.add(this.group);this.q=q;this.ma=assets.mapx;this.mb=assets.mbpx;
    const n=this.n,nd=new Uint16Array(n*n*4),hf16=THREE.DataUtils.toHalfFloat,ZC=x=>Math.min(n-1,Math.max(0,x));
    // half-float normals from a wide 3x3 stencil: 8-bit ones show as stripes on flat ground under a low sun
    for(let z=0;z<n;z++){const r0=ZC(z-1)*n,r1=z*n,r2=ZC(z+1)*n;for(let x=0;x<n;x++){const l=ZC(x-1),r=ZC(x+1);const nx=(h[r0+l]+2*h[r1+l]+h[r2+l]-h[r0+r]-2*h[r1+r]-h[r2+r])/8,nz=(h[r0+l]+2*h[r0+x]+h[r0+r]-h[r2+l]-2*h[r2+x]-h[r2+r])/8;const k=1/Math.sqrt(nx*nx+nz*nz+1),i=(r1+x)*4;nd[i]=hf16(nx*k*.5+.5);nd[i+1]=hf16(nz*k*.5+.5);nd[i+2]=hf16(k);nd[i+3]=15360}}
    const nt=this.nt=new THREE.DataTexture(nd,n,n,THREE.RGBAFormat,THREE.HalfFloatType);nt.magFilter=THREE.LinearFilter;nt.minFilter=THREE.LinearMipmapLinearFilter;nt.generateMipmaps=true;nt.anisotropy=8;nt.needsUpdate=true;
    const U={gc:{value:assets.ground_c},gn:{value:assets.ground_n},gr:{value:assets.ground_r},ma:{value:assets.ma},mb:{value:assets.mb},nh:{value:nt},fnm:{value:assets.fn},fa:{value:assets.fa},hi:{value:q.groundHi},oa:{value:WATER.map(w=>new THREE.Vector4(...w))},po:{value:new THREE.Vector4(POOL.x,POOL.z,POOL.r,POOL.y)}};this.U=U;
    const mk=far=>{const m=new THREE.MeshStandardMaterial({roughness:1,metalness:0});m.userData.key='terrain'+far+q.groundHi;
      m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);
        s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>','#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
        s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+LAYER+(far?'uniform sampler2D fnm,fa;\n':''))
        .replace('#include <map_fragment>',far?FAR:NEAR).replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(tR.g*1.02,.35,1.);').replace('#include <metalnessmap_fragment>','float metalnessFactor=0.;')
        .replace('#include <normal_fragment_begin>','vec3 normal=normalize((viewMatrix*vec4(tN,0.)).xyz);vec3 nonPerturbedNormal=normal;').replace('#include <normal_fragment_maps>','')
        .replace('#include <aomap_fragment>','reflectedLight.directDiffuse*=tV;reflectedLight.directSpecular*=tV;reflectedLight.indirectDiffuse*=tA;reflectedLight.indirectSpecular*=tA*.6;')};
      return shading.use(m)};
    this.mat=mk(0);this.farMat=mk(1);
    this.chunks=[];const C=64,K=1024/C;const steps=[1,2,4,8];this.steps=steps;
    const idx=steps.map(s=>gridIndex(C/s));
    for(let cz=0;cz<K;cz++)for(let cx=0;cx<K;cx++){const c={x:-HALF+cx*C+C/2,z:-HALF+cz*C+C/2,lod:-1,m:[]};
      steps.forEach((s,li)=>{const g=this.chunkGeo(cx*C,cz*C,C,s,idx[li]);const m=new THREE.Mesh(g,this.mat);m.receiveShadow=true;m.castShadow=li<2;m.matrixAutoUpdate=false;m.visible=false;c.m.push(m);this.group.add(m)});
      c.y=c.m[0].geometry.boundingSphere.center.y;this.chunks.push(c)}
    this.buildFar();
  }
  chunkGeo(ox,oz,C,s,index){
    const n=this.n,k=C/s+1,S=k+2,pos=new Float32Array(S*S*3),nor=new Float32Array(S*S*3);let p=0;
    for(let j=-1;j<=k;j++)for(let i=-1;i<=k;i++){const ii=Math.min(Math.max(i,0),k-1),jj=Math.min(Math.max(j,0),k-1),x=ox+ii*s,z=oz+jj*s,sk=ii!==i||jj!==j;nor[p+1]=1;pos[p++]=x-HALF;pos[p++]=this.h[z*n+x]-(sk?s*.9+.4:0);pos[p++]=z-HALF}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('normal',new THREE.BufferAttribute(nor,3));g.setIndex(index);g.computeBoundingSphere();g.computeBoundingBox();return g;
  }
  buildFar(){
    const N=this.fn,st=8192/(N-1),B=8,cells=(N-1)/B;
    for(let bz=0;bz<B;bz++)for(let bx=0;bx<B;bx++){
      const cx=(bx+.5)*8192/B-4096,cz=(bz+.5)*8192/B-4096,s=Math.hypot(cx,cz)>1300?2:1,k=cells/s+1;const pos=new Float32Array((k+2)**2*3),nor=new Float32Array((k+2)**2*3),id=[];let p=0;
      for(let j=-1;j<=k;j++)for(let i=-1;i<=k;i++){const ii=Math.min(Math.max(i,0),k-1),jj=Math.min(Math.max(j,0),k-1),x=bx*cells+ii*s,z=bz*cells+jj*s;nor[p+1]=1;pos[p++]=x*st-4096;pos[p++]=this.hf[z*N+x]-(ii!==i||jj!==j?30:0);pos[p++]=z*st-4096}
      const w=k+2;for(let j=0;j<w-1;j++)for(let i=0;i<w-1;i++){const a=j*w+i;const ax=pos[a*3],az=pos[a*3+2],bx2=pos[(a+w+1)*3],bz2=pos[(a+w+1)*3+2];if(Math.min(ax,bx2)>=-496&&Math.max(ax,bx2)<=496&&Math.min(az,bz2)>=-496&&Math.max(az,bz2)<=496)continue;id.push(a,a+w,a+1,a+1,a+w,a+w+1)}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('normal',new THREE.BufferAttribute(nor,3));g.setIndex(id);g.computeBoundingSphere();const m=new THREE.Mesh(g,this.farMat);m.matrixAutoUpdate=false;m.receiveShadow=false;this.group.add(m);
    }
  }
  height(x,z){const n=this.n,fx=Math.min(Math.max(x+HALF,0),n-1.001),fz=Math.min(Math.max(z+HALF,0),n-1.001),i=fx|0,j=fz|0,u=fx-i,v=fz-j,h=this.h,a=h[j*n+i],b=h[j*n+i+1],c=h[(j+1)*n+i],d=h[(j+1)*n+i+1];
    return u+v<1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v)}
  normal(x,z,o=new THREE.Vector3()){const e=.6;return o.set(this.height(x-e,z)-this.height(x+e,z),2*e,this.height(x,z-e)-this.height(x,z+e)).normalize()}
  slope(x,z){const e=1;return Math.hypot(this.height(x+e,z)-this.height(x-e,z),this.height(x,z+e)-this.height(x,z-e))/2}
  mask(which,ch,x,z){const p=which?this.mb:this.ma,i=Math.min(Math.max(Math.round(x+HALF),0),p.w-1),j=Math.min(Math.max(Math.round(z+HALF),0),p.h-1);return p.d[(j*p.w+i)*4+ch]/255}
  update(cam){const k=this.q.lod;for(const c of this.chunks){const dx=Math.max(Math.abs(cam.x-c.x)-32,0),dz=Math.max(Math.abs(cam.z-c.z)-32,0),dy=cam.y-c.y,d=Math.sqrt(dx*dx+dz*dz+dy*dy*.3);const l=d<46*k?0:d<120*k?1:d<270*k?2:3;if(l!==c.lod){if(c.lod>=0)c.m[c.lod].visible=false;c.m[l].visible=true;c.lod=l}}}
}
function gridIndex(k){const w=k+3,a=[];for(let j=0;j<w-1;j++)for(let i=0;i<w-1;i++){const p=j*w+i;a.push(p,p+w,p+1,p+1,p+w,p+w+1)}return new THREE.BufferAttribute(new Uint16Array(a),1)}
// tints bring the scans to one dry, muted desert palette
const T=`const vec3 T0=vec3(.92,.98,1.06),T1=vec3(1.12,1.02,.90),T2=vec3(.84,.93,1.06),T3=vec3(1.02,1.02,1.0),T4=vec3(.72,.92,1.18),T5=vec3(.92,1.04,1.10);`;
const BLEND=/* glsl */`
vec4 C=vec4(0.);vec3 N=vec3(0.),R=vec3(0.);
{ float wt[5];wt[0]=wSand;wt[1]=wPeb;wt[2]=wGra;wt[3]=wRock;wt[4]=wRoad;
  vec4 c5[5];vec3 n5[5];vec3 r5[5];float mx=0.;
  vec2 uA=P*.36,dAx=dFdx(uA),dAy=dFdy(uA);vec2 uB=P.yx*.41+.37,dBx=dFdx(uB),dBy=dFdy(uB);
  vec2 far1=P*.057+.21,dFx=dFdx(far1),dFy=dFdy(far1);float fm=clamp((dist-14.)/70.,0.,.82);
  for(int i=0;i<5;i++){c5[i]=vec4(0.);n5[i]=vec3(0.,0.,1.);r5[i]=vec3(1.);}
  if(wt[0]>.01){S s=smp(uA,0.,dAx,dAy);s.c.rgb*=T0;if(fm>.02){S f=smp(far1,0.,dFx,dFy);s.c=mix(s.c,vec4(f.c.rgb*T0,f.c.a),fm);s.n=mix(s.n,f.n,fm*.6);}c5[0]=s.c;n5[0]=s.n;r5[0]=s.r;}
  if(wt[1]>.01){S s=smp(uB,1.,dBx,dBy);s.c.rgb*=T1;if(fm>.02){S f=smp(far1*1.3,1.,dFx*1.3,dFy*1.3);s.c=mix(s.c,vec4(f.c.rgb*T1,f.c.a),fm);}c5[1]=s.c;n5[1]=s.n;r5[1]=s.r;}
  if(wt[2]>.01){S s=smp(uA*.92+.5,2.,dAx*.92,dAy*.92);s.c.rgb*=T2;if(fm>.02){S f=smp(far1*1.15,2.,dFx*1.15,dFy*1.15);s.c=mix(s.c,vec4(f.c.rgb*T2,f.c.a),fm);}c5[2]=s.c;n5[2]=s.n;r5[2]=s.r;}
  if(wt[4]>.01){S s=smp(uB*.8,5.,dBx*.8,dBy*.8);s.c.rgb*=T5*vec3(.98,.99,.97);if(fm>.02){S f=smp(far1*.9,5.,dFx*.9,dFy*.9);s.c=mix(s.c,vec4(f.c.rgb*T5,f.c.a),fm);}c5[4]=s.c;n5[4]=s.n;r5[4]=s.r;}
  if(wt[3]>.01){ // rock is projected from the side it faces
    vec3 an=abs(gN);bool zx=an.x>an.z;vec2 ru=(zx?W.zy:W.xy)*.17;ru.y*=1.05;vec2 dx=(zx?dW.zy:dW.xy)*.17,dy=(zx?eW.zy:eW.xy)*.17;
    float ly=smoothstep(.35,.65,fb(P*.031+W.y*.02));S a=smp(ru,3.,dx,dy);S b=smp(ru*.8+.3,4.,dx*.8,dy*.8);a.c.rgb*=T3;b.c.rgb*=T4;S s;s.c=mix(a.c,b.c,ly);s.n=mix(a.n,b.n,ly);s.r=mix(a.r,b.r,ly);
    S f=smp(ru*.21,3.,dx*.21,dy*.21);s.c.rgb*=mix(vec3(1.),f.c.rgb*T3*3.4,.55);s.n=normalize(s.n+f.n*vec3(.7,.7,0.));
    c5[3]=s.c;n5[3]=s.n;r5[3]=s.r;}
  for(int i=0;i<5;i++){wt[i]=wt[i]>.01?wt[i]+c5[i].a*.55*step(.01,wt[i]):0.;mx=max(mx,wt[i]);}
  float sum=0.;for(int i=0;i<5;i++){wt[i]=max(wt[i]-mx+.22,0.);sum+=wt[i];}
  for(int i=0;i<5;i++){float w=wt[i]/sum;C+=c5[i]*w;N+=n5[i]*w;R+=r5[i]*w;}
}
`;
const NEAR=/* glsl */`
${T}
vec3 W=vW,dW=dFdx(vW),eW=dFdy(vW);vec2 P=W.xz;float dist=length(W-cameraPosition);vec2 tu=(P+512.5)/1025.;
vec3 A=texture2D(ma,tu).rgb,B=texture2D(mb,tu).rgb;vec3 g=texture2D(nh,tu).rgb;vec3 gN=normalize(vec3(g.x*2.-1.,max(g.z,.05),g.y*2.-1.));
float n1=fb(P*.13),n2=fb(P*.021+11.),n3=vn(P*1.1);
float wRoad=smoothstep(.2,.8,A.r+(n3-.5)*.25)*1.1;float wRock=smoothstep(.25,.75,A.b+(n1-.5)*.45)*1.25;
float gm=A.g+(n1-.5)*.5;float wGra=smoothstep(.42,.78,gm)*(1.-wRoad*.55);float wPeb=smoothstep(.2,.5,gm)*(1.-smoothstep(.55,.9,gm))*(1.-wRoad*.7);
float wSand=clamp(1.-wGra-wPeb*.7-wRoad*.8,0.,1.)*(1.-smoothstep(.3,.8,wRock));wRoad*=1.-wRock*.8;
${BLEND}
float mac=mix(.80,1.16,n2)*mix(.92,1.07,n1);vec3 tint=mix(vec3(1.05,.99,.93),vec3(.94,1.,1.04),fb(P*.009+4.));
C.rgb*=mac*tint;C.rgb*=mix(1.,.80,B.b*.45*(1.-A.r));
float lum=dot(C.rgb,vec3(.3,.59,.11));C.rgb=mix(vec3(lum),C.rgb,.82)*1.75;
float gw=0.;for(int i=0;i<6;i++){float d=length(P-oa[i].xy)/oa[i].z;gw=max(gw,oa[i].w*(1.-d*d));}
if(gw>0.){float gk=smoothstep(.12,.62,gw+(n1-.5)*.7+(n3-.5)*.18)*(1.-wRoad*.5);C.rgb=mix(C.rgb,vec3(.150,.170,.062)*(.55+.9*lum*1.75)*(.75+.5*n3),gk*.72);}
float pd=length(P-po.xy)-po.z;float mud=1.-smoothstep(.1,2.4,pd+(n1-.5)*1.4);C.rgb*=mix(1.,.42,mud);R.g=mix(R.g,.45,mud*.8);
diffuseColor.rgb=C.rgb;vec3 tR=R;float nk=mix(1.25,.55,clamp(dist/120.,0.,1.))*mix(.55,1.,hi);
vec3 ax=normalize(cross(vec3(0.,0.,1.),gN)+vec3(1e-4,0.,0.)),az=normalize(cross(ax,gN));
vec3 tN=normalize(gN+(ax*N.x+az*N.y)*nk);float tV=smoothstep(.12,.88,B.r);if(dist<60.)tV=mix(1.,tV,smoothstep(30.,60.,dist));float tA=mix(1.,B.g,.85)*mix(.6,1.,R.r);
`;
const FAR=/* glsl */`
${T}
vec3 W=vW,dW=dFdx(vW),eW=dFdy(vW);vec2 P=W.xz;float dist=length(W-cameraPosition);vec2 tu=(P+4100.)/8200.;
vec3 g=texture2D(fnm,tu).rgb;float bA=texture2D(fa,tu).r;vec2 gx=g.xy*2.-1.;vec3 gN=normalize(vec3(gx.x,sqrt(max(1.-dot(gx,gx),.02)),gx.y));
float n1=fb(P*.05),n2=fb(P*.006+11.);float sl=length(gx);
float wRock=smoothstep(.26,.52,sl+(n1-.5)*.16)*1.3,wRoad=0.,wPeb=0.;float gm=sl*1.6+(n1-.5)*.6+.15;float wGra=smoothstep(.3,.7,gm);float wSand=clamp(1.-wGra,0.,1.)*(1.-smoothstep(.3,.8,wRock));
${BLEND}
C.rgb*=mix(.76,1.16,n2)*mix(vec3(1.05,.98,.92),vec3(.93,1.,1.05),fb(P*.0017));float lum=dot(C.rgb,vec3(.3,.59,.11));C.rgb=mix(vec3(lum),C.rgb,.82)*1.75;
diffuseColor.rgb=C.rgb;vec3 tR=R;vec3 ax=normalize(cross(vec3(0.,0.,1.),gN)+vec3(1e-4,0.,0.)),az=normalize(cross(ax,gN));vec3 tN=normalize(gN+(ax*N.x+az*N.y)*.5);
float tV=smoothstep(.1,.9,g.b);float tA=mix(.45,1.,bA);
`;
