// Sky dome (measured desert sky + drifting high cloud) and the image-based light made from it.
import * as THREE from 'three';
import {SUN_DIR,HAZE_GLSL,time} from './shading.js';
export function makeSky(scene,renderer,assets){
  const mat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{sky:{value:assets.sky},time,sun:{value:SUN_DIR},env:{value:0}},
    vertexShader:`varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`,
    fragmentShader:`uniform sampler2D sky;uniform float time,env;uniform vec3 sun;varying vec3 d;${HAZE_GLSL}
    float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
    float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
    float fbm(vec2 p){float a=.5,s=0.;mat2 m=mat2(.8,.6,-.6,.8)*2.03;for(int i=0;i<7;i++){s+=a*n2(p);p=m*p;a*=.5;}return s;}
    void main(){vec3 r=normalize(d);vec2 uv=vec2(atan(r.z,r.x)*.15915494+.5,asin(clamp(r.y,-1.,1.))*.31830989+.5);
      vec3 c=textureLod(sky,uv,0.).rgb*.92;float s=max(dot(r,sun),0.);
      if(env<.5){float an=acos(min(s,1.)),L=max(c.r,max(c.g,c.b)),cap=.82+5.*exp(-an*26.)+1.1*exp(-an*7.);c=mix(c,vec3(1.08,1.,.90)*(.78+.35*exp(-an*9.)),smoothstep(.34,.10,an));L=max(c.r,max(c.g,c.b));c*=pow(1.+pow(L/cap,3.),-.3333);
        float y=max(r.y,.02);vec2 p=r.xz/(y+.09);
        vec2 q=vec2(p.x*.55+p.y*.2,p.y*1.5-p.x*.35)*.62+time*.0016;float w=fbm(q*.8+3.);float f=fbm(q+vec2(w*1.6,w*.7));
        float streak=smoothstep(.50,.86,f+.10*fbm(q*5.+w*2.))*.62;
        float cum=smoothstep(.60,.80,fbm(p*.42+vec2(9.,2.)+time*.001))*.35;
        float k=(streak+cum)*smoothstep(.015,.16,r.y);
        vec3 lit=vec3(1.02,.93,.82)*(.92+1.5*pow(s,6.)+3.*pow(s,40.));c=mix(c,lit,clamp(k,0.,.8));
        float disc=smoothstep(.99990,.99996,dot(r,sun));c+=vec3(1.,.82,.58)*(disc*70.+5.*exp(-an*60.)+.8*exp(-an*16.));
        float hz=exp(-max(r.y,0.)*13.);c=mix(c,hazeColor(r),clamp(hz*.93,0.,1.));
      }
      gl_FragColor=vec4(c,1.);}`});
  const dome=new THREE.Mesh(new THREE.SphereGeometry(100,48,32),mat);dome.frustumCulled=false;dome.renderOrder=10;dome.name='sky';
  mat.depthTest=true;scene.add(dome);
  const s2=new THREE.Scene(),m2=mat.clone();m2.uniforms.sky.value=assets.sky;m2.uniforms.env.value=1;m2.uniforms.sun.value=SUN_DIR;
  m2.vertexShader='varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';s2.add(new THREE.Mesh(new THREE.SphereGeometry(100,48,32),m2));
  const pm=new THREE.PMREMGenerator(renderer);const env=pm.fromScene(s2,.01,.1,1000).texture;scene.environment=env;scene.environmentIntensity=1.12;pm.dispose();
  return{dome,env,mat};
}
