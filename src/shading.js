// Shared light, haze and shadow set-up. Haze is thicker near the ground and glows towards the sun.
import * as THREE from 'three';
import {CSM} from 'three/examples/jsm/csm/CSM.js';
const EL=21*Math.PI/180,AZ=-2.05;
export const SUN_DIR=new THREE.Vector3(Math.cos(EL)*Math.sin(AZ),Math.sin(EL),Math.cos(EL)*Math.cos(AZ));
export const SUN_COLOR=new THREE.Color(1,.80,.565);
export const SUN_POWER=6.4;
export const time={value:0};
const v3=v=>`vec3(${v.x.toFixed(5)},${v.y.toFixed(5)},${v.z.toFixed(5)})`;
export const HAZE_GLSL=/* glsl */`
vec3 hazeColor(vec3 dir){
  float s=max(dot(dir,${v3(SUN_DIR)}),0.);
  vec3 c=mix(vec3(.60,.585,.565),vec3(.80,.70,.565),clamp(s*1.1,0.,1.));
  return c*.86+vec3(1.,.72,.42)*(.55*pow(s,9.)+.5*pow(s,60.));
}
float hazeAmount(vec3 origin,vec3 rel){
  float d=length(rel);float k=.0125;float y0=max(origin.y-8.,0.);float dy=rel.y;
  float e=exp(-k*y0);float f=abs(dy)>.02?(1.-exp(-k*dy))/(k*dy):1.;
  float o=d*e*f*.00058+d*.000034;
  return 1.-exp(-o*min(1.,d*.012+.25));
}`;
THREE.ShaderChunk.fog_pars_vertex=`#ifdef USE_FOG
varying vec3 vFogRel;
#endif`;
THREE.ShaderChunk.fog_vertex=`#ifdef USE_FOG
vFogRel=transpose(mat3(viewMatrix))*mvPosition.xyz;
#endif`;
THREE.ShaderChunk.fog_pars_fragment=`#ifdef USE_FOG
uniform vec3 fogColor;uniform float fogDensity;varying vec3 vFogRel;
${HAZE_GLSL}
#endif`;
THREE.ShaderChunk.fog_fragment=`#ifdef USE_FOG
{float hz=hazeAmount(cameraPosition,vFogRel)*fogDensity;gl_FragColor.rgb=mix(gl_FragColor.rgb,hazeColor(normalize(vFogRel)),clamp(hz,0.,1.));}
#endif`;
export class Shading{
  constructor(scene,camera,q){
    this.scene=scene;scene.fog=new THREE.FogExp2(0xffffff,1);
    this.csm=new CSM({camera,parent:scene,cascades:q.cascades,maxFar:q.shadowFar,mode:'custom',shadowMapSize:q.shadow,lightDirection:SUN_DIR.clone().negate(),lightIntensity:SUN_POWER,lightNear:1,lightFar:700,lightMargin:160,shadowBias:-.00012,
      customSplitsCallback:(n,near,far,t)=>{for(let i=1;i<=n;i++){const p=i/n;t.push(i===n?1:Math.min(1,(.42*near*(far/near)**p+.58*far*p*p*p)/far))}}});
    this.csm.fade=false;
    for(const[i,l]of this.csm.lights.entries()){l.color.copy(SUN_COLOR);l.shadow.normalBias=.02+.035*i;l.shadow.radius=i?1.6:2.2}
    this.set=new WeakSet();
  }
  // registers a material for the cascaded shadows and chains any extra shader code
  use(mat,extra){
    if(this.set.has(mat))return mat;this.set.add(mat);
    const own=mat.onBeforeCompile,hasOwn=Object.hasOwn(mat,'onBeforeCompile');
    this.csm.setupMaterial(mat);const c=mat.onBeforeCompile;
    mat.onBeforeCompile=(s,r)=>{c.call(mat,s,r);if(hasOwn)own(s,r);extra?.(s,r)};
    const key=(mat.userData.key||'')+(extra?extra.toString().length:'');mat.customProgramCacheKey=()=>key+'|csm';
    return mat;
  }
  tree(o){o.traverse(m=>{if(m.isMesh){for(const x of Array.isArray(m.material)?m.material:[m.material])this.use(x)}});return o}
  update(){this.csm.update()}
  resize(){this.csm.updateFrustums()}
}
