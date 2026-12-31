// People at the airstrip and Yusuf. Officers do not shoot: they watch, and odd behaviour wears the cover story down.
import * as THREE from 'three';
const V=()=>new THREE.Vector3(),a=V(),b=V(),TAU=Math.PI*2;const angle=(x,y)=>Math.abs(((y-x+Math.PI)%TAU+TAU)%TAU-Math.PI),turn=(x,y,m)=>{let e=((y-x+Math.PI)%TAU+TAU)%TAU-Math.PI;return x+Math.max(-m,Math.min(m,e))};
const AREA=[[-164,-144,298,316],[-140,-119,283,331],[-206,-174.5,287.2,298.8,1]];
export class Crowd{
  constructor(G){this.G=G;this.all=[];this.cover=0;this.warn=0}
  add(o){const G=this.G,p=G.people.make(o.model);p.idle=o.idle||'idle';const r=o.route[0];const n={o,p,i:0,wait:Math.random()*4,yaw:r[2]??0,v:0,path:null,officer:!!o.officer,id:o.id,look:0};p.root.position.set(r[0],o.nav.height(r[0],r[1]),r[1]);this.all.push(n);return n}
  get(id){return this.all.find(x=>x.id===id)}
  update(dt){const G=this.G,P=G.player;let watch=0;
    for(const n of this.all){const p=n.p,pos=p.root.position,dC=pos.distanceTo(G.cam.position);const dP=Math.hypot(pos.x-P.pos.x,pos.z-P.pos.z);
      let tv=0,mv=n.yaw;const R=n.o.route;
      if(n.path){const q=n.path[n.pi];if(!q)n.path=null;else{const dx=q.x-pos.x,dz=q.z-pos.z,l=Math.hypot(dx,dz);if(l<.25)n.pi++;else{mv=Math.atan2(dx,dz);tv=dP<.9&&angle(mv,Math.atan2(P.pos.x-pos.x,P.pos.z-pos.z))<1?0:(n.o.pace||1.1);const s=Math.min(l,n.v*dt);pos.x+=dx/l*s;pos.z+=dz/l*s;n.yaw=turn(n.yaw,mv,dt*4)}}}
      else if(R.length>1){n.wait-=dt;if(R[n.i][2]!==undefined)n.yaw=turn(n.yaw,R[n.i][2],dt*2);if(n.wait<0){n.i=(n.i+1)%R.length;const w=R[n.i];n.path=n.o.nav.path(pos.x,pos.z,w[0],w[1]);n.pi=1;n.wait=w[3]??(4+Math.random()*7)}}
      else if(R[0][2]!==undefined&&!n.face)n.yaw=turn(n.yaw,R[0][2],dt*2);
      if(n.face)n.yaw=turn(n.yaw,Math.atan2(P.pos.x-pos.x,P.pos.z-pos.z),dt*2.6);
      n.v+=(tv-n.v)*(1-Math.exp(-6*dt));if(!n.path&&n.v<.05)n.v=0;pos.y+=(n.o.nav.height(pos.x,pos.z)-pos.y)*(1-Math.exp(-12*dt));p.root.rotation.y=n.yaw;
      const to=((Math.atan2(P.pos.x-pos.x,P.pos.z-pos.z)-n.yaw+Math.PI*3)%TAU)-Math.PI;const lk=dP<(n.officer?12:4)&&Math.abs(to)<1.3&&!G.cine?Math.max(-1,Math.min(1,to)):0;p.look=(p.look||0)+(lk-(p.look||0))*(1-Math.exp(-3*dt));
      const vis=G.shown(pos,dC);p.root.visible=vis;if(vis){p.locomote(n.v,false);if(n.v<.15&&n.talk>0){n.talk-=dt;p.play('gestic_talk')}p.update(dt,dC)}
      if(n.officer&&G.mission.undercover){const d=dP;if(d<32){a.copy(pos);a.y+=1.6;P.eyePos(b);const an=angle(n.yaw+p.look,Math.atan2(P.pos.x-pos.x,P.pos.z-pos.z));if(an<1.25&&G.phys.clear(a,b))watch=Math.max(watch,d<14?1:.65),n.seen=true;else n.seen=false}else n.seen=false}}
    if(G.mission.undercover){let odd=0;if(watch>0){if(P.sprint&&P.speed>4)odd=.26;if(P.stance!=='stand')odd=Math.max(odd,.20);if(!P.ground||P.vault)odd=Math.max(odd,.22);const x=P.pos.x,z=P.pos.z;for(const r of AREA.slice(0,2))if(x>r[0]&&x<r[1]&&z>r[2]&&z<r[3])odd=Math.max(odd,.20);if(P.pos.y>G.T.height(x,z)+2.6)odd=.6;if(z<279.6&&Math.abs(x+148)<6&&!G.mission.flags.papers)odd=.75}
      this.cover=Math.max(0,Math.min(1,this.cover+(odd?odd*watch:-.075)*dt));this.odd=odd>0&&watch>0;if(this.cover>.33&&this.warn<1){this.warn=1;G.mission.say('watch')}if(this.cover>.68&&this.warn<2){this.warn=2;G.mission.say('watch2')}if(this.cover<.1)this.warn=0;if(this.cover>=1)G.mission.blown()}else{this.cover=0;this.odd=false}
  }
  clear(){for(const n of this.all)n.p.dispose();this.all=[];this.cover=0;this.warn=0}
}
