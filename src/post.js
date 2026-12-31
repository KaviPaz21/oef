// Final image: ambient occlusion, bloom, light shafts, film response, grading, night and thermal sights.
import * as THREE from 'three';
import {EffectComposer,RenderPass,EffectPass,BloomEffect,SMAAEffect,SMAAPreset,FXAAEffect,Effect,BlendFunction,EffectAttribute} from 'postprocessing';
import {N8AOPostPass} from 'n8ao';
const GRADE=/* glsl */`
uniform float uT,hurt,dark,night,therm,scope,grain,dim;uniform vec2 sunP;uniform float sunV;uniform float rays;
float gh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 film(vec3 x){ // soft shoulder, slightly lifted toe
  x*=.98;const float a=2.51,b=.03,c=2.43,d=.59,e=.14;mat3 m=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777);mat3 o=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
  vec3 v=m*x;vec3 p=v*(v+.0245786)-.000090537,q=v*(.983729*v+.4329510)+.238081;return clamp(o*(p/q),0.,1.);}
void mainImage(const in vec4 inputColor,const in vec2 uv,out vec4 outputColor){
  vec3 c=inputColor.rgb;vec2 q=uv-.5;
  if(rays>.5&&sunV>.01){vec2 dir=(sunP-uv)/18.;vec2 p=uv;float s=0.,w=1.;float j=gh(uv*resolution+uT);p+=dir*j;for(int i=0;i<18;i++){vec3 t=textureLod(inputBuffer,clamp(p,.001,.999),2.).rgb;s+=smoothstep(1.3,5.,max(t.r,t.g))*w;w*=.93;p+=dir;}
    c+=vec3(1.,.76,.48)*s*.0125*sunV*(1.-smoothstep(.2,1.1,length(sunP-uv)));}
  if(night>.5){float l=dot(c,vec3(.25,.6,.15));l=pow(l*3.2,.72);float n=gh(uv*resolution*.5+fract(uT*7.)*91.);l+= (n-.5)*.16;l=l/(1.+l*.55);c=mix(vec3(.02,.10,.03),vec3(.34,.86,.36),l)*l*1.25+vec3(.5,.35,.4)*smoothstep(.75,1.3,l)*.6;float r=length(q*vec2(aspect,1.));c*=smoothstep(.62,.46,r);outputColor=vec4(clamp(c,0.,1.),1.);return;}
  if(therm>.5){float l=dot(c,vec3(.3,.5,.2));l=l>40.?1.:.10+.34*pow(clamp(l*.35,0.,1.),.6);l+=(gh(uv*resolution*.5+fract(uT*5.)*37.)-.5)*.045;c=vec3(l)*vec3(.95,1.,1.03);float r=length(q*vec2(aspect,1.));c*=1.-.35*smoothstep(.3,.9,r);c*=.96+.04*sin(uv.y*resolution.y*1.6);outputColor=vec4(clamp(c,0.,1.),1.);return;}
  c=film(c);
  float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,.94);
  c=mix(c,c*vec3(.93,.99,1.06)+vec3(.0,.003,.008),(1.-smoothstep(0.,.42,l))*.65);c=mix(c,c*vec3(1.035,1.,.95),smoothstep(.35,.9,l)*.7);
  c=mix(c,c*c*(3.-2.*c),.16);
  float v=dot(q,q);c*=1.-v*.55;
  if(scope>0.){float r=length(q*vec2(aspect,1.));c*=mix(1.,smoothstep(.47,.44,r),scope);}
  float h=hurt*(.35+v*2.2);c=mix(c,vec3(l*.35+.02,l*.05,l*.03),clamp(h,0.,.85));
  c=mix(c,vec3(l)*.7,dim*.6);c*=1.-dark;
  c=pow(max(c,0.),vec3(1./2.2));
  c+=(gh(uv*resolution+fract(uT)*113.)-.5)*(.028*grain+.004);
  outputColor=vec4(c,1.);
}`;
// Lens blur in one pass: a disc of samples whose size follows the distance from the focus plane. Sharp things in front do not smear outwards.
const LENS=/* glsl */`
uniform float focus,amount,near,maxR;
float coc(float d){float far=clamp((d-focus*1.25)/(focus*2.2+6.),0.,1.);float nr=1.-smoothstep(.16,.46,d);return max(far*amount,nr*near);}
float dist(vec2 p){return -getViewZ(readDepth(p));}
void mainImage(const in vec4 inputColor,const in vec2 uv,const in float depth,out vec4 outputColor){
  float d0=-getViewZ(depth),c0=coc(d0);vec3 s=inputColor.rgb;float w=1.;float R=maxR*resolution.y;float a=fract(sin(dot(uv*resolution,vec2(12.9898,78.233)))*43758.5)*6.283;
  if(amount+near>.004)for(int i=1;i<=TAPS;i++){float r=sqrt(float(i)/float(TAPS));a+=2.39996;vec2 q=uv+vec2(cos(a),sin(a))*r*R*texelSize*max(c0,.0);float d=dist(q),c=coc(d);float k=d>d0-.05*d0?1.:smoothstep(r*.55,r*.55+.35,c);k*=smoothstep(.0,.12,c+.02);vec3 t=texture2D(inputBuffer,q).rgb;t=min(t,vec3(9.));s+=t*k;w+=k;}
  outputColor=vec4(s/w,inputColor.a);}`;
class Lens extends Effect{constructor(camera,taps){super('Lens',LENS,{blendFunction:BlendFunction.SRC,attributes:EffectAttribute.CONVOLUTION|EffectAttribute.DEPTH,defines:new Map([['TAPS',String(taps)]]),uniforms:new Map(Object.entries({focus:20,amount:0,near:0,maxR:.009}).map(([k,v])=>[k,new THREE.Uniform(v)]))})}}
class Grade extends Effect{constructor(rays,grain){super('Grade',GRADE,{blendFunction:BlendFunction.SRC,uniforms:new Map(Object.entries({uT:0,hurt:0,dark:0,night:0,therm:0,scope:0,grain:grain?1:0,dim:0,sunP:new THREE.Vector2(),sunV:0,rays:rays?1:0}).map(([k,v])=>[k,new THREE.Uniform(v)]))});this.outputColorSpace=THREE.SRGBColorSpace;this.inputColorSpace=THREE.LinearSRGBColorSpace}}
export class Post{
  constructor(renderer,scene,camera,q){
    this.camera=camera;const c=this.composer=new EffectComposer(renderer,{frameBufferType:THREE.HalfFloatType,multisampling:0});c.addPass(new RenderPass(scene,camera));
    if(q.ao){const n=this.ao=new N8AOPostPass(scene,camera,1,1);n.configuration.aoRadius=2.2;n.configuration.distanceFalloff=1.;n.configuration.intensity=2.6;n.configuration.color=new THREE.Color(.05,.035,.025);n.configuration.halfRes=!!q.aoHalf;n.configuration.depthAwareUpsampling=true;n.setQualityMode(q.aoHalf?'Medium':'High');n.configuration.gammaCorrection=false;n.configuration.transparencyAware=false;c.addPass(n)}
    this.grade=new Grade(q.rays,q.grain);
    if(q.dof){this.lens=new Lens(camera,q.dof);c.addPass(this.lp=new EffectPass(camera,this.lens));this.lp.enabled=false}
    if(q.bloom)c.addPass(new EffectPass(camera,new BloomEffect({intensity:.55,luminanceThreshold:1.35,luminanceSmoothing:.6,mipmapBlur:true,radius:.72})));
    c.addPass(this.gp=new EffectPass(camera,this.grade));
    c.addPass(new EffectPass(camera,q.aa==='smaa'?new SMAAEffect({preset:q.scale>1?SMAAPreset.HIGH:SMAAPreset.MEDIUM}):new FXAAEffect()));
  }
  // focus distance in metres, strength far and near. The pass is skipped while both are nil
  focus(dt,d,far,near=0){if(!this.lens)return;const u=this.lens.uniforms,g=(k,v,r)=>{const x=u.get(k);x.value+=(v-x.value)*(1-Math.exp(-r*dt))};const f=u.get('focus');f.value=Math.exp(Math.log(f.value)+(Math.log(Math.max(.6,d))-Math.log(f.value))*(1-Math.exp(-7*dt)));g('amount',far,9);g('near',near,9);this.lp.enabled=u.get('amount').value>.01||u.get('near').value>.01}
  set(k,v){this.grade.uniforms.get(k).value=v}
  sun(dir){const v=(this._v??=new THREE.Vector3()).copy(dir).multiplyScalar(500).add(this.camera.position).project(this.camera);const u=this.grade.uniforms;const f=this.camera.getWorldDirection(this._w??=new THREE.Vector3()).dot(dir);u.get('sunP').value.set(v.x*.5+.5,v.y*.5+.5);u.get('sunV').value=Math.max(0,(f-.35)/.65)}
  resize(w,h){this.composer.setSize(w,h)}
  render(dt){this.composer.render(dt)}
}
