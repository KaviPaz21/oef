// Mathew: a capsule that walks, crouches, lies down, leans, climbs over low walls and gets tired.
import * as THREE from 'three';
import {RAPIER,groups,G_WORLD,G_PLAYER,G_VEH,G_SEE} from './physics.js';
import {settings,diff} from './settings.js';
import {Health,NOISE} from './rules.js';
const R=.29,H={stand:1.78,crouch:1.18,prone:.62},EYE={stand:1.66,crouch:1.03,prone:.36};
export class Player{
  constructor(G){this.G=G;this.pos=new THREE.Vector3();this.vel=new THREE.Vector3();this.yaw=0;this.pitch=0;this.stance='stand';this.eye=EYE.stand;this.h=H.stand;this.hp=new Health(.35);this.stamina=1;this.lean=0;this.ground=true;this.air=0;this.step=0;this.bob=0;this.noise=0;this.speed=0;this.shake=0;this.landK=0;this.vault=null;this.rest=0;this.steps=0;this.slow=false;this.kick=new THREE.Vector2();
    const w=G.phys.world;this.cc=w.createCharacterController(.02);this.cc.setUp({x:0,y:1,z:0});this.cc.setMaxSlopeClimbAngle(50*Math.PI/180);this.cc.setMinSlopeSlideAngle(56*Math.PI/180);this.cc.enableAutostep(.36,.16,false);this.cc.enableSnapToGround(.32);this.body=w.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());this.col=w.createCollider(RAPIER.ColliderDesc.capsule(H.stand/2-R,R).setCollisionGroups(groups(G_PLAYER,G_VEH)),this.body);this.mask=groups(G_PLAYER,G_WORLD|G_SEE|G_VEH);this.f=new THREE.Vector3();this.t=new THREE.Vector3()}
  place(x,y,z,yaw=this.yaw,pitch=0){this.pos.set(x,y,z);this.vel.set(0,0,0);this.yaw=yaw;this.pitch=pitch;this.vault=null;this.sync()}
  sync(){this.body.setTranslation({x:this.pos.x,y:this.pos.y+this.h/2,z:this.pos.z},true);this.col.setTranslation&&this.body.setNextKinematicTranslation({x:this.pos.x,y:this.pos.y+this.h/2,z:this.pos.z})}
  fits(h){const p=this.G.phys,o=this.t;for(const[a,b]of[[0,0],[R*.7,0],[-R*.7,0],[0,R*.7],[0,-R*.7]]){o.set(this.pos.x+a,this.pos.y+.3,this.pos.z+b);if(p.ray(o,{x:0,y:1,z:0},h-.3,{fences:true}))return false}return true}
  setStance(s){if(s===this.stance)return true;const up=H[s]>H[this.stance];if(up&&!this.fits(H[s]))return false;this.stance=s;this.h=H[s];this.col.setShape(new RAPIER.Capsule(Math.max(.01,this.h/2-R),R));this.sync();return true}
  get hidden(){return this.stance==='prone'?.22:this.stance==='crouch'?.5:1}
  eyePos(v){return v.set(this.pos.x,this.pos.y+this.eye,this.pos.z)}
  tryVault(){const p=this.G.phys,f=this.f,o=this.t;let near=null;for(const h of[.45,.8,1.1]){o.set(this.pos.x,this.pos.y+h,this.pos.z);const r=p.ray(o,f,1.0,{fences:true});if(r&&(!near||r.t<near.t))near=r}if(!near)return false;
    for(const d of[near.t+.22,near.t+.5]){o.set(this.pos.x+f.x*d,this.pos.y+2.0,this.pos.z+f.z*d);const up=p.ray({x:this.pos.x,y:this.pos.y+.5,z:this.pos.z},{x:0,y:1,z:0},1.7,{fences:true});if(up)return false;const r=p.ray(o,{x:0,y:-1,z:0},1.9,{fences:true});if(!r)continue;const top=o.y-r.t,rise=top-this.pos.y;if(rise<.42||rise>1.5)continue;
      // far side: step down if thin, else stand on top
      const far=near.t+1.05;const e={x:this.pos.x+f.x*far,y:top+.6,z:this.pos.z+f.z*far};const blocked=p.ray({x:this.pos.x+f.x*d,y:top+.5,z:this.pos.z+f.z*d},f,.75,{fences:true});let end;if(!blocked){const dn=p.ray(e,{x:0,y:-1,z:0},3.4,{fences:true});end=dn?e.y-dn.t:null}if(end!=null&&end<top-.3)end={x:e.x,y:end+.02,z:e.z};else end={x:this.pos.x+f.x*(d+.12),y:top+.02,z:this.pos.z+f.z*(d+.12)};
      this.vault={t:0,T:.62+rise*.24,a:this.pos.clone(),top:top+.04,b:new THREE.Vector3(end.x,end.y,end.z)};this.stamina=Math.max(0,this.stamina-.12);this.G.audio.any(['body0','body1'],{vol:.22});this.G.audio.play('grunt3',{vol:.10});return true}return false}
  update(dt,inp,busy){
    const st=settings,G=this.G;this.f.set(-Math.sin(this.yaw),0,-Math.cos(this.yaw));const f=this.f;
    this.hp.tick(dt);if(this.vault){const v=this.vault;v.t+=dt/v.T;const k=Math.min(1,v.t),e=k*k*(3-2*k);this.pos.lerpVectors(v.a,v.b,e);const base=v.a.y+(v.b.y-v.a.y)*e;const up=k<.5?v.a.y+(v.top-v.a.y)*Math.sin(Math.min(1,k/.45)*Math.PI/2):v.b.y+(v.top-v.b.y)*Math.cos(Math.max(0,(k-.55)/.45)*Math.PI/2);this.pos.y=Math.max(base,up-(k<.5?0:.0));this.sync();this.speed=1.5;this.noise=NOISE.walk*.6;if(v.t>=1){this.vault=null;this.vel.set(f.x*1.5,0,f.z*1.5);this.foot(.9)}this.finish(dt,0);return}
    if(inp.pressed('crouch')){if(st.toggleCrouch||inp.usingPad)this.setStance(this.stance==='crouch'?'stand':'crouch');}if(!st.toggleCrouch&&!inp.usingPad&&this.stance!=='prone'){const w=inp.down('crouch')?'crouch':'stand';this.setStance(w)}
    if(inp.pressed('prone'))this.setStance(this.stance==='prone'?(this.fits(H.stand)?'stand':'crouch'):'prone');
    const[mx,my]=inp.move();let want=inp.down('sprint')&&my>.3&&!busy&&this.stamina>.03&&!inp.aiming;if(want&&this.stance!=='stand')want=this.setStance('stand');this.sprint=want&&(mx||my);if(this.stamina<=.03)this.winded=1.6;if(this.winded>0){this.winded-=dt;this.sprint=false}
    this.slow=inp.down('slow');let sp=this.stance==='prone'?.75:this.stance==='crouch'?1.85:this.sprint?5.7:this.slow?1.2:2.75;if(inp.aiming&&!this.sprint)sp*=.62;if(this.hp.hp<30)sp*=.85;sp*=this.G.carry||1;if(my<0)sp*=.8;
    const wx=(f.x*my-f.z*mx),wz=(f.z*my+f.x*mx);const ac=this.ground?(this.sprint?6.5:10):1.3,k=1-Math.exp(-ac*dt);this.vel.x+=(wx*sp-this.vel.x)*k;this.vel.z+=(wz*sp-this.vel.z)*k;
    if(inp.pressed('jump')&&this.ground){if(this.stance==='prone')this.setStance('crouch');else if(my>-.2&&this.tryVault()){return}else if(this.stance==='crouch')this.setStance('stand');else if(this.stamina>.12){this.vel.y=3.9;this.ground=false;this.stamina-=.1;this.jumped=true}}
    if(this.ground&&this.vel.y<=0)this.vel.y=-1;else this.vel.y-=11.5*dt;
    this.cc.computeColliderMovement(this.col,{x:this.vel.x*dt,y:this.vel.y*dt,z:this.vel.z*dt},undefined,this.mask,c=>c.handle!==this.col.handle);const m=this.cc.computedMovement();const was=this.ground;this.ground=this.cc.computedGrounded();const ox=this.pos.x,oz=this.pos.z;this.pos.x+=m.x;this.pos.y+=m.y;this.pos.z+=m.z;
    const gy=G.T.height(this.pos.x,this.pos.z);if(this.pos.y<gy-.25){this.pos.y=gy;this.ground=true}
    this.pos.x=Math.min(505,Math.max(-505,this.pos.x));this.pos.z=Math.min(505,Math.max(-505,this.pos.z));
    if(!this.ground){this.air+=dt;this.fallV=Math.min(this.fallV||0,this.vel.y)}else if(!was){const v=-(this.fallV||0);if(v>3){this.landK=Math.min(1,v/9);this.foot(1.3);if(v>9.5){this.hurt((v-9)*13,'limb',null,'fall')}}this.fallV=0;this.air=0;this.jumped=false}if(this.vel.y>0&&m.y<this.vel.y*dt*.4)this.vel.y=0;
    this.sync();const d=Math.hypot(this.pos.x-ox,this.pos.z-oz);this.speed=d/Math.max(dt,1e-4);
    this.stamina=Math.min(1,Math.max(0,this.stamina+(this.sprint?-dt*.085:dt*(this.speed<.4?.15:.08))));
    const lw=(inp.down('leanR')?1:0)-(inp.down('leanL')?1:0);let L=this.stance==='prone'||this.sprint?0:lw;if(L){const o=this.eyePos(this.t);const r=G.phys.ray(o,{x:-f.z*L,y:0,z:f.x*L},.62,{fences:true});if(r)L*=Math.max(0,(r.t-.2)/.42)}this.lean+=(L-this.lean)*(1-Math.exp(-9*dt));
    this.finish(dt,d)}
  finish(dt,d){const n=this.speed<.25?0:this.stance==='prone'?NOISE.prone:this.stance==='crouch'?NOISE.crouch*(this.slow?.5:1):this.sprint?NOISE.sprint:this.slow?NOISE.slow:NOISE.walk;this.noise=this.noise>n?Math.max(n,this.noise-dt*40):n;
    const L=this.stance==='prone'?.9:this.stance==='crouch'?.62:this.sprint?1.28:this.slow?.6:.76;if(this.ground&&d>0){this.step+=d/L;this.bob+=d/L*Math.PI;if(this.step>1){this.step%=1;this.foot(this.stance==='prone'?.25:this.stance==='crouch'?.3:this.sprint?1:this.slow?.18:.5)}}
    const e=this.vault?1.2:EYE[this.stance];this.eye+=(e-this.eye)*(1-Math.exp(-(e<this.eye?8:7)*dt));this.landK=Math.max(0,this.landK-dt*3.2);this.shake=Math.max(0,this.shake-dt*2.6);this.kick.multiplyScalar(Math.exp(-7*dt))}
  surface(){const r=this.G.phys.ray({x:this.pos.x,y:this.pos.y+.4,z:this.pos.z},{x:0,y:-1,z:0},1);return r?r.surface:'sand'}
  foot(v){const s=this.surface();this.G.audio.any(s==='sand'?['sand0','sand1','sand2','sand3','sand4','sand5']:['stone0','stone1','stone2','stone3'],{vol:v*(s==='sand'?.42:.5),jitter:.12});this.steps++;if(v>.9&&s==='sand')this.G.fx.add({x:this.pos.x,y:this.pos.y+.08,z:this.pos.z},{x:0,y:.25,z:0},.12,.5,.8,[.52,.42,.29],.18)}
  hurt(d,zone,dir,why){if(this.hp.dead||this.G.god)return;const n=this.hp.hit(d,zone,.35,diff().hurt);this.shake=Math.min(1,this.shake+n/38);this.kick.x+=(Math.random()-.5)*.06;this.kick.y+=.03+Math.random()*.03;this.hurtK=1;this.lastDir=dir?.clone();this.G.audio.any(['body0','body1','body2'],{vol:.6});if(!this.hp.dead&&Math.random()<.6)this.G.audio.any(['grunt0','grunt4','grunt6'],{vol:.30});if(this.hp.dead)this.G.mission.die(why||'shot')}
  camera(cam,dt,extra){const b=this.bob,k=Math.min(1,this.speed/5)*settings.bob*(this.ground?1:0)*(1-(extra.ads||0)*.75),amp=this.sprint?.050:.021;const lx=this.lean*.44,fx=-Math.sin(this.yaw),fz=-Math.cos(this.yaw);
    cam.position.set(this.pos.x-fz*lx+(-fz)*Math.sin(b)*amp*.7*k,this.pos.y+this.eye-Math.abs(Math.sin(b))*amp*k*1.3+amp*k*.6-Math.abs(this.lean)*.10-Math.sin(this.landK*Math.PI)*.10,this.pos.z+fx*lx+fx*Math.sin(b)*amp*.7*k);
    const t=performance.now()/1000,s=this.shake*this.shake*.05,tired=(1-this.stamina)*.004;cam.rotation.set(this.pitch+this.kick.y+(extra.py||0)+Math.sin(t*41)*s+Math.sin(t*2.1)*tired-Math.sin(this.landK*Math.PI)*.03,this.yaw+this.kick.x+(extra.px||0)+Math.sin(t*37)*s,-this.lean*.13+Math.sin(b)*.004*k+Math.sin(t*29)*s*.6+(this.vault?Math.sin(this.vault.t*Math.PI)*.07:0),'YXZ');cam.updateMatrixWorld(true)}
}
