// Equipment worn by people. Every piece is shaped by code, fitted to the body once per figure, and drawn as GPU instances that follow the bones.
import * as THREE from 'three';
import {pbr,glow,tube,lathe,box,pillow,at,join,white,Mesh3,V,rng} from './proc.js';
const K=[.20,.185,.135],D=[.075,.072,.062],B=[.30,.205,.125],O=[.27,.255,.165],S=[.05,.05,.052];
const tint=(g,c)=>white(g,c);
// the standing body as plain triangles without the arms, used to lay straps and pouches on it
class Fit{
  constructor(p){const m=p.lod[1]||p.lod[0],g=m.geometry,sk=m.skeleton,si=g.attributes.skinIndex,sw=g.attributes.skinWeight,ix=g.index.array,n=g.attributes.position.count,pos=new Float32Array(n*3),arm=new Uint8Array(n),v=V();m.updateMatrixWorld(true);sk.update();
    const isArm=sk.bones.map(b=>/UpperArm|Forearm|ForeTwist|Hand|Finger/.test(b.name));for(let i=0;i<n;i++){m.getVertexPosition(i,v).applyMatrix4(m.matrixWorld);v.toArray(pos,i*3);let w=0;for(let k=0;k<4;k++)if(isArm[si.getComponent(i,k)])w+=sw.getComponent(i,k);arm[i]=w>.6}
    const out=[];for(let k=0;k<ix.length;k+=3)if(!arm[ix[k]]&&!arm[ix[k+1]]&&!arm[ix[k+2]])out.push(ix[k],ix[k+1],ix[k+2]);const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.BufferAttribute(pos,3));G.setIndex(out);G.computeBoundingSphere();this.m=new THREE.Mesh(G,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));this.r=new THREE.Raycaster()}
  // surface point found by looking from outside towards c
  hit(c,d,lift=0){const u=d.clone().normalize();this.r.set(c.clone().addScaledVector(u,1.2),u.clone().negate());const h=this.r.intersectObject(this.m)[0];return h&&h.distance<1.2?h.point.addScaledVector(u,lift):c.clone().addScaledVector(u,.12+lift)}
}
// flat strap along a closed loop on the body
function strap(F,c,a,b,w,lift,col,from=0,to=6.2832,n=40){const nn=V().crossVectors(a,b).normalize(),P=[];for(let i=0;i<=n;i++){const t=from+(to-from)*i/n;P.push({p:F.hit(c,a.clone().multiplyScalar(Math.cos(t)).addScaledVector(b,Math.sin(t)),lift),u:a.clone().multiplyScalar(Math.cos(t)).addScaledVector(b,Math.sin(t)).normalize()})}
  for(let k=0;k<3;k++){const q=P.map(x=>x.p.clone());for(let i=1;i<n;i++)P[i].p.lerp(q[i-1].clone().add(q[i+1]).multiplyScalar(.5),.6)}
  const m=new Mesh3();let L=0;P.forEach((x,i)=>{if(i)L+=x.p.distanceTo(P[i-1].p);const e=[[-1,0],[-1,1],[1,1],[1,0]];for(const[s,h]of e){const q=x.p.clone().addScaledVector(nn,s*w/2).addScaledVector(x.u,h*.007-.004);m.v(q.x,q.y,q.z,(s+1)*w*4,L*8,col)}});for(let i=0;i<n;i++)for(let j=0;j<3;j++){const o=i*4+j;m.tri(o,o+1,o+4,o+1,o+5,o+4)}return m.geo()}
export class Gear{
  constructor(scene,shading){this.scene=scene;this.S=shading;this.kinds={};this.fits={};
    this.mat=shading.use(pbr('nylon',{vc:true,rep:[1,1],side:THREE.DoubleSide}));this.scarf=shading.use(pbr('scarf',{vc:true,rep:[1,1],side:THREE.DoubleSide}));this.led=shading.use(glow(0x52ff5c,9));
    const aerial=(x,y,z,h)=>tint(tube([V(x,y,z),V(x,y+h*.5,z-.005),V(x+.02,y+h,z-.03)],t=>.004*(1-t*.6),5),S);
    this.def('radio',join([tint(pillow(.10,.20,.055,.35,12,2),K),tint(box(.092,.05,.06,0,.085,-.002,{s:3}),D),tint(at(lathe([[0,0],[.009,0],[.009,.02],[0,.02]],8),.03,.105,0),S),aerial(-.03,.10,0,.42),tint(at(pillow(.03,.075,.03,.5,8,1),-.075,.02,-.01),S)]),40,true);
    this.def('pack',join([tint(pillow(.33,.44,.19,.42,18,3),O),tint(at(pillow(.25,.17,.08,.45,14,2),0,-.09,-.11),O),tint(at(pillow(.31,.13,.21,.5,16,2),0,.17,-.005),K),tint(at(pillow(.07,.20,.09,.5,10,2),.185,-.07,-.01),K),tint(at(pillow(.07,.20,.09,.5,10,2),-.185,-.07,-.01),K),tint(at(lathe([[0,-.2],[.06,-.2],[.062,.2],[0,.2]],14,[3,3]),0,-.27,-.02,0,0,Math.PI/2),[.24,.21,.15]),...[-.08,.08].flatMap(x=>[tint(box(.022,.36,.008,x,.03,-.105,{s:3}),D),tint(box(.03,.02,.014,x,.10,-.112),S)]),aerial(.12,.2,.02,.36)]),70,true);
    this.def('pouch',join([tint(pillow(.085,.125,.052,.35,12,2),K),tint(at(pillow(.092,.055,.060,.4,10,2),0,.045,.002),O),tint(box(.018,.03,.008,0,.012,.028),S)]),34);
    this.def('canteen',join([tint(pillow(.115,.155,.07,.6,14,2),O),tint(at(lathe([[0,0],[.018,0],[.018,.03],[.014,.034],[0,.034]],12),0,.075,0),S),tint(box(.10,.018,.075,0,.02,0,{s:3}),D)]),34);
    this.def('knee',join([tint(pillow(.125,.165,.06,.6,14,2),K),tint(at(pillow(.095,.115,.05,.55,12,1),0,.0,.016),S),...[-.05,.05].map(y=>tint(at(new THREE.TorusGeometry(.066,.006,5,20),0,y,-.055,Math.PI/2,0,0,[1,1,2.6]),D))]),34);
    this.def('goggles',join([tint(pillow(.165,.062,.045,.5,16,1),S),...[-.038,.038].map(x=>tint(at(pillow(.066,.042,.03,.7,12,1),x,0,.012),[.16,.12,.05]))]),26);
    this.def('handset',join([tint(pillow(.058,.12,.036,.3,10,1),S),tint(box(.04,.03,.004,0,.02,.019),[.13,.14,.13]),tint(at(lathe([[0,0],[.007,0],[.005,.1],[0,.1]],7),.018,.055,0),S),tint(tube([V(0,.05,.01),V(.03,.14,.05),V(.05,.26,.075),V(.03,.36,.075)],.0035,5),S)]),30);
    this.def('satchel',join([tint(pillow(.30,.23,.095,.3,16,2),B),tint(at(pillow(.31,.15,.105,.32,14,2),0,.045,.004),B.map(x=>x*.85)),...[-.08,.08].map(x=>join([tint(box(.02,.13,.007,x,.02,.056,{s:3}),[.17,.11,.065]),tint(box(.028,.022,.01,x,-.04,.058),[.42,.36,.22])]))]),70,true);
    this.def('leds',white(new THREE.SphereGeometry(.0055,8,6)),30,false,this.led)}
  def(k,geo,far,cast=false,mat=this.mat){const im=new THREE.InstancedMesh(geo,mat,24);im.count=0;im.visible=false;im.frustumCulled=false;im.castShadow=cast;im.receiveShadow=true;im.matrixAutoUpdate=false;this.scene.add(im);this.kinds[k]={im,far,n:0}}
  // called once for a fresh figure standing at the origin in its rest pose
  dress(p){const n=p.name;p.gear=[];const list=this.fits[n]??=this.fit(p,n);for(const[k,bone,M]of list)p.gear.push({k:this.kinds[k],b:p.B[bone],M})}
  fit(p,n){const F=new Fit(p),out=[],inv={},r=rng(n.length*31+n.charCodeAt(n.length-1));const add=(k,bone,pos,yaw=0,pitch=0,roll=0,s=1)=>{const b='Bip01_'+bone;inv[b]??=p.B[b].matrixWorld.clone().invert();out.push([k,b,inv[b].clone().multiply(new THREE.Matrix4().compose(pos,new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch,yaw,roll,'YXZ')),V(s,s,s)))])};
    const own=(name,geo,bone,mat,far,cast)=>{const k=name+n;this.def(k,geo,far,cast,mat);add(k,bone,V())};const around=(y,a,l)=>F.hit(V(0,y,0),V(Math.sin(a),0,Math.cos(a)),l);
    if(n.startsWith('guard')){const d=n==='guard_d';
      if(d){add('pack','Spine2',F.hit(V(0,1.20,0),V(0,0,-1),.085),0,-.05);const s=[-.115,.115].map(x=>strap(F,V(x,1.24,-.01),V(0,1,0),V(0,0,1),.05,.010,K));own('straps',join(s),'Spine2',this.mat,50,false)}
      else{add('radio','Spine2',F.hit(V(.10,1.30,0),V(0,0,-1),.022),0,-.06);const q=F.hit(V(.10,1.30,0),V(0,0,-1),.055);add('leds','Spine2',V(q.x+.028,q.y+.10,q.z+.004))}
      for(const[a,s]of[[.42,1],[-.50,1],[1.05,.95],[-1.12,.95]])add('pouch','Pelvis',around(.975,a,.020),a,.02,0,s);const c=2.35;add('canteen','Pelvis',around(.955,-c,.03),-c);
      for(const[s,x]of[['L',.095],['R',-.095]]){const q=F.hit(V(x,.495,0),V(0,0,1),.008);add('knee',s+'_Calf',q)}
      if(n==='guard_c'||n==='guard_a')add('goggles','Head',F.hit(V(0,1.765,0),V(0,.12,1),.012),0,-.30);
      if(n==='guard_b'||d){ // checked scarf, wound loosely with a fall of cloth on the chest
        const m=new Mesh3(),N=36,M=9;for(let i=0;i<=N;i++){const a=i/N*6.2832,q=F.hit(V(0,1.49,-.005),V(Math.sin(a),0,Math.cos(a)),0),rr=Math.min(.105,Math.max(.066,Math.hypot(q.x,q.z)));for(let j=0;j<=M;j++){const b=j/M*6.2832,f=1+.16*Math.sin(b*3+a*2)+.10*Math.sin(a*7+b);const R=rr+.020+.024*f*Math.cos(b);m.v(Math.sin(a)*R,1.468+.040*f*Math.sin(b)-.022*Math.cos(a),Math.cos(a)*R-.005,a*.55,b*.10)}}for(let i=0;i<N;i++)for(let j=0;j<M;j++){const o=i*(M+1)+j;m.tri(o,o+M+1,o+1,o+1,o+M+1,o+M+2)}
        const base=m.p.length/3,nu=12,nv=9;for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const v=j/nv,u=(i/nu-.5)*2,x=u*.115*(1-v*.86)+.012*v,y=1.455-v*.20-.02*Math.abs(u)*(1-v);const q=F.hit(V(x,y,0),V(0,0,1),.018+.010*Math.sin(u*7+v*3)+.012*(1-v));m.v(x,y,q.z,(u+1)*.45,v*.6)}for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const o=base+j*(nu+1)+i;m.tri(o,o+nu+1,o+1,o+1,o+nu+1,o+nu+2)}own('scarf',m.geo(),'Spine2',this.scarf,60,true)}}
    else if(n==='officer'){const q=around(1.0,1.75,.022);add('handset','Pelvis',q,1.75);add('leds','Pelvis',around(1.055,1.70,.045));for(const a of[-.9])add('pouch','Pelvis',around(1.0,a,.02),a,0,0,.8)}
    else if(n==='contact'||n==='civ_b'){const s=n==='contact'?1:-1;const u=V(-.52*s,1,0).normalize();own('strap',strap(F,V(.015*s,1.16,0),u,V(0,0,1),.036,n==='contact'?.020:.010,B.map(x=>x*.7)),'Spine1',this.mat,50,false);const a=1.75*s;add('satchel','Pelvis',around(.88,a,.045),a,.05)}
    return out}
  update(people,cam){for(const k in this.kinds)this.kinds[k].n=0;const M=this._m??=new THREE.Matrix4(),c=cam.position,z=Math.max(1,60/cam.fov);
    for(const p of people){if(!p.gear||!p.root.visible)continue;const d=p.B.Bip01_Pelvis.matrixWorld.elements,dist=Math.hypot(d[12]-c.x,d[13]-c.y,d[14]-c.z)/z;for(const g of p.gear){const k=g.k;if(dist>k.far||k.n>=24)continue;k.im.setMatrixAt(k.n++,M.multiplyMatrices(g.b.matrixWorld,g.M))}}
    for(const k in this.kinds){const{im,n}=this.kinds[k];im.count=n;im.visible=n>0;if(n)im.instanceMatrix.needsUpdate=true}}
}
