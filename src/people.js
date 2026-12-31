// Animated people: recorded walk and idle clips, arms placed on the weapon by two-bone reach, and a falling body when hit.
import * as THREE from 'three';
import {Gear} from './gear.js';
import {clone} from 'three/examples/jsm/utils/SkeletonUtils.js';
const V=()=>new THREE.Vector3(),Q=()=>new THREE.Quaternion(),t1=V(),t2=V(),t3=V(),t4=V(),t5=V(),q1=Q(),q2=Q(),q3=Q(),m1=new THREE.Matrix4();
const FACE=/Caninus|Cheek|Eye|Masseter|Mouth|Lip|Jaw|Tongue|Nose|eyebrow/i;
export const bw=(b,q)=>{b.matrixWorld.decompose(t5,q,t4.clone());return q};
// turn a bone by a world-space rotation
export function turnWorld(b,dq){bw(b,q1);q1.premultiply(dq);bw(b.parent,q2);b.quaternion.copy(q2.invert().multiply(q1));b.updateWorldMatrix(false,true)}
export function setWorldQuat(b,q){bw(b.parent,q2);b.quaternion.copy(q2.invert().multiply(q));b.updateWorldMatrix(false,true)}
const pos=(b,v)=>v.setFromMatrixPosition(b.matrixWorld);
// measures how one hand is built so it can be laid on a grip, and which way its fingers close
export class Hand{
  constructor(B,s){this.s=s;const n=k=>B[`Bip01_${s}_${k}`];this.up=n('UpperArm');this.fore=n('Forearm');this.hand=n('Hand');this.tw=n('ForeTwist');const w=pos(this.hand,V()),mid=pos(n('Finger2'),V()),i=pos(n('Finger1'),V()),l=pos(n('Finger4'),V());
    const f=mid.sub(w).normalize(),a=i.sub(l).normalize();a.addScaledVector(f,-a.dot(f)).normalize();const nn=V().crossVectors(f,a);if(s==='R')nn.negate(); // out of the palm
    this.basis=(f2,n2,q)=>{const f3=f2.clone().normalize(),n3=n2.clone().addScaledVector(f3,-n2.dot(f3)).normalize(),a3=V().crossVectors(f3,n3);return q.setFromRotationMatrix(m1.makeBasis(f3,n3,a3))};
    this.off=this.basis(f,nn,Q()).invert().multiply(bw(this.hand,Q()));this.palm=nn.clone();
    const ax=V().crossVectors(f,nn).normalize();this.fing=[];for(let k=0;k<5;k++)for(const j of['','1','2']){const b=n('Finger'+k+j);if(!b)continue;const la=ax.clone();if(k===0)la.copy(V().crossVectors(pos(n('Finger02')||b,V()).sub(pos(n('Finger0'),V())).normalize(),nn).normalize());la.applyQuaternion(bw(b,Q()).invert()).normalize();this.fing.push({b,k,j:j===''?0:+j,la,q0:b.quaternion.clone()})}
  }
  curl(v,thumb=.4,index=v){for(const x of this.fing){const a=x.k===0?thumb*[.3,.5,.6][x.j]:(x.k===1?index:v)*[1,1.15,.75][x.j];x.b.quaternion.copy(x.q0).multiply(q1.setFromAxisAngle(x.la,a))}this.hand.updateWorldMatrix(false,true)}
  // wrist to T (world), elbow pushed towards pole, hand turned to q
  reach(T,q,pole){const S=pos(this.up,V()),E=pos(this.fore,V()),W=pos(this.hand,V());const a=S.distanceTo(E),b=E.distanceTo(W);const d=t1.subVectors(T,S);let L=d.length();const mx=(a+b)*.998;const D=d.clone().normalize();if(L>mx)L=mx;const ca=Math.min(1,Math.max(-1,(a*a+L*L-b*b)/(2*a*L)));const p=pole.clone().addScaledVector(D,-pole.dot(D)).normalize();
    const E2=S.clone().addScaledVector(D,ca*a).addScaledVector(p,Math.sqrt(1-ca*ca)*a);turnWorld(this.up,q3.setFromUnitVectors(t2.subVectors(E,S).normalize(),t3.subVectors(E2,S).normalize()));
    pos(this.fore,E);pos(this.hand,W);const T2=S.clone().addScaledVector(D,L);turnWorld(this.fore,q3.setFromUnitVectors(t2.subVectors(W,E).normalize(),t3.subVectors(T2,E).normalize()));setWorldQuat(this.hand,q)}
}
export const GRIPS={ // in weapon space: grip centre, finger direction, palm direction
  ak:{R:{p:[.0,-.015,.158],f:[0,-.35,-1],n:[-1,0,0],c:1.15,i:.75},L:{p:[.004,.03,-.15],f:[1,.12,-.42],n:[-.05,1,.05],c:1.1}},
  carbine:{R:{p:[0,-.062,.104],f:[0,-.35,-1],n:[-1,0,0],c:1.15,i:.75},L:{p:[.015,-.001,-.185],f:[.8,.12,-.65],n:[.12,1,.03],c:.82,t:.85}},
  pistol:{R:{p:[.004,.012,.004],f:[0,-.22,-1],n:[-1,0,0],c:1.25,i:.7},L:{p:[-.016,-.006,-.006],f:[.45,-.35,-1],n:[1,.05,.25],c:1.05}},
};
export function hold(hand,g,M,pole,{pull=0,curl}={}){const wq=q3.setFromRotationMatrix(m1.extractRotation(M)).clone();const f=V().fromArray(g.f).normalize().applyQuaternion(wq),n=V().fromArray(g.n).normalize().applyQuaternion(wq);const p=V().fromArray(g.p).applyMatrix4(M);n.addScaledVector(f,-n.dot(f)).normalize();p.addScaledVector(f,-.085).addScaledVector(n,-.028);const q=hand.basis(f,n,Q()).multiply(hand.off);hand.reach(p,q,pole);hand.curl(curl??g.c,g.t??.55,(g.i??g.c)+pull*.35)}
export class People{
  constructor(assets,shading,scene){this.A=assets;this.S=shading;this.scene=scene;this.clips={};this.mats=new Set();
    for(const a of assets.models.anims.animations){const n=a.name.replace(/^m_/,'').replace(/_01$/,'').replace('_neutral','');const root=a.tracks.find(t=>t.name==='Bip01.position');let dz=0;if(root){const v=root.values;dz=v[v.length-1]-v[2];for(let i=0;i<v.length;i+=3){v[i]=0;v[i+2]=0}}
      const tr=a.tracks.filter(t=>!FACE.test(t.name)&&!/Finger|Toe/.test(t.name)&&(t.name.endsWith('quaternion')||t.name==='Bip01.position'));const c=new THREE.AnimationClip(n,a.duration,tr);c.speed=dz/a.duration;if(!this.clips[n])this.clips[n]=c}
    const ak=assets.models.ak.scene;ak.traverse(o=>{if(o.isMesh){if(/wood/.test(o.material.name)){o.material.color.setRGB(.30,.22,.17);o.material.roughness=.72}else{o.material.color.multiplyScalar(.8);o.material.roughness=Math.max(.5,o.material.roughness)}}});this.S.tree(ak);
    this.guns=['ak'];this.gear=new Gear(scene,shading)}
  gun(n='body'){const g=new THREE.Group(),a=this.A.models.ak.scene.getObjectByName(n).clone();a.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});g.add(a);g.matrixAutoUpdate=false;this.scene.add(g);return g}
  make(name){return new Person(this,name)}
  heat(on){for(const m of this.mats){m.emissive.setScalar(on?1:0);m.emissiveIntensity=on?(m.userData.heat||70):0}}
}
class Person{
  constructor(P,name){this.P=P;const g=this.obj=clone(P.A.models[name].scene);this.name=name;this.B={};this.lod=[];g.traverse(o=>{if(o.isBone||/^Bip01/.test(o.name))this.B[o.name]=o;if(o.isSkinnedMesh){o.frustumCulled=false;o.castShadow=o.receiveShadow=true;this.lod[/L1/.test(o.name)?1:0]=o;P.S.use(o.material);o.material.envMapIntensity=.9;if(o.material.emissive)P.mats.add(o.material)}});
    this.root=new THREE.Group();this.root.add(g);P.scene.add(this.root);this.root.updateMatrixWorld(true);P.gear.dress(this);this.R=new Hand(this.B,'R');this.L=new Hand(this.B,'L');this.R.curl(.35,.3);this.L.curl(.35,.3);
    this.mx=new THREE.AnimationMixer(g);this.act={};this.cur=null;this.pitch=0;this.twist=0;this.aim=0;this.lodI=-1;this.setLod(0);this.gun=null;this.flinch=0;this.acc=Math.random()*.03}
  setLod(i){if(i===this.lodI)return;this.lodI=i;this.lod.forEach((m,k)=>m.visible=k===i)}
  play(n,{fade=.28,rate=1,at}={}){if(this.cur!==n){const c=this.P.clips[n];if(!c)return;const a=this.act[n]??=this.mx.clipAction(c);a.reset();a.time=at??Math.random()*c.duration;a.fadeIn(fade).play();if(this.cur)this.act[this.cur].fadeOut(fade);this.cur=n}this.act[n].timeScale=rate}
  // move speed in m/s picks the clip; the clip rate follows so feet stay planted
  locomote(v,crouch){if(v<.15)return this.play(crouch?'crouch_idle':this.idle||'idle_breathe');const n=v<1.0?'walk_stroll':v<1.75?'walk':v<2.7?'run_slow':v<4?'run':'run_fast';this.play(n,{rate:v/this.P.clips[n].speed})}
  arm(kind='ak'){this.gun=this.P.gun();this.gunL=this.P.gun('low');this.gunL.visible=false;this.kind=kind;this.M=new THREE.Matrix4();return this}
  update(dt,dist,seen=true){this.root.visible=seen;if(this.gun){const l=dist>9;this.gun.visible=seen&&!l;this.gunL.visible=seen&&l;if(l)this.gunL.matrix.copy(this.gun.matrix),this.gunL.matrixWorldNeedsUpdate=true}
    if(this.doll){this.doll.step(dt);return}
    this.setLod(dist<11?0:1);this.acc+=dt;const every=dist<35?0:dist<90?.045:.12;if(this.acc<every)return;const d=this.acc;this.acc=0;
    this.mx.update(d);this.flinch=Math.max(0,this.flinch-d*3);const b=this.B;
    this.root.updateMatrixWorld(true);const yaw=this.root.rotation.y;
    if(this.crouchK>0){} // crouch comes from the clip
    if(this.gun){const right=t1.set(-Math.cos(yaw),0,Math.sin(yaw)).clone(),sp=[b.Bip01_Spine,b.Bip01_Spine1,b.Bip01_Spine2];
      const bend=this.pitch*this.aim-this.flinch*.25+(this.lean||0)*0;const tw=(this.twist*this.aim+.35*this.aim);for(const s of sp){q3.setFromAxisAngle(right,bend/3);turnWorld(s,q3.clone());q3.setFromAxisAngle(t2.set(0,1,0),tw/3);turnWorld(s,q3.clone())}
      if(this.lean){const fw=t2.set(Math.sin(yaw),0,Math.cos(yaw)).clone();for(const s of sp)turnWorld(s,q3.setFromAxisAngle(fw,this.lean*.13).clone())}
      // head keeps looking where the person looks
      const hd=b.Bip01_Head;turnWorld(hd,q3.setFromAxisAngle(t2.set(0,1,0),-.35*this.aim+(1-this.aim)*(this.look||0)).clone());
      const S=pos(b.Bip01_R_UpperArm,V()),C=pos(b.Bip01_Spine2,V());const a=this.aim,ya=yaw+this.twist*a+(1-a)*.75,pi=this.pitch*a+(1-a)*(-.5);
      const dir=V().set(Math.sin(ya)*Math.cos(pi),Math.sin(pi),Math.cos(ya)*Math.cos(pi));const side=V().set(-Math.cos(ya),0,Math.sin(ya)); // to the person's right
      const O=S.clone().lerp(C,.42);const p=O.addScaledVector(dir,THREE.MathUtils.lerp(.27,.40,a)).addScaledVector(side,THREE.MathUtils.lerp(.05,.0,a));p.y+=THREE.MathUtils.lerp(-.13,.04,a)-this.flinch*.05;if(this.kick>0){p.addScaledVector(dir,-this.kick*.03);this.kick=Math.max(0,this.kick-d*9)}
      this.M.lookAt(V(),dir,t3.set(0,1,0));this.M.setPosition(p);this.gun.matrix.copy(this.M);this.gun.matrixWorldNeedsUpdate=true;
      const G=GRIPS[this.kind];const down=V().set(0,-1,0);if(dist<70){hold(this.R,G.R,this.M,down.clone().addScaledVector(side,.75));if(this.reloadT>0){const k=Math.sin(Math.min(1,this.reloadT)*Math.PI);const mg={...G.L,p:[-.04*k,.02-.16*k,-.02+.1*k]};hold(this.L,mg,this.M,down.clone().addScaledVector(side,-.6));this.reloadT-=d/2.6}else hold(this.L,G.L,this.M,down.clone().addScaledVector(side,-.6))}
      this.muzzle=(this.muzzle||V()).set(0,.092,-.45).applyMatrix4(this.M)}
    else if(this.look){turnWorld(b.Bip01_Head,q3.setFromAxisAngle(t2.set(0,1,0),this.look*.7).clone());turnWorld(b.Bip01_Spine2,q3.setFromAxisAngle(t2.set(0,1,0),this.look*.3).clone())}
  }
  eye(v){return this.root.visible||this.live?pos(this.B.Bip01_Head,v):v.copy(this.root.position).setY(this.root.position.y+1.6)}
  zones(){const b=this.B;return[['head',pos(b.Bip01_Head,V()).add(t1.set(0,.09,0)),.135],['torso',pos(b.Bip01_Spine2,V()).add(t1.set(0,.05,0)),.215],['torso',pos(b.Bip01_Spine1,V()),.2],['torso',pos(b.Bip01_Pelvis,V()),.19],
    ...['L','R'].flatMap(s=>[['limb',pos(b[`Bip01_${s}_Forearm`],V()),.085],['limb',pos(b[`Bip01_${s}_Calf`],V()),.105],['limb',pos(b[`Bip01_${s}_Thigh`],V()).lerp(pos(b[`Bip01_${s}_Calf`],V()),.5),.12],['limb',pos(b[`Bip01_${s}_Calf`],V()).lerp(pos(b[`Bip01_${s}_Foot`],V()),.6),.09]])]}
  // nearest struck body part along a ray, or null
  rayHit(o,d,max){const c=t2.copy(this.root.position);c.y+=.9;const k=t3.subVectors(c,o),pr=k.dot(d);if(pr<-1.2||k.lengthSq()-pr*pr>1.9)return null;let best=null;for(const[z,p,r]of this.zones()){k.subVectors(p,o);const b=k.dot(d);if(b<0)continue;const h=k.lengthSq()-b*b;if(h>r*r)continue;const t=b-Math.sqrt(r*r-h);if(t<max&&(!best||t<best.t||z==='head'&&t<best.t+.2))best={t,zone:z}}return best}
  fall(impulse,phys,ground){this.mx.stopAllAction;this.setLod(this.lodI);this.doll=new Doll(this,impulse,phys,ground);if(this.gun)this.gunFall={v:V().copy(impulse).multiplyScalar(.15).setY(1),w:Math.random()*3-1.5}}
  dispose(){this.P.scene.remove(this.root);if(this.gun)this.P.scene.remove(this.gun,this.gunL)}
}
// Loose body: joints as linked points that fall, collide with the ground and pull the bones along
const J=['Pelvis','Spine2','Head','L_UpperArm','R_UpperArm','L_Forearm','R_Forearm','L_Hand','R_Hand','L_Thigh','R_Thigh','L_Calf','R_Calf','L_Foot','R_Foot'];
const LINK=[[0,1],[1,2],[1,3],[1,4],[3,4],[0,3],[0,4],[2,3],[2,4],[0,9],[0,10],[9,10],[1,9],[1,10],[3,5],[5,7],[4,6],[6,8],[9,11],[11,13],[10,12],[12,14]];
const LIMIT=[[2,0,.55],[11,12,.12],[13,14,.16],[13,9,.42],[14,10,.42],[7,3,.2],[8,4,.2],[5,0,.24],[6,0,.24],[11,1,.45],[12,1,.45]];
const RAD=[.12,.13,.10,.09,.09,.05,.05,.04,.04,.1,.1,.07,.07,.06,.06];
class Doll{
  constructor(p,imp,phys,ground){this.p=p;this.phys=phys;this.ground=ground;this.t=0;this.still=0;const B=p.B;this.b=J.map(n=>B['Bip01_'+n]);this.x=this.b.map(b=>pos(b,V()));const vel=(p.vel||V()).clone().multiplyScalar(1/60);
    this.o=this.x.map((x,i)=>{const hi=[.7,1.15,1.35,1.1,1.1,1,1,1,1,.35,.35,.12,.12,.02,.02][i];return x.clone().sub(vel).addScaledVector(imp,-hi/60).add(V().randomDirection().multiplyScalar(.004))});
    this.len=LINK.map(([a,b])=>this.x[a].distanceTo(this.x[b]));this.q0=this.b.map(b=>bw(b,Q()));this.sp=[B.Bip01_Spine,B.Bip01_Spine1];this.x0=this.x.map(v=>v.clone());this.body0=this.frame(this.x,9,10,0,1);this.chest0=this.frame(this.x,3,4,0,1);this.dir0={};for(const[a,b]of[[3,5],[5,7],[4,6],[6,8],[9,11],[11,13],[10,12],[12,14],[1,2]])this.dir0[a]=V().subVectors(this.x[b],this.x[a]).normalize();
    this.gy=this.x.map(x=>-1e9);this.foot=[B.Bip01_L_Foot,B.Bip01_R_Foot];this.off=V().subVectors(pos(B.Bip01,V()),this.x[0]);this.acc=0}
  frame(x,l,r,dn,up){const X=V().subVectors(x[l],x[r]).normalize(),Y=V().subVectors(x[up],x[dn]).normalize();const Z=V().crossVectors(X,Y).normalize();Y.crossVectors(Z,X);return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X,Y,Z))}
  step(dt){if(this.still>1.2){return}this.acc+=Math.min(dt,.06);let n=0;while(this.acc>=1/60&&n++<4){this.acc-=1/60;this.tick()}this.pose()}
  tick(){this.t+=1/60;const x=this.x,o=this.o;let mv=0;for(let i=0;i<x.length;i++){const vx=(x[i].x-o[i].x)*.988,vy=(x[i].y-o[i].y)*.99,vz=(x[i].z-o[i].z)*.988;mv=Math.max(mv,Math.abs(vx)+Math.abs(vy)+Math.abs(vz));o[i].copy(x[i]);
      // do not pass through walls
      const l=Math.hypot(vx,vz);if(l>.004&&i<3){const h=this.phys.ray(x[i],t1.set(vx/l,0,vz/l),l+RAD[i]);if(h){o[i].x=x[i].x+vx*.2;o[i].z=x[i].z+vz*.2;x[i].y+=vy-9.81/3600;continue}}
      x[i].x+=vx;x[i].y+=vy-9.81/3600;x[i].z+=vz}
    if((this.k=(this.k||0)+1)%6===1)for(let i=0;i<x.length;i++)this.gy[i]=this.ground(x[i].x,x[i].y+.35,x[i].z);
    for(let it=0;it<7;it++){for(let k=0;k<LINK.length;k++){const[a,b]=LINK[k];const d=t1.subVectors(x[b],x[a]),l=d.length()||1e-4,e=(l-this.len[k])/l*.5;x[a].addScaledVector(d,e);x[b].addScaledVector(d,-e)}
      for(const[a,b,m]of LIMIT){const d=t1.subVectors(x[b],x[a]),l=d.length()||1e-4;if(l<m){const e=(l-m)/l*.5;x[a].addScaledVector(d,e);x[b].addScaledVector(d,-e)}}
      for(let i=0;i<x.length;i++){const g=this.gy[i]+RAD[i];if(x[i].y<g){x[i].y=g;o[i].x+=(x[i].x-o[i].x)*.35;o[i].z+=(x[i].z-o[i].z)*.35;if(o[i].y>x[i].y||x[i].y-o[i].y>.01)o[i].y=x[i].y}}}
    this.still=mv<.0035&&this.t>1?this.still+1/60:0;if(this.t>9)this.still=9}
  pose(){const b=this.b,x=this.x,p=this.p,B=p.B;const d=this.frame(x,9,10,0,1).multiply(this.body0.clone().invert()),dc=this.frame(x,3,4,0,1).multiply(this.chest0.clone().invert());
    // whole body first, then the chest, then each limb
    const root=B.Bip01;const pw=bw(root.parent,Q());if(!this.rq){this.rq=bw(root,Q())}const nq=d.clone().multiply(this.rq);root.quaternion.copy(pw.clone().invert().multiply(nq));const tp=this.off.clone().applyQuaternion(d).add(x[0]);root.parent.updateWorldMatrix(true,false);root.position.copy(root.parent.worldToLocal(tp));root.updateWorldMatrix(false,true);
    setWorldQuat(b[1],dc.clone().multiply(this.q0[1]));
    const limb=(i,j)=>{pos(b[i],t2);pos(b[j],t3);turnWorld(b[i],q3.setFromUnitVectors(t3.clone().sub(t2).normalize(),t1.subVectors(x[j],x[i]).normalize()).clone())};
    limb(3,5);limb(5,7);limb(4,6);limb(6,8);limb(9,11);limb(11,13);limb(10,12);limb(12,14);
    const hd=t1.subVectors(x[2],x[1]).normalize().clone();setWorldQuat(b[2],q3.setFromUnitVectors(this.dir0[1],hd).clone().multiply(this.q0[2]));
    // the dropped weapon
    const p2=p;if(p2.gun&&p2.gunFall){const f=p2.gunFall,M=p2.M;t1.setFromMatrixPosition(M);if(!f.rest){f.v.y-=9.81/60;t1.addScaledVector(f.v,1/60);const g=this.ground(t1.x,t1.y+.3,t1.z)+.03;M.premultiply(m1.makeTranslation(-M.elements[12],-M.elements[13],-M.elements[14]));if(t1.y<=g){t1.y=g;f.rest=true;const a=Math.random()*6.28;M.makeRotationFromEuler(new THREE.Euler(0,a,Math.PI/2,'YXZ'))}else M.premultiply(m1.makeRotationY(f.w/60)).premultiply(m1.makeRotationX(f.w/40));M.setPosition(t1);p2.gun.matrix.copy(M);p2.gun.matrixWorldNeedsUpdate=true}}
  }
}
