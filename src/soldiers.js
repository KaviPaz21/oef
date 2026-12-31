// Guards: patrol, notice, look into it, search, call the others, take cover, flank and fire in bursts.
import * as THREE from 'three';
import {Detection,S,Health} from './rules.js';
import {diff} from './settings.js';
const V=()=>new THREE.Vector3(),a=V(),b=V(),c=V(),d=V(),TAU=Math.PI*2;const turn=(x,y,m)=>{let e=((y-x+Math.PI)%TAU+TAU)%TAU-Math.PI;return x+Math.max(-m,Math.min(m,e))};const angle=(x,y)=>Math.abs(((y-x+Math.PI)%TAU+TAU)%TAU-Math.PI);const rnd=(x,y)=>x+Math.random()*(y-x);
export class Guard{
  constructor(G,o){this.G=G;this.o=o;this.id=o.id;this.group=o.group;this.nav=o.nav;const p=this.p=G.people.make(o.model).arm();p.idle=o.idle||'idle_breathe';this.hp=new Health(.45);this.det=new Detection(diff().detect);const w=o.route[0];p.root.position.set(w[0],o.y??this.nav.height(w[0],w[1]),w[1]);this.yaw=w[2]??0;p.root.rotation.y=this.yaw;this.i=0;this.wait=rnd(1,4);this.path=null;this.v=0;this.last=V();this.lastT=1e9;this.mag=30;this.burst=0;this.cool=rnd(.4,1);this.think=Math.random()*.2;this.err=.1;this.sup=0;this.crouch=false;this.talk=0;this.reported=false;this.dead=false;this.see=0;this.scan=0;this.react=0;this.fixed=!!o.fixed;this.lookYaw=null}
  get pos(){return this.p.root.position} get state(){return this.det.state}
  say(k,vol=.5,rate=1){if(this.talk>0)return;this.talk=2.5;this.G.audio.any(k,{at:this.pos,vol,ref:4,rate})}
  go(x,z,v){if(this.fixed)return false;const p=this.nav.path(this.pos.x,this.pos.z,x,z);if(!p){this.path=null;return false}this.path=p;this.pi=1;this.gv=v;return true}
  // how much of the player this guard can make out right now
  sight(){const G=this.G,P=G.player;if(P.hp.dead||this.group==='post'&&G.inCar&&!G.mission.flags.hot)return{visible:0}; /* a truck with papers is expected at the post */const e=this.p.eye(a);e.y+=.09;const t=P.eyePos(b);const dx=t.x-e.x,dz=t.z-e.z,dist=Math.hypot(dx,dz,t.y-e.y);if(dist>75)return{visible:0};const ang=angle(this.yaw+(this.p.look||0),Math.atan2(dx,dz)),hot=this.state>=S.ALERTED;const half=hot?1.75:1.15;if(ang>half&&dist>1.6)return{visible:0};
    let v=0;const H=P.eye;for(const[y,k]of[[H,.45],[H*.62,.35],[H*.25,.2]]){c.set(P.pos.x,P.pos.y+y,P.pos.z);if(G.phys.clear(e,c))v+=k}if(v<=0)return{visible:0};if(G.inCar)return{visible:1,dist,light:1,stance:1,speed:1,focus:1};
    const veg=G.T.mask(1,2,P.pos.x,P.pos.z);let st=P.hidden;if(P.stance!=='stand')st*=1-Math.min(.75,veg*1.2)*(P.stance==='prone'?1:.6);
    return{visible:v,dist,light:G.lightAt(P.pos),stance:hot?Math.max(.55,st):st,speed:Math.min(1,P.speed/5.6),focus:ang<.45?1:ang<.85?.62:.32}}
  update(dt){const p=this.p,G=this.G,P=G.player;const camD=this.pos.distanceTo(G.cam.position);if(this.dead){p.update(dt,camD,G.shown(p.doll.x[0],camD));return}
    this.talk-=dt;this.hp.tick(dt);this.sup=Math.max(0,this.sup-dt*.55);this.think-=dt;
    if(this.think<=0){const k=.12;this.think=k+Math.random()*.03;const s=this.sight();this.s=s;const was=this.state;this.det.d=diff().detect*(G.quiet?0:1);this.det.tick(k*1.12,s);if(s.visible>0&&this.state>=S.ALERTED||this.state===S.COMBAT&&s.visible>0){this.last.copy(P.pos);this.lastT=0;this.see+=k}else{this.see=0;this.lastT+=k}if(s.visible>0&&this.state<S.ALERTED&&this.det.meter>.2)this.last.copy(P.pos);
      if(this.state!==was)this.changed(was);if(this.state<S.ALERTED)G.soldiers.bodies(this)}
    this.act(dt);this.move(dt);
    const aim=this.state>=S.ALERTED?1:0;p.aim+=((aim&&this.v<3.3?1:0)-p.aim)*(1-Math.exp(-6*dt));if(this.reloading>0)p.aim=Math.min(p.aim,.45);
    p.eye(a);if(aim){b.copy(this.last);b.y+=this.lastT<1?P.eye*.75:1.1;const dy=b.y-a.y+.1,h=Math.hypot(b.x-a.x,b.z-a.z);p.pitch+=(Math.atan2(dy,h)-p.pitch)*(1-Math.exp(-8*dt));const w=((Math.atan2(b.x-a.x,b.z-a.z)-this.yaw+Math.PI*3)%TAU)-Math.PI;p.twist+=(Math.max(-1.1,Math.min(1.1,w))-p.twist)*(1-Math.exp(-7*dt));p.look=0}else{p.pitch*=.9;p.twist*=.9;const lk=this.lookYaw??0;p.look=(p.look||0)+(lk-(p.look||0))*(1-Math.exp(-3*dt))}
    p.root.rotation.y=this.yaw;p.vel=(p.vel||V()).set(Math.sin(this.mv||0)*this.v,0,Math.cos(this.mv||0)*this.v);const vis=G.shown(this.pos,camD);p.live=vis||this.state>=S.ALERTED;p.root.visible=vis;if(p.live){p.locomote(this.v,this.crouch&&this.v<.3);p.update(dt,G.zoomed?Math.min(camD,20):camD,vis)}else if(p.gun)p.gun.visible=p.gunL.visible=false}
  changed(was){const G=this.G,s=this.state;if(s===S.SUSPICIOUS&&was<s){this.path=null;this.v=0;this.say(['grunt3'],.18,1.15)}
    if(s===S.INVESTIGATING){this.say(['grunt5'],.3);this.go(this.last.x,this.last.z,1.35)}
    if(s>=S.ALERTED&&was<S.ALERTED){this.path=null;this.say(['grunt4','grunt6'],.7);this.reported=false;this.repT=rnd(1.1,1.9);this.react=rnd(.35,.75)*diff().react;this.err=.075;this.cover=null;G.mission.alarm(this)}
    if(s===S.SEARCHING){this.crouch=false;this.path=null;this.sT=0}
    if(s===S.UNAWARE){this.path=null;this.crouch=false;this.wait=1;this.lookYaw=null}}
  act(dt){const G=this.G,P=G.player,s=this.state,p=this.pos;this.scan-=dt;
    if(s===S.UNAWARE){if(this.path)return;const R=this.o.route;const w=R[this.i];if(this.wait>0){this.wait-=dt;const f=w[2];if(f!==undefined)this.yaw=turn(this.yaw,f,dt*1.8);if(this.scan<0){this.scan=rnd(1.6,4);this.lookYaw=rnd(-.95,.95)}return}this.lookYaw=0;if(R.length>1&&!this.fixed){this.i=(this.i+1)%R.length;const n=R[this.i];this.go(n[0],n[1],this.o.pace||1.15);this.wait=n[3]??rnd(2,6)}else this.wait=rnd(3,6);return}
    if(s===S.SUSPICIOUS){this.lookYaw=0;this.yaw=turn(this.yaw,Math.atan2(this.last.x-p.x,this.last.z-p.z),dt*2.2);return}
    if(s===S.INVESTIGATING){this.lookYaw=0;if(!this.path){if(p.distanceTo(this.last)<3||this.det.t>9)this.det.arrived();else if(this.scan<0){this.scan=1;if(!this.go(this.last.x,this.last.z,1.35)){this.yaw=turn(this.yaw,Math.atan2(this.last.x-p.x,this.last.z-p.z),dt*2)}}}return}
    if(s===S.SEARCHING){if(this.path){this.lookYaw=Math.sin(G.time*1.7+this.id.length)*.8;return}this.sT-=dt;if(this.scan<0){this.scan=rnd(.7,1.4);this.lookYaw=rnd(-1.1,1.1)}if(this.sT<=0){this.sT=rnd(1.5,3.5);const r=Math.min(24,5+this.det.t*.7);for(let i=0;i<6;i++){const x=this.last.x+rnd(-r,r),z=this.last.z+rnd(-r,r);if(this.nav.free(x,z)&&this.go(x,z,1.7))break}}return}
    // alerted or fighting
    this.lookYaw=0;if(!this.reported){this.repT-=dt;if(this.repT<=0){this.reported=true;G.soldiers.report(this)}}
    const seeing=this.s?.visible>0;this.react-=dt;const dist=p.distanceTo(this.last);const to=Math.atan2(this.last.x-p.x,this.last.z-p.z);if(this.v<.3)this.yaw=turn(this.yaw,to,dt*4.5);
    if(this.reloading>0){this.reloading-=dt;this.crouch=this.canCrouch;if(this.reloading<=0)this.mag=30}
    else if(this.mag<=0){this.reloading=2.6;this.p.reloadT=1;G.audio.play('reload1',{at:p,vol:.5,ref:3,delay:.3})}
    this.moveT=(this.moveT??0)-dt;
    if(!this.fixed&&this.moveT<=0&&!this.path){this.moveT=rnd(3.5,7);const pick=G.soldiers.coverFor(this);if(pick&&p.distanceTo(pick)>1.4&&this.go(pick.x,pick.z,dist>14?3.6:2.6)){this.cover=pick;this.crouch=false}else if(!seeing&&this.lastT>4&&this.lastT<30&&this.role==='push'){this.go(this.last.x+rnd(-4,4),this.last.z+rnd(-4,4),2.4)}}
    // peek and duck behind cover
    this.pk=(this.pk??1)-dt;if(!this.path){if(this.pk<=0){this.duck=!this.duck;this.pk=this.duck?rnd(.7,1.8)+this.sup:rnd(1.6,3.4)}this.canCrouch=!!this.cover;this.crouch=!!(this.cover&&this.duck)||this.sup>.75}
    if(seeing){const dv=P.speed*.007+dist*.00016;const tgt=(.011+dv+(P.stance!=='stand'?.004:0)+this.v*.010+this.sup*.03)/diff().aim;this.err+=(tgt-this.err)*(1-Math.exp(-dt*.85))}else this.err=Math.min(.075,this.err+dt*.018);
    this.cool-=dt;const able=this.react<=0&&!(this.reloading>0)&&this.p.aim>.75&&!(this.crouch&&this.duck&&!this.fixed);
    if(this.burst>0){if(this.cool<=0&&able){this.shoot(seeing);this.burst--;this.cool=.1;if(!this.burst)this.cool=rnd(.55,1.5)*(dist>35?1.35:1)*diff().react}}
    else if(this.cool<=0&&able&&this.mag>0){if(seeing&&(!G.inCar||dist<90))this.burst=Math.min(this.mag,dist<12?rnd(4,7)|0:rnd(2,5)|0);else if(this.lastT<3.5&&this.lastT>.4&&Math.random()<.5&&G.soldiers.token(this))this.burst=3;else this.cool=.4}
  }
  shoot(seeing){const G=this.G,P=G.player;this.mag--;const o=this.p.muzzle.clone();b.copy(this.last);b.y+=P.eye*(Math.random()<.18?.96:.66);if(seeing&&G.inCar)b.set(P.pos.x,P.pos.y+1.1,P.pos.z);const L=b.distanceTo(o);const e=this.err*(G.inCar?1.7:1);d.subVectors(b,o).normalize();const r=Math.sqrt(-2*Math.log(1-Math.random()*.98))*e*.62,t=Math.random()*TAU;const sx=c.set(d.z,0,-d.x).normalize();d.addScaledVector(sx,Math.cos(t)*r);d.y+=Math.sin(t)*r*.8;d.normalize();const dir=d.clone();
    this.p.kick=1;G.fx.flash(o,.34,.9,true,dir);G.audio.any(['ak_1','ak_2','ak_3'],{at:o,vol:1.6,ref:9,echo:.35});G.shotFrom(o,dir,this)}
  move(dt){let tv=0;if(this.path){const n=this.path[this.pi];if(!n){this.path=null}else{const dx=n.x-this.pos.x,dz=n.z-this.pos.z,l=Math.hypot(dx,dz);if(l<.28){this.pi++;if(this.pi>=this.path.length)this.path=null}else{tv=this.gv;this.mv=Math.atan2(dx,dz);const face=this.state>=S.ALERTED&&this.v<3&&this.lastT<6?this.mv+Math.max(-.7,Math.min(.7,((Math.atan2(this.last.x-this.pos.x,this.last.z-this.pos.z)-this.mv+Math.PI*3)%TAU)-Math.PI)):this.mv;this.yaw=turn(this.yaw,face,dt*5);
      const step=this.v*dt;let nx=this.pos.x+dx/l*Math.min(step,l),nz=this.pos.z+dz/l*Math.min(step,l);for(const g of this.G.soldiers.all)if(g!==this&&!g.dead){const ex=nx-g.pos.x,ez=nz-g.pos.z,q=Math.hypot(ex,ez);if(q<.75&&q>.01){nx+=ex/q*(.75-q)*.4;nz+=ez/q*(.75-q)*.4}}this.pos.x=nx;this.pos.z=nz;this.stuck=this.v<.2?(this.stuck||0)+dt:0;
      this.st=(this.st||0)+step;const sl=this.v>2.2?1.25:.75;if(this.st>sl){this.st=0;const dC=this.pos.distanceTo(this.G.player.pos);if(dC<30)this.G.audio.any(['sand1','sand2','sand4'],{at:this.pos,vol:this.v>2.2?.8:.45,ref:2.2})}}}}
    this.v+=(tv-this.v)*(1-Math.exp(-7*dt));if(!this.path&&this.v<.08)this.v=0;if(!this.fixed){const y=this.nav.height(this.pos.x,this.pos.z);this.pos.y+=(y-this.pos.y)*(1-Math.exp(-14*dt))}}
  hit(dmg,zone,dir,pen,o={}){if(this.dead)return;const n=this.hp.hit(dmg,zone,pen);this.p.flinch=1;this.sup=1;this.G.fx.hitCloth(o.at||this.pos,dir);this.G.audio.any(['body0','body1','body2'],{at:this.pos,vol:.7,ref:4});if(this.hp.dead)return this.die(dir.clone().multiplyScalar(zone==='head'?1.6:2.6),o);this.say(['grunt0','grunt1','grunt2'],.6);this.last.copy(o.from||this.G.player.pos);this.lastT=.5;const w=this.state;this.det.hit();if(this.state!==w)this.changed(w)}
  die(imp,{silent}={}){this.dead=true;this.v=0;this.path=null;this.hp.hp=0;this.found=false;this.p.fall(imp,this.G.phys,(x,y,z)=>{const r=this.G.phys.ray({x,y:y+.1,z},{x:0,y:-1,z:0},4);const t=this.G.T.height(x,z);return r?Math.max(t,y+.1-r.t):t});if(!silent)this.G.audio.any(['grunt5','grunt7','grunt8'],{at:this.pos,vol:.6,ref:4});this.G.audio.any(['body0','body1'],{at:this.pos,vol:.8,ref:3,delay:.55});this.G.mission.down(this,silent)}
}
export class Soldiers{
  constructor(G){this.G=G;this.all=[]}
  add(o){const g=new Guard(this.G,o);this.all.push(g);return g}
  update(dt){for(const g of this.all)g.update(dt);if(this.G.time-(this.rt||0)>4){this.rt=this.G.time;const f=this.all.filter(g=>!g.dead&&g.state>=S.ALERTED);f.sort((x,y)=>x.pos.distanceTo(this.G.player.pos)-y.pos.distanceTo(this.G.player.pos));f.forEach((g,i)=>g.role=i%3===1?'flank':i%3===2?'push':'hold')}}
  // noise: loudness falls off to nothing at the radius; walls halve it
  noise(p,radius,shot=false,by,lure=0){for(const g of this.all){if(g.dead||g===by)continue;const l=g.pos.distanceTo(p);if(l>radius)continue;a.copy(p);a.y+=.8;b.copy(g.pos);b.y+=1.6;const k=(1-l/radius)*(this.G.phys.clear(a,b)?1:.5);if(k<.06)continue;if(g.state<S.ALERTED||shot){const w=g.state;if(g.state<S.COMBAT){g.last.copy(p);if(shot)g.last.x+=rnd(-1,1)*l*.08,g.last.z+=rnd(-1,1)*l*.08}g.det.hear(k,shot);if(lure&&g.state<S.INVESTIGATING){g.det.meter=Math.max(g.det.meter,.6);g.det.advance();if(g.state<S.INVESTIGATING)g.det.advance()}if(shot)g.lastT=Math.min(g.lastT,2);if(g.state!==w)g.changed(w)}}}
  nearMiss(p){for(const g of this.all)if(!g.dead&&g.pos.distanceTo(p)<2.6){g.sup=Math.min(1,g.sup+.45);if(g.state<S.ALERTED){const w=g.state;g.last.copy(this.G.player.pos);g.det.hit();g.changed(w)}}}
  report(by){for(const g of this.all)if(g!==by&&!g.dead&&g.group===by.group&&g.state<S.ALERTED&&g.pos.distanceTo(by.pos)<70){const w=g.state;g.last.copy(by.last);g.lastT=1;g.det.report();if(g.state!==w)g.changed(w)}}
  bodies(g){for(const x of this.all){if(!x.dead||x.found||x.hidden)continue;const l=g.pos.distanceTo(x.pos);if(l>26)continue;const B=x.p.doll.x[0];const y=Math.atan2(B.x-g.pos.x,B.z-g.pos.z);if(angle(g.yaw,y)>1)continue;a.copy(g.pos);a.y+=1.65;b.copy(B);b.y+=.25;if(!this.G.phys.clear(a,b))continue;x.found=true;const w=g.state;g.last.copy(B);g.det.evidence();if(g.state!==w)g.changed(w);g.say(['grunt4'],.6);this.G.mission.alarm(g,true)}}
  token(g){return this.all.filter(x=>x!==g&&!x.dead&&x.burst>0).length<2}
  coverFor(g){const P=g.last,G=this.G;let best=null,bs=-1e9;for(const c of G.level.covers){if(!g.nav.inside(c.x,c.z))continue;const dp=Math.hypot(c.x-P.x,c.z-P.z),dg=Math.hypot(c.x-g.pos.x,c.z-g.pos.z);if(dp<6||dp>46||dg>30)continue;if(this.all.some(x=>x!==g&&!x.dead&&x.cover&&Math.hypot(x.cover.x-c.x,x.cover.z-c.z)<1.6))continue;
      a.set(c.x,c.y+.55,c.z);b.set(P.x,P.y+1.4,P.z);if(G.phys.clear(a,b))continue;a.y=c.y+1.55;const open=G.phys.clear(a,b)?1:0;const ang=Math.atan2(c.x-P.x,c.z-P.z),me=Math.atan2(g.pos.x-P.x,g.pos.z-P.z),fl=angle(ang,me);let s=open*9-dg*.45-Math.abs(dp-(g.role==='push'?11:18))*.35;if(g.role==='flank')s+=Math.min(fl,1.3)*7;if(s>bs){bs=s;best=c}}return best}
  get alive(){return this.all.filter(g=>!g.dead)}
  level(gr){let m=0;for(const g of this.all)if(!g.dead&&(!gr||g.group===gr))m=Math.max(m,g.state);return m}
}
