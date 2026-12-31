// Start-up and the main loop: ties input, player, guards, truck, mission and picture together.
import './net.js';
import './style.css';
import * as THREE from 'three';
import {PRESETS,settings,saveSettings,firstRun,diff} from './settings.js';
import {Shading,SUN_DIR,time} from './shading.js';
import {Assets} from './assets.js';
import {makeSky} from './sky.js';
import {Terrain} from './terrain.js';
import {Scatter} from './scatter.js';
import {Post} from './post.js';
import {Physics} from './physics.js';
import {buildLevel,keepOut} from './level.js';
import {dress} from './dress.js';
import {Input} from './input.js';
import {Audio} from './audio.js';
import {FX} from './fx.js';
import {Player} from './player.js';
import {ViewModel} from './viewmodel.js';
import {People} from './people.js';
import {Soldiers} from './soldiers.js';
import {Crowd} from './crowd.js';
import {Jeep} from './jeep.js';
import {Mission,loadSave} from './mission.js';
import {UI} from './ui.js';
import {Guide} from './guide.js';
import {S as ST} from './rules.js';
const Q=new URLSearchParams(location.search),V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),DEG=Math.PI/180;
const TOUR=[[-12,-26,2.05,-26.4,-46,2.2,52,30,.12],[-203.5,319,1.75,-189,300,2.4,46,14,.55],[8.5,176,1.9,27,165.5,1.7,50,19,.5],[33.2,97.5,1.15,46,106,1.2,50,7,.75],[-22,-93.2,1.55,-31.6,-97,1.25,46,10,.6],[-189.5,-385.2,1.7,-179,-400.5,2.5,50,17,.5]];
class Game{
  constructor(){this.state='load';this.time=0;this.preset=PRESETS[Q.get('q')]?Q.get('q'):settings.preset;this.q=PRESETS[this.preset];this.res=1;this.quiet=false;this.ui=new UI(this)}
  async boot(){
    const cv=document.querySelector('#view');let r;try{r=this.r=new THREE.WebGLRenderer({canvas:cv,antialias:false,powerPreference:'high-performance',stencil:false})}catch{this.ui.load(0,'This game needs WebGL 2. Please turn on hardware acceleration in your browser, or try another browser.');return}
    const gl=r.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info'),name=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'';this.gpu=name;
    if(firstRun&&!Q.get('q')){this.preset=settings.preset=/swiftshader|llvmpipe|basic render|mali|adreno|powervr/i.test(name)?'low':/intel|vega \d\b|radeon\(tm\) graphics|apple gpu/i.test(name)&&!/arc|iris xe max/i.test(name)?'medium':'high';this.q=PRESETS[this.preset];saveSettings()}
    const q=this.q;r.shadowMap.enabled=true;r.shadowMap.type=THREE.PCFShadowMap;r.toneMapping=THREE.NoToneMapping;r.info.autoReset=false;
    const scene=this.scene=new THREE.Scene(),cam=this.cam=new THREE.PerspectiveCamera(settings.fov,innerWidth/innerHeight,.06,9000);
    this.audio=new Audio();const snd=this.audio.load();this.input=new Input(cv);
    this.shading=new Shading(scene,cam,q);const A=this.assets=new Assets(r,q);await A.load(p=>this.ui.load(p*.86));this.ui.load(.88,'Laying out the ground');await tick();
    const T=this.T=new Terrain(A,this.shading,scene,q);const sky=this.sky=makeSky(scene,r,A);this.env=sky.env;this.scatter=new Scatter(scene,A,this.shading,T,q,keepOut);this.ui.load(.92);await tick();
    const phys=this.phys=await Physics.create();phys.ground(T);for(const s of this.scatter.solids){if(s.kind==='tree'){phys.box(s.x,T.height(s.x,s.z)+1.2,s.z,.42*s.sc,2.6,.42*s.sc,0,'wood')}else phys.mesh(s.geo,s.m,'stone')}
    this.level=buildLevel({assets:A,shading:this.shading,env:sky.env,phys,scene,terrain:T,q});this.dress=dress({assets:A,shading:this.shading,env:sky.env,phys,scene,terrain:T,level:this.level,q});this.ui.load(.95,'Placing people');await tick();
    this.post=new Post(r,scene,cam,q);this.fx=new FX(scene,this.shading);this.people=new People(A,this.shading,scene);this.player=new Player(this);this.vm=new ViewModel(this);this.jeep=new Jeep(this,this.level.jeep);this.soldiers=new Soldiers(this);this.crowd=new Crowd(this);this.mission=new Mission(this);this.guide=new Guide(this);this.mission.start(null);this.mission.queue=[];
    this.input.onUnlock=()=>{if(this.state==='play'&&!Q.has('test'))this.pause()};addEventListener('resize',()=>this.resize());document.addEventListener('visibilitychange',()=>{if(document.hidden&&this.state==='play')this.pause()});this.resize();this.applySettings();
    this.ui.load(.98,'Warming up');await tick();this.titleCam(0);this.view(.016);await tick();this.view(.016);await snd;this.ui.load(1);
    addEventListener('pointerdown',()=>this.audio.start(),{once:true});addEventListener('keydown',()=>this.audio.start(),{once:true});
    this.state='title';this.ui.title();this.ui.loaded();this.last=performance.now();window.ready=true;if(!Q.has('test'))requestAnimationFrame(t=>this.frame(t))}
  applySettings(){this.audio.setVolume?.();if(this.r)this.resize()}
  resize(){const w=innerWidth,h=innerHeight;this.cam.aspect=w/h;this.cam.updateProjectionMatrix();const s=this.q.scale*Math.min(1.35,Math.max(1,devicePixelRatio))*this.res;this.r.setPixelRatio(1);const W=Math.max(320,Math.round(w*s)),H=Math.max(180,Math.round(h*s));this.r.setSize(W,H,false);this.post.resize(W,H);this.shading.resize()}
  // ---------------------------------------------------------------- flow
  begin(save){this.audio.start();this.ui.close();this.ui.fade('full');this.mission.start(save);this.guide.reset(!save);this.state='play';this.input.enabled=true;this.input.clear();this.input.lock();this.ui.show(true);this.ui.tasks(false);this.ui.map(false);if(!save)this.mission.checkpoint();setTimeout(()=>this.ui.fade(''),350)}
  pause(){if(this.state!=='play')return;this.state='pause';this.input.enabled=false;this.input.unlock();this.input.clear();this.ui.map(false);this.ui.tasks(false);this.tk=this.mp=false;this.ui.show(false);this.ui.pause();this.audio.set('engine',0)}
  resume(){this.ui.close();this.ui.show(true);this.state='play';this.input.enabled=true;this.input.clear();this.input.lock();this.last=performance.now()}
  retry(){const s=loadSave()||this.mission.last;const n=(this.mission.stats.retries||0);this.begin(s||null);this.mission.stats.retries=n}
  toTitle(keep){this.state='title';this.input.enabled=false;this.input.unlock();this.ui.show(false);this.ui.fade('');this.setView(null);this.vm.hide();this.mission.start(null);this.mission.queue=[];this.mission.o.o.length;this.audio.set('engine',0);this.titleT=0;if(!keep)this.ui.title()}
  ended(kind,t,h){this.input.enabled=false;const wait=kind==='won'?6200:t==='Mathew was killed'?2100:3200;if(kind!=='won')this.ui.fade('on');const m=this.mission;setTimeout(()=>{if(this.mission.over!==(kind==='won'?'won':'fail')||m.over==null)return;this.state='end';this.input.unlock();this.ui.fade('on');this.ui.show(false);this.audio.set('engine',0);kind==='won'?this.ui.won(this.mission.summary()):this.ui.dead(t,h)},wait)}
  // ---------------------------------------------------------------- helpers used across modules
  lightAt(p){for(const r of this.level.rects)if(Math.abs(p.x-r.x)<r.w/2&&Math.abs(p.z-r.z)<r.d/2&&p.y>r.y-.5&&p.y<r.y+r.h)return .5;return 1}
  selectWeapon(id){const w=this.mission.inv[id];if(!w||this.weapon===w)return;if(this.weapon)this.weapon.reloading=0;this.weapon=w;this.vm.equip(id);this.audio.play('click',{vol:.2,rate:.8});this.carry=id==='carbine'?.97:1;this.ui.ammo()}
  setView(v){if(v===this.viewMode)return;this.viewMode=v;this.post.set('therm',v==='thermal'?1:0);this.post.set('scope',v==='binoc'?1:0);this.people.heat(v==='thermal');this.zoomed=!!v;this.zoomF=v==='binoc'?13:20;if(v)this.audio.play('click',{vol:.2,rate:1.3});this.ui.optic(null)}
  setNight(on){this.nv=on;this.post.set('night',on?1:0);this.r&&(this.exposure=1)}
  setCar(on,user){if(!!this.inCar===!!on){return}this.inCar=on;const P=this.player;P.col.setEnabled(!on);this.jeep.cab.visible=true;if(on){this.setView(null);this.jeep.enter();P.setStance('stand')}else if(user)this.jeep.leave();else{this.jeep.on=false;this.audio.set('engine',0)}}
  takedown(){if(this.inCar)return null;const P=this.player,f=P.f;for(const g of this.soldiers.all){if(g.dead||g.state>=ST.ALERTED)continue;const dx=g.pos.x-P.pos.x,dz=g.pos.z-P.pos.z,l=Math.hypot(dx,dz);if(l>1.75||Math.abs(g.pos.y-P.pos.y)>1)continue;if((dx*f.x+dz*f.z)/l<.6)continue;const gx=Math.sin(g.yaw),gz=Math.cos(g.yaw);if((dx*gx+dz*gz)/l>.05)return g}return null}
  // worth drawing? people behind you are skipped unless their shadow could still show
  shown(p,d){if(d<26)return true;if(d>260)return false;const e=this.cam.matrixWorld.elements,c=this.cam.position;return(-e[8]*(p.x-c.x)-e[9]*(p.y-c.y)-e[10]*(p.z-c.z))/d>.45}
  // ---------------------------------------------------------------- shooting
  fire(){const w=this.weapon,d=w.d,P=this.player,c=this.cam,k=this.vm.adsK||0;const st=P.stance==='prone'?.55:P.stance==='crouch'?.8:1;const sp=(d.spread*(1-k)+d.aimSpread*k)*(1+Math.min(1,P.speed/3)*(k>.5?2.2:.7)+w.heat*(k>.5?.35:.14)+(P.ground?0:2))*st*DEG;const r=Math.sqrt(Math.random())*sp,a=Math.random()*6.283;const dir=V(Math.cos(a)*Math.tan(r),Math.sin(a)*Math.tan(r),-1).normalize().applyQuaternion(c.quaternion);
    this.mission.stats.shots++;this.bullet(c.position.clone(),dir,w);this.vm.shot(d,k>.5);const kk=d.kick*st*DEG,rise=1+Math.min(3,w.heat)*.12;P.pitch=Math.min(1.5,P.pitch+kk*.62*rise);P.yaw+=(Math.random()-.5)*d.side*2*DEG*st*rise;P.kick.y+=kk*.55;P.shake=Math.max(P.shake,.16);
    const quiet=d.noise<30;this.audio.any(quiet?['pi_1','pi_2']:['m4_1','m4_2','m4_3'],quiet?{vol:.30,rate:1.25,muffled:1}:{vol:1.0,echo:.5});this.soldiers.noise(P.pos,d.noise,true);this.flash=quiet?null:{};this.ui.ammo();this.shotT=this.time;
    const m=this.vm.muzzle||c.position;if(!quiet)this.fx.flash(m.clone(),k>.5?.16:.26,.9,true,dir);else this.fx.add(m,{x:dir.x*2,y:.3,z:dir.z*2},.03,.3,.4,[.5,.48,.45],.10);const e=this.vm.eject;if(e){const rx=V(1,.7+Math.random()*.4,-.1).applyQuaternion(c.quaternion).multiplyScalar(1.6+Math.random()*.8);this.fx.case(e,rx.add(P.vel))}if(!quiet&&w.ammo%4===0)this.fx.tracer(m.clone(),m.clone().addScaledVector(dir,240))}
  // flight in short steps with drop and drag, so long shots need holding over
  bullet(o,dir,w){const d=w.d;let v=dir.clone().multiplyScalar(d.v0),p=o,dist=0,dmg=d.dmg,through=0;for(let i=0;i<14&&dist<620;i++){const sp=v.length(),seg=Math.min(45,sp*.05+20),dt=seg/sp;const u=v.clone().divideScalar(sp);const wall=this.phys.ray(p,u,seg,{normal:true});let best=wall?wall.t:seg,hit=null;for(const g of this.soldiers.all){if(g.dead)continue;const h=g.p.rayHit(p,u,best);if(h){best=h.t;hit={g,...h}}}
      if(hit){const at=p.clone().addScaledVector(u,best);const far=Math.max(.55,1-(dist+best)/900);this.mission.stats.hits++;hit.g.hit(dmg*far,hit.zone,u,d.pen,{at,from:this.player.pos});this.fx.hitCloth(at,u);if(w.d.noise<30&&!hit.g.dead)this.soldiers.noise(hit.g.pos,9);return}
      if(wall){const at=p.clone().addScaledVector(u,wall.t),n=V(wall.n.x,wall.n.y,wall.n.z);this.fx.impact(at,n,wall.surface);this.audio.any(wall.surface==='metal'?['metal0','metal1','metal2']:wall.surface==='sand'?['sand1','sand4']:['stone0','stone2'],{at,vol:wall.surface==='metal'?.35:.6,ref:3,rate:1.5,delay:(dist+wall.t)/d.v0});this.soldiers.nearMiss(at);this.soldiers.noise(at,16);
        if((wall.surface==='wood'||wall.surface==='metal')&&through<2&&d.pen>.3){through++;dmg*=.55;p=at.clone().addScaledVector(u,.16);dist+=wall.t+.16;continue}return}
      p=p.clone().addScaledVector(u,seg);dist+=seg;this.soldiers.nearMiss(p);v.multiplyScalar(Math.exp(-d.drag*seg));v.y-=9.81*dt}}
  shotFrom(o,dir,by){const P=this.player,wall=this.phys.ray(o,dir,260,{normal:true});let L=wall?wall.t:260;const c=V(P.pos.x,P.pos.y+P.eye*.62,P.pos.z);if(this.inCar)c.y=P.pos.y+1.15;const t=c.sub(o).dot(dir);let hit=false;
    if(t>0&&t<L+(this.inCar?1.4:0)){const q=o.clone().addScaledVector(dir,t),lat=Math.hypot(q.x-P.pos.x,q.z-P.pos.z),y=q.y-P.pos.y;const h=P.stance==='prone'?.45:P.stance==='crouch'?1.15:1.76,wd=P.stance==='prone'?.42:.25;if(this.inCar){if(lat<1.3&&y>.3&&y<1.9){this.audio.any(['metal0','metal1','metal2'],{vol:.7});P.shake=Math.min(1,P.shake+.25);if(lat<.42&&y>.8&&Math.random()<.6)P.hurt(14,'torso',dir);hit=true;L=t}}else if(lat<wd&&y>0&&y<h){const zone=y>h-.24&&lat<.13?'head':y<h*.45?'limb':'torso';P.hurt(zone==='head'?16:zone==='limb'?24:27,zone,dir);this.hurtFrom=by.pos.clone();hit=true;L=t}else if(lat<2.2){P.shake=Math.max(P.shake,.22);if(Math.random()<.6)this.audio.any(['sand2','body2'],{vol:.35,rate:2.4,at:q,ref:2})}}
    if(!hit&&wall){const at=o.clone().addScaledVector(dir,wall.t);this.fx.impact(at,V(wall.n.x,wall.n.y,wall.n.z),wall.surface);if(at.distanceTo(P.pos)<30)this.audio.any(wall.surface==='metal'?['metal0','metal2']:['sand4','stone0'],{at,vol:.6,ref:3,rate:1.4})}if(Math.random()<.4)this.fx.tracer(o,o.clone().addScaledVector(dir,L))}
  throwStone(){const i=this.mission.inv;if(i.stones<=0){this.ui.note('No stones left');return}i.stones--;const c=this.cam;const f=c.getWorldDirection(V());this.stone={p:c.position.clone().addScaledVector(f,.4),v:f.multiplyScalar(15).add(V(0,2.6,0)),b:0};if(!this.stoneM){const p=this.assets.lods('rocks_s','a')[1]||this.assets.lods('rocks_s','a')[0];const s=.05/p[0].geo.boundingSphere.radius;this.stoneM=new THREE.Mesh(p[0].geo,this.shading.use(p[0].mat));this.stoneM.scale.setScalar(s);this.stoneM.castShadow=true;this.scene.add(this.stoneM)}this.stoneM.visible=true;this.vm.pos.v.y-=.5;this.ui.note(`Stones left: ${i.stones}`)}
  stoneStep(dt){const s=this.stone;if(!s)return;const l=s.v.length(),h=this.phys.ray(s.p,s.v.clone().divideScalar(l),l*dt+.03,{normal:true,fences:true});if(h){const n=V(h.n.x,h.n.y,h.n.z);s.p.addScaledVector(s.v,h.t/l).addScaledVector(n,.04);s.v.addScaledVector(n,-1.4*s.v.dot(n)).multiplyScalar(.5);if(!s.b++){this.soldiers.noise(s.p,18,false,null,1);this.audio.any(h.surface==='metal'?['metal0','metal2']:['stone0','stone3'],{at:s.p,vol:.9,ref:4});this.fx.dust(s.p,n,.3)}if(s.b>5||s.v.length()<.7){this.stone=null;return}}else{s.p.addScaledVector(s.v,dt);s.v.y-=9.81*dt}this.stoneM.position.copy(s.p);this.stoneM.rotation.x+=dt*9}
  // ---------------------------------------------------------------- one step of play
  sim(dt){const I=this.input,P=this.player,M=this.mission,S=settings;this.time+=dt;let[mx,my]=I.look();if(P.hp.dead||M.over)mx=my=0;const vm=this.vm,w=this.weapon;
    const live=!P.hp.dead&&!M.over;const zoom=this.cam.fov/S.fov;const sens=.00205*S.sens*(vm.adsK>.5||this.viewMode?S.adsSens*Math.max(.12,zoom):1);const lx=mx*sens,ly=my*sens*(S.invert?-1:1);
    if(live){
      const p=M.prompt();this.pr=p;this.ui.prompt(this.viewMode?null:p);if(p&&!p.dead&&!p.key&&I.pressed('interact'))p.do();
      if(I.pressed('tasks')){this.tk=!this.tk;this.ui.tasks(this.tk);if(this.tk){this.mp=false;this.ui.map(false)}}if(I.pressed('map')){this.mp=!this.mp;this.ui.map(this.mp);if(this.mp){this.tk=false;this.ui.tasks(false)}}else if(this.mp&&(this.mt=(this.mt||0)-dt)<0){this.mt=.25;this.ui.map(true)}
      if(!this.inCar){
        P.yaw-=lx;P.pitch=Math.max(-1.5,Math.min(1.5,P.pitch-ly));const s0=P.stance;P.update(dt,I,vm.busy&&!!vm.reload);if(P.stance!==s0)this.ui.stance();
        if(I.pressed('binoc')&&M.inv.cam)this.setView(this.viewMode==='binoc'?null:'binoc');if(I.pressed('thermal')&&M.inv.cam)this.setView(this.viewMode==='thermal'?null:'thermal');if(I.pressed('nv')&&M.inv.cam)this.setNight(!this.nv);if(this.viewMode&&(P.sprint||I.fireHit))this.setView(null);
        if(I.wheel){if(this.viewMode)this.zoomF=Math.max(6,Math.min(28,this.zoomF*(I.wheel>0?1.2:.83)));else if(M.inv.carbine)this.selectWeapon(this.weapon===M.inv.carbine?'pistol':'carbine')}if(I.pressed('w1'))this.selectWeapon('carbine');if(I.pressed('w2'))this.selectWeapon('pistol');
        if(I.pressed('throw')&&!this.stone)this.throwStone();
        if(I.pressed('melee')&&vm.jab<=0){const g=this.takedown();if(g){const f=P.f;g.die(V(f.x*1.2,.1,f.z*1.2),{silent:true});this.audio.any(['grunt0','grunt4'],{at:g.pos,vol:.35,muffled:1,ref:2});this.soldiers.noise(P.pos,4);vm.strike()}else{vm.strike();this.audio.play('body2',{vol:.25,rate:1.6});const f=this.cam.getWorldDirection(V());for(const g2 of this.soldiers.all){if(g2.dead)continue;const h=g2.p.rayHit(this.cam.position,f,1.9);if(h){g2.hit(55,'torso',f,1,{from:P.pos});break}}}}
        if(w){const r=w.tick(dt);if(r==='reloaded')this.ui.ammo();const can=!this.viewMode&&!P.sprint&&vm.raise>=1&&!vm.next&&!P.vault&&vm.jab<=.05&&!this.near;if(I.fireHit||I.firing){if(can){const t=w.trigger(I.fireHit,I.firing);if(t==='shot')this.fire();else if(t==='dry'){this.audio.play('click',{vol:.35});this.ui.ammo();if(w.reserve>0)this.doReload()}}}if(I.pressed('reload'))this.doReload();if(I.pressed('light')&&w.d.modes.length>1){w.mode=(w.mode+1)%w.d.modes.length;this.audio.play('click',{vol:.25,rate:1.4});this.ui.ammo()}}
      }else{if(I.pressed('reload')||I.pressed('binoc')){this.jeep.out=!this.jeep.out;this.jeep.cy=undefined}}
      if(P.noise>1.5&&!this.inCar&&(this.nt=(this.nt||0)-dt)<0){this.nt=.35;this.soldiers.noise(P.pos,P.noise*(P.surface()==='sand'?.85:1.1))}if(this.inCar&&Math.abs(this.jeep.speed)>1&&(this.nt=(this.nt||0)-dt)<0){this.nt=1;for(const g of this.soldiers.all)if(g.group==='comp'&&!g.dead)g.det.hear(.05,false)}
    }else{this.ui.prompt(null);if(P.hp.dead){this.dieT=(this.dieT||0)+dt;P.eye+=(.22-P.eye)*(1-Math.exp(-4.5*dt))}}
    if(!P.hp.dead)this.dieT=0;
    const n=Math.max(1,Math.ceil(dt/.0168)),h=dt/n;for(let i=0;i<n;i++){this.jeep.drive(h,live&&this.inCar?I:null);this.phys.step(h)}this.jeep.after(dt);
    if(this.inCar){const j=this.jeep;P.pos.copy(j.p);P.speed=Math.abs(j.speed);P.eye=1.5;P.yaw=j.heading;P.f.set(-Math.sin(P.yaw),0,-Math.cos(P.yaw));P.shake=Math.max(0,P.shake-dt*2.6);P.hp.tick(dt);P.noise=0}
    this.soldiers.update(dt);this.crowd.update(dt);M.update(dt);this.stoneStep(dt);
    // camera and weapon
    const ads=vm.adsK||0,base=S.fov;const fov=this.viewMode?this.zoomF:this.inCar?base:base*(1-ads*(1-(w?w.d.zoom:1)))+(P.sprint?3:0)*0;this.cam.fov+=(fov-this.cam.fov)*(1-Math.exp(-(this.viewMode?20:16)*dt));if(Math.abs(fov-this.cam.fov)<.02)this.cam.fov=fov;this.cam.updateProjectionMatrix();
    if(this.inCar)this.jeep.camera(this.cam,dt,[lx,ly]);else{P.camera(this.cam,dt,{ads});if(this.dieT)this.cam.rotateZ(Math.min(.9,this.dieT*1.5)*(1-Math.exp(-this.dieT*3)))}
    if(w&&!this.inCar&&!this.viewMode){const f=this.cam.getWorldDirection(V()),r=this.phys.ray(this.cam.position,f,.85);this.near=!!r&&r.t<(w.id==='carbine'?.62:.42)}
    vm.update(dt,this.cam,{hide:this.inCar||!!this.viewMode||P.hp.dead||M.over==='won',aim:I.aiming&&live,aimTime:w?.d.aimTime,sprint:P.sprint&&P.speed>3.5,near:this.near,lx,ly,bob:P.bob,speed:P.ground?P.speed:0,stamina:P.stamina,land:P.landK,lean:P.lean,trigger:I.firing,empty:w&&w.ammo===0&&!w.reloading});
    if(this.inCar&&!this.jeep.out)vm.drive(this.cam,this.jeep);
    if(!this.viewMode&&!this.inCar&&S.dof&&ads>.05){const r=this.phys.ray(this.cam.position,this.cam.getWorldDirection(V()),400);this.post.focus(dt,Math.max(6,r?r.t:400),ads*.75,ads)}else this.post.focus(dt,60,0,0);
    this.fx.update(dt,this.cam.position,(x,y,z)=>{const r=this.phys.ray({x,y,z},{x:0,y:-1,z:0},4);return r?y-r.t:this.T.height(x,z)},p=>this.audio.play('click',{at:p,vol:.10,rate:2.6,ref:1}));
    this.hudUpdate(dt);this.guide.update(dt,Math.abs(lx)+Math.abs(ly));this.sound(dt)}
  doReload(){const w=this.weapon;const T=w.reload();if(T){this.vm.startReload(T,w.ammo===0);this.ui.ammo(T+1)}}
  hudUpdate(dt){const P=this.player,ui=this.ui,M=this.mission;const list=[];const y0=this.inCar?this.jeep.heading:P.yaw;const rel=p=>Math.atan2(p.x-P.pos.x,-(p.z-P.pos.z))+y0;if(!M.over){for(const g of this.soldiers.all){if(g.dead||g.det.meter<.10||g.state>=ST.COMBAT&&g.lastT<1)continue;if(g.pos.distanceTo(P.pos)>80)continue;if(g.state===ST.UNAWARE&&!(g.s?.visible>0)&&g.det.meter<.2)continue;list.push({a:rel(g.pos),k:Math.min(1,g.det.meter),h:g.state>=ST.ALERTED?1:0})}if(M.undercover&&this.crowd.cover>.06)for(const n of this.crowd.all)if(n.seen)list.push({a:rel(n.p.root.position),k:this.crowd.cover,h:this.crowd.cover>.68?1:0})}
    P.hurtK=Math.max(0,(P.hurtK||0)-dt*.8);ui.arc(list,P.hurtK>0&&this.hurtFrom?{a:rel(this.hurtFrom),k:P.hurtK}:null);ui.dot(!!this.weapon&&!this.viewMode&&!this.inCar&&(this.vm.adsK||0)<.3&&!P.sprint&&!M.over);
    const u=this.post;u.set('hurt',Math.min(1,(1-P.hp.hp/100)*.62+P.hurtK*.30));ui.clickHint(!this.input.locked&&!this.input.usingPad&&!Q.has('test'));
    if(this.viewMode){const r=this.phys.ray(this.cam.position,this.cam.getWorldDirection(V()),900);ui.optic(this.viewMode==='binoc'?(r?Math.round(r.t)+' m':'No range'):'Field camera, white hot. '+(r?Math.round(r.t)+' m':'No range'))}}
  sound(dt){const P=this.player,A=this.audio;A.listener(this.cam);const lvl=this.soldiers.level(),nearG=lvl>=ST.ALERTED;const in_=this.lightAt(P.pos)<1;A.set('wind',in_?.05:.20+Math.sin(this.time*.21)*.05,1,.8);A.set('crickets',in_?.01:.028,1,1);A.mood(dt,this.mission.over?0:lvl>=ST.COMBAT?1:lvl>=ST.ALERTED?.8:lvl>=ST.SEARCHING?.55:lvl>=ST.SUSPICIOUS?.32:this.mission.flags.kitDone?.14:this.crowd.cover*.6);
    if(A.ready){const q=P.hp.hp<38?1-P.hp.hp/38:0;A.muffle.frequency.setTargetAtTime(20000-q*17500,A.ctx.currentTime,.3);if(q>0&&!P.hp.dead&&(this.hb=(this.hb||0)-dt)<0){this.hb=.9-q*.25;A.play('heart',{vol:.35+q*.4})}if(P.stamina<.3&&(this.br=(this.br||0)-dt)<0){this.br=2.6;A.play('breath',{vol:.22*(1-P.stamina)})}}}
  // the title follows the route as the page is scrolled: stand, look, focus distance and lens for each place
  titleCam(dt){this.titleT=(this.titleT||0)+dt;const t=this.titleT,c=this.cam,A=TOUR,calm=this.calm??=matchMedia('(prefers-reduced-motion: reduce)').matches;const want=Math.min(A.length-1,Math.max(0,this.ui.travel||0));let p=this.tp??0;p=calm?Math.round(want):p+(want-p)*(1-Math.exp(-3.4*dt));if(Math.abs(p-want)<.0004)p=want;this.tp=p;const i=Math.min(A.length-2,Math.floor(p)),u=p-i,e=u*u*u*(u*(u*6-15)+10);const a=A[i],b=A[i+1],L=(x,y)=>x+(y-x)*e,H=(x,z)=>this.T.height(x,z);const dist=Math.hypot(a[0]-b[0],a[1]-b[1]),up=Math.sin(e*Math.PI)*Math.min(46,dist*.17);
    const x=L(a[0],b[0]),z=L(a[1],b[1]),ya=H(a[0],a[1])+a[2],yb=H(b[0],b[1])+b[2],y=Math.max(L(ya,yb)+up,H(x,z)+1.4);const d=calm?0:1;c.position.set(x+Math.sin(t*.11)*.22*d,y+Math.sin(t*.17)*.07*d,z+Math.cos(t*.09)*.22*d);
    const ang=(s,y)=>{const dx=s[3]-s[0],dz=s[4]-s[1],dy=H(s[3],s[4])+s[5]-y;return[Math.atan2(-dx,-dz),Math.atan2(dy,Math.hypot(dx,dz))]},A1=ang(a,ya),A2=ang(b,yb),TAU=Math.PI*2,dY=((A2[0]-A1[0]+Math.PI*3)%TAU+TAU)%TAU-Math.PI;c.up.set(0,1,0);c.rotation.set(L(A1[1],A2[1])-Math.min(.42,up*.02),A1[0]+dY*e,0,'YXZ');c.fov=L(a[6],b[6]);c.updateProjectionMatrix();c.updateMatrixWorld(true);this.post.focus(dt,L(a[7],b[7])+up*5,settings.dof?L(a[8],b[8])*(1-Math.sin(e*Math.PI)*.75):0,0)}
  // ---------------------------------------------------------------- picture
  view(dt){const c=this.cam;time.value+=dt;this.sky.dome.position.copy(c.position);if(this._f!==c.fov){this._f=c.fov;this.shading.resize()}this.shading.update();const s=this.scatter;if(this.viewMode){const f=c.fov;c.fov=Math.max(f,24);s.update(c);c.fov=f}else s.update(c);this.T.update(c.position);this.level.props.update(c.position,this.q);this.level.updateLights(c.position);this.dress.update(dt,this);this.people.gear.update(this.wearers??this.soldiers.all.map(g=>g.p).concat(this.crowd.all.map(n=>n.p)),c);this.post.sun(SUN_DIR);this.post.set('uT',time.value%100);this.r.info.reset();this.post.render(dt)}
  frame(t){requestAnimationFrame(t=>this.frame(t));const raw=t-this.last;this.last=t;const dt=Math.min(.05,Math.max(.001,raw/1000));this.input.poll(dt);
    if(this.state==='play'){if(this.input.pausePressed)this.pause();else this.sim(dt)}else if(this.state==='title'){this.titleCam(dt);this.phys.step(dt);this.crowd.update(dt);this.soldiers.update(dt);this.fx.update(dt,this.cam.position,()=>0);this.audio.listener(this.cam);this.audio.set('wind',.22);this.audio.mood(dt,.2,true)}else if(this.state==='end')this.audio.mood(dt,0,true);
    if(this.state!=='pause'&&this.state!=='end'||!this.held){this.view(dt);this.held=this.state==='pause'||this.state==='end'}else if(this.state==='play')this.held=false;if(this.state==='play'||this.state==='title')this.held=false;
    this.input.end();this.pace(raw)}
  pace(ms){if(ms>400)return;this.ms=(this.ms??16)*.95+ms*.05;this.pt=(this.pt||0)+ms;if(this.pt<1100)return;this.pt=0;if(settings.showFps){(this.fe??=document.body.appendChild(Object.assign(document.createElement('div'),{style:'position:fixed;right:8px;top:4px;z-index:40;font-size:16px;color:#cfc6b3'}))).textContent=`${Math.round(1000/this.ms)} fps`;this.fe.hidden=false}else if(this.fe)this.fe.hidden=true;
    if(!settings.dynamic||this.state!=='play'&&this.state!=='title')return;const was=this.res;if(this.ms>21)this.res=Math.max(.5,this.res*(this.ms>32?.8:.9));else if(this.ms<14.5&&this.res<1){this.up=(this.up||0)+1;if(this.up>3){this.up=0;this.res=Math.min(1,this.res*1.08)}}else this.up=0;if(Math.abs(was-this.res)>.01)this.resize()}
}
const tick=()=>new Promise(r=>setTimeout(r,0));
const G=new Game();if(Q.has('test')||Q.has('debug'))window.G=Object.assign(G,{THREE,settings});
G.boot().catch(e=>{console.error(e);G.ui.load(0,'Loading failed. Check your connection and reload the page. ('+String(e.message||e).slice(0,120)+')')});
