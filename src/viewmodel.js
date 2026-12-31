// What you see of yourself: arms and weapon, drawn with their own field of view, moved by springs.
import * as THREE from 'three';
import {clone} from 'three/examples/jsm/utils/SkeletonUtils.js';
import {Hand,GRIPS,hold} from './people.js';
import {bake} from './assets.js';
import {pbr,lathe,join,at,white,box} from './proc.js';
import {settings} from './settings.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),lerp=THREE.MathUtils.lerp,ss=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
const POSE={
  carbine:{hip:[.082,-.158,-.335],hr:[.0,.035,.02],ads:[0,-.0776,-.215],ar:[-.0134,0,0],fov:52,afov:33,run:[.055,-.135,-.36],rr:[-.10,.72,-.35],muzzle:[0,.03,-.545],eject:[.02,.035,.02]},
  pistol:{hip:[.095,-.155,-.40],hr:[.0,.05,.03],ads:[0,-.0770,-.40],ar:[0,0,0],fov:52,afov:40,run:[.09,-.26,-.30],rr:[-.75,.25,.0],muzzle:[0,.061,-.305],eject:[.018,.08,-.02]},
};
class Spring{constructor(k,c){this.k=k;this.c=c;this.x=V();this.v=V()}step(dt,t){const n=Math.min(4,Math.ceil(dt/.008)),h=dt/n;for(let i=0;i<n;i++){for(const a of['x','y','z']){this.v[a]+=((t?t[a]:0)-this.x[a])*this.k*h-this.v[a]*this.c*h;this.x[a]+=this.v[a]*h}}return this.x}}
export class ViewModel{
  constructor(G){this.G=G;const{assets:A,shading:S,scene}=G;this.space=new THREE.Matrix4();this.guns={};this.ads=0;this.raise=0;this.run=0;this.low=0;this.pos=new Spring(130,17);this.rot=new Spring(120,15);this.sway=new Spring(70,13);this.t=0;this.reload=null;this.jab=0;this.meshes=[];this.id=null;
    const add=(geo,mat)=>{mat=mat.clone();mat.envMapIntensity=1.5;S.use(mat);const m=new THREE.Mesh(geo,mat);m.matrixAutoUpdate=false;m.matrixWorldAutoUpdate=false;m.frustumCulled=false;m.receiveShadow=true;m.visible=false;scene.add(m);this.meshes.push(m);return m};
    const get=(model,node)=>{const o=[];const r=A.models[model].scene.getObjectByName(node);r.traverse(x=>{if(x.isMesh)o.push({g:bake(x),m:x.material})});return o};
    { // carbine: the rear sight plate goes, a soft ring stands in for the out-of-focus aperture
      const parts=[];for(const n of['body','bolt','mag'])for(const p of get('carbine',n)){let g=p.g;if(n==='body'){const a=g.attributes.position,i=g.index.array,o=[];for(let k=0;k<i.length;k+=3){let c=0,z=0,y=-1,q=0;for(let j=0;j<3;j++){const v=i[k+j];z+=a.getZ(v)/3;y=Math.max(y,a.getY(v));q=Math.max(q,Math.abs(a.getX(v)))}if(!(z>.02&&z<.105&&y>.0545&&q<.0185))o.push(i[k],i[k+1],i[k+2])}g.setIndex(o)}const m=add(g,p.m);m.material.color.multiplyScalar(1.7);m.material.side=THREE.DoubleSide;m.material.shadowSide=THREE.FrontSide;parts.push({m,n})}
      const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),gr=x.createRadialGradient(64,64,22,64,64,62);gr.addColorStop(0,'rgba(8,8,9,0)');gr.addColorStop(.35,'rgba(8,8,9,.72)');gr.addColorStop(.6,'rgba(8,8,9,.66)');gr.addColorStop(1,'rgba(8,8,9,0)');x.fillStyle=gr;x.fillRect(0,0,128,128);
      const ring=new THREE.Mesh(new THREE.PlaneGeometry(.036,.036).translate(0,.0776,.066),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false,fog:false}));ring.matrixAutoUpdate=ring.matrixWorldAutoUpdate=false;ring.frustumCulled=false;ring.visible=false;ring.renderOrder=8;scene.add(ring);this.ring=ring;this.guns.carbine=parts}
    {const parts=[];const R=new THREE.Matrix4().makeRotationY(Math.PI/2);for(const n of['pistol_body_L0','pistol_slide_L0','pistol_mag_L0'])for(const p of get('pistol',n)){if(n.includes('mag'))p.g.translate(.100,-.146,0);p.g.applyMatrix4(R);const m=add(p.g,p.m);m.material.color.multiplyScalar(1.5);parts.push({m,n:n.includes('mag')?'mag':n.includes('slide')?'bolt':'body'})}
      const can=new THREE.CylinderGeometry(.0145,.0145,.13,20);can.rotateX(Math.PI/2);can.translate(0,.0605,-.235);const m=add(can,new THREE.MeshStandardMaterial({color:0x2c2d2e,roughness:.62,metalness:.6}));parts.push({m,n:'body'});this.guns.pistol=parts}
    { // arms cut from the survey-engineer figure
      const g=clone(A.models.civ_a.scene);let src;this.B={};g.traverse(o=>{if(/^Bip01/.test(o.name))this.B[o.name]=o;if(o.isSkinnedMesh&&/L0/.test(o.name))src=o});g.updateMatrixWorld(true);const sk=src.skeleton,arm=new Set();sk.bones.forEach((b,i)=>{if(/_(UpperArm|Forearm|Hand|Finger|ForeTwist)/.test(b.name))arm.add(i)});
      const q=src.geometry,si=q.attributes.skinIndex,sw=q.attributes.skinWeight,ix=q.index.array,out=[];const w=i=>{let s=0;for(let k=0;k<4;k++)if(arm.has(si.getComponent(i,k)))s+=sw.getComponent(i,k);return s};for(let k=0;k<ix.length;k+=3)if(Math.min(w(ix[k]),w(ix[k+1]),w(ix[k+2]))>.55)out.push(ix[k],ix[k+1],ix[k+2]);
      const geo=q.clone();geo.setIndex(out);const mat=src.material.clone();mat.envMapIntensity=1.15;S.use(mat);const m=new THREE.SkinnedMesh(geo,mat);m.bindMode='detached';m.bind(sk,src.bindMatrix);m.bindMatrixInverse.copy(src.bindMatrix).invert();m.frustumCulled=false;m.receiveShadow=true;m.matrixAutoUpdate=m.matrixWorldAutoUpdate=false;m.visible=false;scene.add(m);this.arms=m;this.srcW=src.bindMatrix.clone();
      this.body=new THREE.Group();this.body.add(g);this.body.updateMatrixWorld(true);this.dressArms(src,out,scene,S);this.R=new Hand(this.B,'R');this.L=new Hand(this.B,'L');this.body.rotation.y=Math.PI;this.body.position.set(0,-1.655,.055);this.body.updateMatrixWorld(true);this.q0=new Map(Object.values(this.B).map(b=>[b,b.quaternion.clone()]))}
  }
  // half-finger gloves grown from the hands themselves, and a watch fitted to the wrist
  dressArms(src,tris,scene,S){const g=src.geometry,sk=src.skeleton,si=g.attributes.skinIndex,sw=g.attributes.skinWeight,n=g.attributes.position.count,v=V(),hand=sk.bones.map(b=>/Hand|Finger/.test(b.name)),tip=sk.bones.map(b=>/Finger\d[2]/.test(b.name)||/Finger01/.test(b.name)&&false);const wt=(f,i)=>{let s=0;for(let k=0;k<4;k++)if(f[si.getComponent(i,k)])s+=sw.getComponent(i,k);return s};
    const out=[];for(let k=0;k<tris.length;k+=3){const q=[tris[k],tris[k+1],tris[k+2]];if(Math.min(...q.map(i=>wt(hand,i)))>.30&&Math.max(...q.map(i=>wt(tip,i)))<.35)out.push(...q)}
    const G=g.clone(),p=G.attributes.position.clone(),N=G.attributes.normal,uv=new Float32Array(n*2);const wp=(i)=>src.getVertexPosition(i,v).applyMatrix4(src.matrixWorld);sk.update();const s=src.bindMatrix.getMaxScaleOnAxis();const c=V(),m3=new THREE.Vector3();for(let i=0;i<n;i++){m3.fromBufferAttribute(N,i);p.setXYZ(i,p.getX(i)+m3.x*.0024/s,p.getY(i)+m3.y*.0024/s,p.getZ(i)+m3.z*.0024/s)}for(let i=0;i<n;i++){wp(i);uv[i*2]=(v.x+v.z*.7)*7;uv[i*2+1]=(v.y+v.z*.7)*7}
    G.setAttribute('position',p);G.setAttribute('uv',new THREE.BufferAttribute(uv,2));G.deleteAttribute('tangent');G.setIndex(out);const mat=pbr('glove',{color:0xffffff,side:THREE.DoubleSide});mat.envMapIntensity=1.2;S.use(mat);const m=new THREE.SkinnedMesh(G,mat);m.bindMode='detached';m.bind(sk,src.bindMatrix);m.bindMatrixInverse.copy(src.bindMatrix).invert();m.frustumCulled=false;m.receiveShadow=true;m.matrixAutoUpdate=m.matrixWorldAutoUpdate=false;m.visible=false;scene.add(m);this.gloves=m;
    // watch: axis along the forearm, face on the back of the wrist
    const F=this.B.Bip01_L_Forearm,W=V().setFromMatrixPosition(this.B.Bip01_L_Hand.matrixWorld),E=V().setFromMatrixPosition(F.matrixWorld),ax=E.clone().sub(W).normalize();const palm=new Hand(this.B,'L').palm.clone();const up=palm.negate().addScaledVector(ax,palm.dot(ax)).normalize();up.addScaledVector(ax,-up.dot(ax)).normalize();const sd=V().crossVectors(up,ax).normalize();const o=W.clone().addScaledVector(ax,.040);let ru=0,rs=0,cu=0,cs=0,k=0;for(const i of new Set(tris)){wp(i).sub(o);if(Math.abs(v.dot(ax))<.012){const a=v.dot(up),b=v.dot(sd);if(Math.hypot(a,b)<.09){cu+=a;cs+=b;k++}}}cu/=k||1;cs/=k||1;for(const i of new Set(tris)){wp(i).sub(o);if(Math.abs(v.dot(ax))<.012&&Math.hypot(v.dot(up)-cu,v.dot(sd)-cs)<.07){ru=Math.max(ru,Math.abs(v.dot(up)-cu));rs=Math.max(rs,Math.abs(v.dot(sd)-cs))}}ru+=.0035;rs+=.0035;
    const loc=new THREE.Matrix4().makeBasis(sd,up,ax).setPosition(o.addScaledVector(up,cu).addScaledVector(sd,cs)).premultiply(F.matrixWorld.clone().invert());const band=[];for(let i=0;i<=1;i++)band.push([1.0,i?.011:-.011],[1.05,i?.010:-.010]);
    const ring=lathe([[1,-.0105],[1.055,-.0095],[1.055,.0095],[1,.0105],[1,-.0105]],32,[6,1]);ring.rotateX(Math.PI/2);ring.scale(rs,ru,1);const casing=lathe([[0,0],[.0195,0],[.0205,.002],[.0205,.0075],[.0185,.0095],[.0165,.0095],[.0162,.0082],[0,.0082]],26,[2,1]);casing.translate(0,ru-.001,0);const crown=box(.004,.004,.005,.0215,ru+.004,0);
    const mk=(geo,mt)=>{mt.envMapIntensity=1.3;S.use(mt);const x=new THREE.Mesh(geo,mt);x.matrixAutoUpdate=x.matrixWorldAutoUpdate=false;x.frustumCulled=false;x.receiveShadow=true;x.visible=false;scene.add(x);return x};
    const cv=document.createElement('canvas');cv.width=cv.height=128;this.wc=cv;const T=new THREE.CanvasTexture(cv);T.colorSpace=THREE.SRGBColorSpace;const dial=new THREE.CircleGeometry(.0163,28);dial.rotateX(-Math.PI/2);dial.rotateY(Math.PI/2);dial.translate(0,ru+.0076,0);
    this.watch=[mk(ring,pbr('nylon',{color:0x4c4a3e,vc:true})),mk(join([casing,crown]),new THREE.MeshStandardMaterial({color:0x3a3b3a,roughness:.42,metalness:.75,vertexColors:true})),mk(dial,new THREE.MeshStandardMaterial({color:0x050605,roughness:.25,emissive:0xffffff,emissiveMap:T,emissiveIntensity:1.6}))];this.wT=T;this.wLoc=loc;this.wBone=F}
  extras(){this.gloves.visible=this.arms.visible;this.gloves.matrixWorld.copy(this.arms.matrixWorld);const M=this._w??=new THREE.Matrix4();M.multiplyMatrices(this.space,this.wBone.matrixWorld).multiply(this.wLoc);for(const m of this.watch){m.visible=this.arms.visible;m.matrixWorld.copy(M)}
    const min=996+(this.G.mission?.stats.t||0)/60|0;if(min!==this.wMin){this.wMin=min;const x=this.wc.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,128,128);x.fillStyle='#8fe8b0';x.textAlign='center';x.textBaseline='middle';x.font='600 46px "Barlow Condensed",sans-serif';x.fillText(`${min/60|0}:${String(min%60).padStart(2,'0')}`,64,66);x.fillRect(64-26,96,52*(min%60)/60,4);x.font='500 17px "Barlow Condensed",sans-serif';x.fillText('N 270',64,32);this.wT.needsUpdate=true}}
  equip(id){if(this.id===id)return;this.next=id;if(!this.id){this.id=id;this.next=null;this.raise=0}}
  holster(){this.next=null;this.id=null;this.hide()}
  hide(){for(const m of this.meshes)m.visible=false;this.arms.visible=false;this.ring.visible=false;this.gloves.visible=false;for(const m of this.watch)m.visible=false}
  shot(d,ads){const k=d.kick,s=(Math.random()-.5)*2*d.side;this.pos.v.z+=(1.05+.35*k)*(ads?.55:.9);this.pos.v.y+=.10*k*(ads?.6:1);this.rot.v.x+=(ads?.55:1.5)*k;this.rot.v.y+=s*(ads?.7:1.5);this.rot.v.z+=s*1.8;this.bolt=1}
  startReload(T,empty){this.reload={t:0,T,empty,c:0}}
  strike(){this.jab=1}
  get busy(){return!!this.reload||this.jab>.2||this.next}
  // both hands on the steering wheel, seen from the driver's seat
  drive(cam,jeep){this.hide();const W=new THREE.Matrix4().copy(cam.matrixWorld).invert().multiply(jeep.obj.matrixWorld);for(const[bn,q]of this.q0)bn.quaternion.copy(q);const B=W.clone().multiply(new THREE.Matrix4().makeRotationY(Math.PI).setPosition(-.37,-.115,.13));B.decompose(this.body.position,this.body.quaternion,V());this.body.updateMatrixWorld(true);
    jeep.wheel.updateMatrix();const M=W.multiply(jeep.wheel.matrix).multiply(new THREE.Matrix4().makeRotationZ(Math.max(-.7,Math.min(.7,jeep.steer*2))));const dn=V(0,-1,0).applyQuaternion(cam.quaternion.clone().invert());const side=s=>dn.clone().add(V(s*.8,0,.1).applyQuaternion(this.body.quaternion).multiply(V(-1,1,-1)));
    hold(this.R,{p:[.188,.055,0],f:[-.05,.12,-1],n:[-1,0,.1],c:1.35,i:1.2},M,side(1));hold(this.L,{p:[-.188,.055,0],f:[.05,.12,-1],n:[1,0,.1],c:1.35,i:1.2},M,side(-1));this.space.copy(cam.matrixWorld);this.arms.visible=true;this.arms.matrixWorld.multiplyMatrices(this.space,this.srcW);this.extras()}
  // cam: the finished camera for this frame
  update(dt,cam,st){
    this.t+=dt;if(!this.id||st.hide){this.hide();return}
    if(this.next){this.raise-=dt/.22;if(this.raise<=0){this.id=this.next;this.next=null;this.raise=0;this.reload=null}}else this.raise=Math.min(1,this.raise+dt/.32);
    const P=POSE[this.id],up=ss(0,1,this.raise);const adsT=st.aim&&!this.reload&&!this.next&&!st.sprint&&this.jab<.1&&this.raise>.8?1:0;const at=st.aimTime||.22;this.ads=Math.min(1,Math.max(0,this.ads+(adsT?dt/at:-dt/(at*.8))));const a=ss(0,1,this.ads);this.adsK=a;
    this.run+=((st.sprint?1:0)-this.run)*(1-Math.exp(-9*dt));this.low+=((st.near?1:0)*(1-a)-this.low)*(1-Math.exp(-10*dt));this.jab=Math.max(0,this.jab-dt/.42);this.bolt=Math.max(0,(this.bolt||0)-dt*18);
    const sw=this.sway.step(dt,V(Math.max(-1,Math.min(1,-st.lx*.0042/Math.max(dt,.004)*.016)),Math.max(-1,Math.min(1,st.ly*.0042/Math.max(dt,.004)*.016)),0));const pk=this.pos.step(dt),rk=this.rot.step(dt);
    const b=st.bob,bk=Math.min(1,st.speed/3)*(1-a*.86)*settings.bob,t=this.t,br=(1-a*.72)*(1+(1-st.stamina)*2.2);
    const pos=V(),rot=V();for(const[i,k]of['x','y','z'].entries()){pos[k]=lerp(lerp(P.hip[i],P.ads[i],a),P.run[i],this.run);rot[k]=lerp(lerp(P.hr[i],P.ar[i],a),P.rr[i],this.run)}
    pos.x+=Math.cos(b)*.0085*bk*(1+this.run*1.6)+Math.sin(t*.9)*.0016*br+sw.x*.03*(1-a*.8);pos.y+=-Math.abs(Math.sin(b))*.010*bk*(1+this.run*1.5)+Math.sin(t*1.7)*.0022*br+sw.y*.022*(1-a*.8);
    rot.x+=Math.sin(b*2)*.012*bk+sw.y*.10*(1-a*.6)+Math.sin(t*1.7)*.003*br+rk.x;rot.y+=Math.cos(b)*.018*bk+sw.x*.16*(1-a*.6)+rk.y;rot.z+=sw.x*.12*(1-a*.5)+Math.sin(b)*.016*bk+rk.z;pos.x+=pk.x;pos.y+=pk.y;pos.z+=pk.z;
    pos.y-=(1-up)*.26;rot.x-=(1-up)*.9;rot.x+=this.low*.55;rot.y+=this.low*.25;pos.z+=this.low*.09;pos.y-=this.low*.03;pos.y-=st.land*.03;rot.x-=st.land*.03;rot.z-=st.lean*.03;
    if(this.jab>0){const j=Math.sin(Math.min(1,(1-this.jab)*1.5)*Math.PI);pos.z-=j*.16;pos.x-=j*.08;rot.y+=j*.9;rot.z-=j*.35;pos.y+=j*.05}
    let mag=0,magShow=true,left=GRIPS[this.id].L,curl;const r=this.reload;
    if(r){r.t+=dt/r.T;const u=r.t,tilt=ss(0,.14,u)*(1-ss(.80,1,u));if(this.id==='carbine'){rot.z+=tilt*.38;rot.x+=tilt*.20;pos.y+=tilt*.035;pos.x-=tilt*.03}else{rot.z-=tilt*.30;rot.x+=tilt*.34;pos.y+=tilt*.05;pos.x-=tilt*.03}
      const out=ss(.22,.38,u),inn=ss(.44,.60,u);mag=out*(1-inn);magShow=!(u>.38&&u<.44);const mp=this.id==='carbine'?[-.012,-.10,-.06]:[-.01,-.05,.012];const go=ss(.04,.18,u)*(1-ss(r.empty?.86:.66,r.empty?.98:.84,u));const tgt=[mp[0]-mag*.05,mp[1]-mag*.24,mp[2]+mag*.10];const bo=r.empty?ss(.64,.71,u)*(1-ss(.80,.86,u)):0;const bp=this.id==='carbine'?[-.045,.045,.03]:[-.02,.085,.01];const p=left.p.map((v,i)=>lerp(lerp(v,tgt[i],go),bp[i],bo));left={...left,p,f:left.f.map((v,i)=>lerp(v,[.35,.35,-.9][i],go)),n:left.n.map((v,i)=>lerp(v,[1,.25,.1][i],go)),c:lerp(left.c,.85,go)};
      const s=this.G.audio;const cue=(k,at,f)=>{if(u>at&&!(r.c&k)){r.c|=k;f()}};cue(1,.20,()=>s.play('reload1',{vol:.42}));cue(2,.56,()=>s.play('click',{vol:.5,rate:.8}));if(r.empty)cue(4,.76,()=>s.play('reload2',{vol:.42}));if(u>=1)this.reload=null}
    const M=new THREE.Matrix4().compose(pos,new THREE.Quaternion().setFromEuler(new THREE.Euler(rot.x,rot.y,rot.z,'YXZ')),V(1,1,1));this.M=M;
    // arms, solved in camera space
    for(const[bn,q]of this.q0)bn.quaternion.copy(q);this.body.quaternion.set(0,1,0,0);this.body.position.set(pos.x*.25,-1.655-this.run*.04+pos.y*.12+a*.02,.055-a*.02);this.body.updateMatrixWorld(true);
    hold(this.R,GRIPS[this.id].R,M,V(.75,-1,.25),{pull:st.trigger?1:0});hold(this.L,left,M,V(-.62,-1,.12));
    // own field of view: squeeze sideways and up so the weapon keeps its shape while the world zooms
    const vf=lerp(P.fov,P.afov,a)*Math.PI/360,k=Math.tan(cam.fov*Math.PI/360)/Math.tan(vf);this.space.makeScale(k,k,1).premultiply(cam.matrixWorld);this.k=k;
    this.arms.visible=true;this.arms.matrixWorld.multiplyMatrices(this.space,this.srcW);this.extras();
    const show=this.guns[this.id];for(const m of this.meshes)m.visible=false;for(const{m,n}of show){m.visible=n!=='mag'||magShow;m.matrixWorld.multiplyMatrices(this.space,M);if(n==='mag'&&mag>0)m.matrixWorld.multiply(new THREE.Matrix4().makeTranslation(-mag*.05,-mag*.24,mag*.10));if(n==='bolt')m.matrixWorld.multiply(new THREE.Matrix4().makeTranslation(0,0,(this.id==='pistol'?.032:.05)*(this.bolt+(st.empty?.9:0)>1?1:this.bolt+(st.empty?.9:0))))}
    this.ring.visible=this.id==='carbine'&&a>.4;if(this.ring.visible){this.ring.material.opacity=ss(.4,.95,a);this.ring.matrixWorld.multiplyMatrices(this.space,M)}
    this.muzzle=(this.muzzle||V()).fromArray(P.muzzle).applyMatrix4(M).applyMatrix4(this.space);this.eject=(this.eject||V()).fromArray(P.eject).applyMatrix4(M).applyMatrix4(this.space);
  }
}
