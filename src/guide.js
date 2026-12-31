// Help for the player: a pale marker for the way ahead, one lesson at a time with the keys to press, and a page of all keys.
// The marker shows places only. It never points at guards.
import * as THREE from 'three';
import {settings,ACTIONS} from './settings.js';
import {keyName} from './input.js';
import {S} from './rules.js';
const $=s=>document.querySelector(s),V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const PADN={jump:'A',crouch:'B',reload:'X',interact:'Y',leanL:'LB',leanR:'RB',tasks:'Back',sprint:'Left stick',melee:'Right stick',binoc:'Up',thermal:'Down',w1:'Left',w2:'Right'};
const ROAD=[[-147,266],[-128,257],[-60,246],[10,232],[14,222],[-2,200],[0,180],[7,179]],WASH=[[19.7,138],[8,110],[4,90],[16,55],[2,14],[-20,-8],[-30,-44],[-30.2,-60]],DRIVE=[[-53,-124],[-57,-133],[-68,-147],[-110,-170],[-150,-190],[-190,-225],[-222,-262],[-212,-300],[-196,-345],[-184,-380],[-181,-396],[-181.5,-420],[-182,-440]];
// next corner of a route worth walking to from p
function along(R,p,ahead){let b=0,bd=1e9,bt=0;for(let i=0;i<R.length-1;i++){const[ax,az]=R[i],[bx,bz]=R[i+1],dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((p.x-ax)*dx+(p.z-az)*dz)/(dx*dx+dz*dz))),d=Math.hypot(ax+dx*t-p.x,az+dz*t-p.z);if(d<bd){bd=d;b=i;bt=t}}for(let i=b+1;i<R.length;i++)if(Math.hypot(R[i][0]-p.x,R[i][1]-p.z)>ahead)return R[i];return R[R.length-1]}
const w=(k,sh)=>({k,sh});
// each lesson: when it applies, when it is learnt, and when it no longer matters
const LESSONS=[
  {id:'look',t:'Look around',k:['m:move'],on:()=>1,ok:(G,s)=>s.look>.9},
  {id:'walk',t:'Walk',k:['forward','left','back','right'],on:G=>!G.inCar,ok:(G,s)=>s.moved>5},
  {id:'way',t:'The pale marker shows the way and how far it is',k:[],on:G=>!G.inCar,ok:(G,s)=>s.t>5&&s.moved>3||s.t>12},
  {id:'calm',t:'Officers are watching. Walk upright, do not sprint or crouch near them',k:[],on:G=>G.mission.undercover,off:G=>!G.mission.undercover,ok:(G,s)=>s.t>8},
  {id:'tasks',t:'Read your objectives, press again to close',k:['tasks'],on:()=>1,ok:(G,s)=>s.hit.tasks>1||s.hit.tasks&&!G.tk&&s.t>1||s.t>16},
  {id:'papers',t:'Show your papers to the officer at the road gate',k:['interact'],on:G=>G.mission.undercover&&!G.mission.flags.papers&&near(G,-148,278,17),off:G=>G.mission.flags.papers&&!0||!G.mission.undercover,ok:G=>G.mission.flags.papers,urgent:1},
  {id:'sprint',t:'Clear of the officers. Sprint along the road',k:['forward','sprint'],on:G=>is(G,'logistics'),off:G=>!is(G,'logistics'),ok:(G,s)=>s.run>2.5},
  {id:'map',t:'Open the map. The red ring is your goal',k:['map'],on:G=>is(G,'logistics')||is(G,'handover'),ok:(G,s)=>s.hit.map&&!G.mp||s.t>16},
  {id:'help',t:'See every key at any time',k:['help'],on:G=>is(G,'logistics'),ok:(G,s)=>s.hit.help&&!G.guide.open||s.t>10},
  {id:'crouch',t:'Guards work in this yard. Crouch to be quieter and harder to see',k:['crouch'],on:G=>is(G,'contact')||is(G,'logistics')&&G.player.pos.x>-20,off:G=>G.mission.flags.met,ok:G=>G.player.stance!=='stand'},
  {id:'lean',t:'Lean to look round a corner',k:['leanL','leanR'],on:G=>is(G,'contact'),off:G=>G.mission.flags.met,ok:(G,s)=>s.hit.leanL||s.hit.leanR||s.held>.3||s.t>14},
  {id:'stone',t:'Throw a stone. Guards walk over to the sound',k:['throw'],on:G=>is(G,'contact')&&G.mission.inv.stones>0,off:G=>G.mission.flags.met,ok:(G,s)=>s.hit.throw||s.t>14},
  {id:'yusuf',t:'Speak to Yusuf',k:['interact'],on:G=>is(G,'contact')&&near(G,18.9,163.2,9),off:G=>G.mission.flags.met,ok:G=>G.mission.flags.met,urgent:1},
  {id:'take',t:'Take the map from the table and the gear from the long crate',k:['interact'],on:G=>G.mission.flags.met&&!(G.mission.flags.map&&G.mission.flags.kitDone),off:G=>0,ok:G=>G.mission.flags.map&&G.mission.flags.kitDone,urgent:1},
  {id:'aim',t:'Hold to aim',k:['m:right'],on:G=>armed(G),ok:G=>G.vm.adsK>.9},
  {id:'weapon',t:'Switch between the rifle and the suppressed pistol',k:['w1','w2','m:wheel'],on:G=>armed(G),ok:(G,s)=>s.swap||s.t>14},
  {id:'fire',t:'Fire. The rifle is heard far away, the pistol is not',k:['m:left'],on:G=>armed(G)&&G.mission.flags.wash,ok:(G,s)=>s.shots||s.t>10},
  {id:'reload',t:'Reload',k:['reload'],on:G=>armed(G)&&G.weapon?.ammo<G.weapon?.d.mag*.5,ok:G=>G.weapon?.reloading||G.weapon?.ammo===G.weapon?.d.mag,urgent:1},
  {id:'thermal',t:'People stand out in the thermal camera, even behind bushes',k:['thermal'],on:G=>armed(G)&&G.mission.flags.wash&&!G.inCar,off:G=>G.mission.flags.truck,ok:(G,s)=>s.hit.thermal&&!G.viewMode||s.t>18},
  {id:'binoc',t:'Binoculars, the wheel zooms',k:['binoc'],on:G=>armed(G)&&G.mission.flags.wash&&!G.inCar,off:G=>G.mission.flags.truck,ok:(G,s)=>s.hit.binoc&&!G.viewMode||s.t>14},
  {id:'behind',t:'Come up behind a guard to take them down quietly',k:['melee'],on:G=>is(G,'team')&&!G.inCar,off:G=>!is(G,'team'),ok:(G,s)=>s.hit.melee||s.t>14},
  {id:'vault',t:'Climb over low walls',k:['jump'],on:G=>is(G,'team')&&!G.inCar,off:G=>!is(G,'team'),ok:(G,s)=>s.hit.jump||s.t>10},
  {id:'getin',t:'Walk up to the truck and get in',k:['interact'],on:G=>is(G,'transport'),off:G=>G.inCar,ok:G=>G.inCar,urgent:1},
  {id:'drive',t:'Drive and steer',k:['forward','left','back','right'],on:G=>G.inCar,ok:(G,s)=>s.moved>45,urgent:1},
  {id:'brake',t:'Brake, and change the view',k:['jump','reload'],on:G=>G.inCar,ok:(G,s)=>s.held>.2||s.hit.reload||s.t>10},
  {id:'stop',t:'They expect a truck. Stop at the barrier and wait to be waved through',k:['jump'],on:G=>G.inCar&&G.player.pos.z<-300&&!known(G),off:G=>known(G)||G.level.dyn.up,ok:G=>G.level.dyn.up,urgent:1},
  {id:'ram',t:'They know. Do not stop, drive through the barrier',k:['forward'],on:G=>G.inCar&&G.player.pos.z<-300&&known(G),ok:G=>G.player.pos.z<-406,urgent:1},
  {id:'bleed',t:'You are bleeding. Get behind cover and wait',k:[],on:G=>G.player.hp.bleed>0&&!G.inCar,ok:G=>G.player.hp.bleed<=0,urgent:2,again:1},
];
const near=(G,x,z,r)=>Math.hypot(G.player.pos.x-x,G.player.pos.z-z)<r,is=(G,id)=>G.mission.o.get(id).state==='active',armed=G=>!!G.mission.inv.carbine,known=G=>!!(G.mission.flags.hot||G.mission.flags.compAlarm);
export const cap=k=>{if(k.startsWith('m:')){const e=document.createElement('span');e.className='mouse '+k.slice(2);e.dataset.k=k;e.innerHTML='<i></i><i></i><b></b>';e.setAttribute('aria-label',{move:'Move the mouse',left:'Left mouse button',right:'Right mouse button',wheel:'Mouse wheel'}[k.slice(2)]);return e}const e=document.createElement('kbd');e.dataset.k=k;e.textContent=keyName(settings.keys[k]);return e};
export class Guide{
  constructor(G){this.G=G;this.seen=new Set();this.cur=null;this.gap=1.5;this.way=null;this.wt=0;this.open=false;this.v=V();this.box=$('#guide');this.mark=$('#way')}
  reset(all){if(all)this.seen.clear();this.cur=null;this.gap=1.4;this.box.className='';this.wt=0;this.way=null;this.help(false)}
  // ---------------------------------------------------------------- where to go
  goal(){const G=this.G,M=G.mission,p=G.player.pos,L=G.level,f=M.flags,N=M.nav,id=M.main()?.id;if(!id||M.over)return null;
    const by=(nav,x,z,t)=>{if(nav.inside(p.x,p.z)&&Math.hypot(x-p.x,z-p.z)>4){const q=nav.path(p.x,p.z,x,z);if(q){let l=0;for(let i=1;i<q.length;i++){l+=Math.hypot(q[i].x-q[i-1].x,q[i].z-q[i-1].z);if(i===q.length-1)break;if(Math.hypot(q[i].x-p.x,q[i].z-p.z)>3.2){let r=l;for(let j=i+1;j<q.length;j++)r+=Math.hypot(q[j].x-q[j-1].x,q[j].z-q[j-1].z);return[q[i].x,q[i].z,t,r]}}return[x,z,t,l]}}return[x,z,t]};const route=(R,t,ahead=16)=>{const q=along(R,p,ahead);const i=R.indexOf(q);let r=Math.hypot(q[0]-p.x,q[1]-p.z);for(let j=i+1;j<R.length;j++)r+=Math.hypot(R[j][0]-R[j-1][0],R[j][1]-R[j-1][1]);return[q[0],q[1],t,r]};
    if(G.inCar&&id!=='cross')return null;
    switch(id){
      case'airport':return by(N.air,-190,294,'Arrivals hall');
      case'identity':{if(f.papers)return by(N.air,-147.4,279.2,'Road');const g=G.crowd.get('gate');const q=g?.p.root.position;return by(N.air,q?.x??-148,(q?.z??278)+1.4,'Road gate')}
      case'logistics':return route(ROAD,'Koh Transport yard');
      case'contact':return N.yard.inside(p.x,p.z)?by(N.yard,20,163.2,'Yusuf’s office'):route(ROAD,'Koh Transport yard');
      case'map':case'camera':{const m=!f.map?L.mapSpot:L.kitCrate;return[m.x,m.z,f.map?'Equipment crate':'Map',null,m.y]}
      case'handover':if(N.yard.inside(p.x,p.z)&&p.z>141&&Math.hypot(p.x-19.7,p.z-141)>2.5)return by(N.yard,19.7,140.5,'North gate');return route(WASH,'Broken south wall');
      case'team':return N.comp.inside(p.x,p.z)?null:route(WASH,'Broken south wall');
      case'transport':return by(N.comp,L.jeep.x,L.jeep.z,'Truck');
      case'cross':if(!G.inCar){const j=G.jeep.p;return[j.x,j.z,'Truck']}return route(DRIVE,p.z<-404?'Iran':'Post Nine, border',34)}
    return null}
  place(dt){const G=this.G,c=G.cam,m=this.mark;if((this.wt-=dt)<0){this.wt=.5;const g=this.goal();if(g){const y=g[4]??G.T.height(g[0],g[1])+1.5;const n=V(g[0],y,g[1]);if(!this.way||this.way.distanceTo(n)>60)this.way=n;this.to=n;this.name=g[2];this.rest=g[3]}else this.to=null}
    const show=settings.guide&&this.to&&!G.viewMode&&!G.mp&&!G.tk&&!this.open&&!G.player.hp.dead&&!G.mission.over;m.hidden=!show;if(!show)return;
    this.way.lerp(this.to,1-Math.exp(-6*dt));const d=this.rest??Math.hypot(this.to.x-G.player.pos.x,this.to.z-G.player.pos.z);const v=this.v.copy(this.way).applyMatrix4(c.matrixWorldInverse);const behind=v.z>-.1;const f=1/Math.tan(c.fov*Math.PI/360);let x=v.x*f/c.aspect/Math.max(.1,Math.abs(v.z)),y=v.y*f/Math.max(.1,Math.abs(v.z));if(behind){x=x||.01;y=-Math.abs(y)-.4;const l=Math.hypot(x,y);x/=l*.3;y/=l*.3}
    const lx=.86,ly=.70;const off=Math.max(Math.abs(x)/lx,Math.abs(y)/ly);const edge=off>1;if(edge){x/=off;y/=off;if(x<-.55&&this.box.className&&y>-.42&&y<.34)y=-.42}
    m.style.transform=`translate(${((x*.5+.5)*innerWidth).toFixed(1)}px,${((-y*.5+.5)*innerHeight).toFixed(1)}px)`;m.classList.toggle('edge',edge);if(edge)m.firstElementChild.style.transform=`rotate(${Math.atan2(x*c.aspect,y).toFixed(3)}rad)`;else m.firstElementChild.style.transform='';
    const o=(G.vm.adsK||0)>.4?.22:d<3.2&&!edge?.35:1;if(o!==this.op){this.op=o;m.style.opacity=o}const t=`${d<100?Math.max(1,Math.round(d)):Math.round(d/10)*10} m`;if(t+this.name!==this.mt){this.mt=t+this.name;m.children[1].textContent=this.name;m.children[2].textContent=t}}
  // ---------------------------------------------------------------- what to press
  begin(l){const G=this.G;this.cur=l;this.s={t:0,look:0,moved:0,run:0,held:0,hit:{},shots:0,swap:0,at:G.player.pos.clone(),n:G.mission.stats.shots,w:G.weapon};const b=this.box;b.replaceChildren();const p=document.createElement('p');p.textContent=l.t;b.append(p);if(l.k.length){const r=document.createElement('div');const wasd=l.k.length===4&&l.k[0]==='forward';r.className=wasd?'keys4':'caps';for(const k of l.k)r.append(cap(k));b.append(r);if(G.input.usingPad)for(const e of r.querySelectorAll('kbd'))e.textContent=PADN[e.dataset.k]||(wasd?'':e.textContent)}
    this.caps=[...b.querySelectorAll('[data-k]')];b.className='on'}
  end(ok){const l=this.cur;if(!l.again)this.seen.add(l.id);this.cur=null;this.gap=ok?1.5:.4;this.box.className=ok?'on ok':'';if(ok)this.oT=.85}
  lit(k,I,look){return k==='m:move'?look>.0005:k==='m:left'?I.firing:k==='m:right'?I.aiming:k==='m:wheel'?!!I.wheel:I.down(k)}
  update(dt,look){const G=this.G,I=G.input;if(I.pressed('help'))this.help(!this.open);this.place(dt);
    if(!settings.guide||this.open||G.player.hp.dead||G.mission.over){if(this.cur||this.box.className)this.box.className='';this.cur=null;return}
    if(this.oT>0&&(this.oT-=dt)<=0&&!this.cur)this.box.className='';
    const fight=G.soldiers.level()>=S.ALERTED;const free=l=>!this.seen.has(l.id)&&!(l.off?.(G))&&l.on(G);
    if(!this.cur){if((this.gap-=dt)<0){this.gap=.3;const c=LESSONS.filter(free).filter(l=>!fight||l.urgent).sort((a,b)=>(b.urgent||0)-(a.urgent||0))[0];if(c)this.begin(c)}return}
    const l=this.cur,s=this.s;s.t+=dt;s.look+=look;s.moved+=Math.min(3,s.at.distanceTo(G.player.pos));s.at.copy(G.player.pos);if(G.player.sprint)s.run+=dt;for(const k of l.k)if(!k.includes(':')){if(I.pressed(k))s.hit[k]=(s.hit[k]||0)+1;if((k==='leanL'||k==='leanR'||k==='jump')&&I.down(k))s.held+=dt}s.shots=G.mission.stats.shots-s.n;s.swap=G.weapon!==s.w;
    for(const e of this.caps){const on=this.lit(e.dataset.k,I,look);if(on)e.t=s.t+.14;e.classList.toggle('lit',on||e.t>s.t)}
    if(s.t>.5&&l.ok(G,s))return this.end(true);if(!l.urgent&&s.t>24)return this.end(false);if(l.off?.(G)||!l.on(G)&&s.t>2)return this.end(false);
    const u=LESSONS.find(x=>x!==l&&(x.urgent||0)>(l.urgent||0)&&free(x));if(u){this.cur=null;this.begin(u)}else if(fight&&!l.urgent){this.cur=null;this.box.className='';this.gap=2}}
  // ---------------------------------------------------------------- all keys on one sheet
  help(on){this.open=on;$('#hud').classList.toggle('helping',on);const e=$('#help');if(!on){e.hidden=true;return}const G=['Move',['forward','back','left','right','sprint','slow','jump','crouch','prone','leanL','leanR']],W=['Fight',['m:left','m:right','reload','w1','w2','light','melee','throw']],O=['Look and use',['interact','binoc','thermal','nv','map','tasks','help']],T={'m:left':'Fire','m:right':'Aim'};
    e.replaceChildren(...[G,W,O].map(([h,l])=>{const s=document.createElement('section'),t=document.createElement('h3');t.textContent=h;s.append(t);for(const k of l){const r=document.createElement('div'),n=document.createElement('span');n.textContent=T[k]||ACTIONS[k];r.append(cap(k),n);s.append(r)}return s}),Object.assign(document.createElement('p'),{textContent:`In the truck: movement keys drive and steer, ${keyName(settings.keys.jump)} brakes, ${keyName(settings.keys.reload)} changes the view, ${keyName(settings.keys.interact)} gets out. Esc pauses. ${keyName(settings.keys.help)} closes this page.`}));e.hidden=false}
}
