// Game rules with no drawing or browser code, so tests/ can run them alone.
export const S={UNAWARE:0,SUSPICIOUS:1,INVESTIGATING:2,SEARCHING:3,ALERTED:4,COMBAT:5};
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
export const DETECT={range:62,close:2.5,gain:.6,decay:.12,decayDelay:1.5,suspiciousAt:.25,investigateAt:.55,suspicion:4,investigate:14,search:35,alerted:10,memory:3};
export function sightGain(T,s,difficulty=1){
  if(!(s.visible>0))return 0;const L=clamp(s.light??1,0,1),R=T.range*(.12+.88*L);if(s.dist>=R)return 0;if(s.dist<=T.close)return 8*T.gain;
  const near=1-(s.dist-T.close)/Math.max(.01,R-T.close);return T.gain*(.08+2.4*near*near)*s.visible*(.25+.75*L)*(s.stance??1)*(s.focus??1)*(.55+.9*clamp(s.speed??0,0,1))*difficulty;
}
export class Detection{
  constructor(d=1,T=DETECT){this.T=T;this.d=d;this.state=0;this.meter=0;this.t=0;this.quiet=1e3;this.contact=1e3;this.wary=false}
  tick(dt,sight){const T=this.T;this.t+=dt;this.quiet+=dt;this.contact+=dt;const g=sightGain(T,sight,this.d)*(this.wary?1.35:1);
    if(g>0){this.quiet=0;this.meter=Math.min(1,this.meter+g*dt);const hot=this.state>=S.ALERTED;if(hot)this.meter=Math.max(this.meter,.6);if(this.meter>=(hot?.6:1)){this.contact=0;this.enter(S.COMBAT)}}
    else if(this.quiet>T.decayDelay&&this.state<S.ALERTED)this.meter=Math.max(0,this.meter-T.decay*dt);this.advance()}
  hear(loud,shot){if(loud<=0)return;this.quiet=0;if(shot)return this.raise(S.ALERTED,.8);this.meter=Math.min(.9,this.meter+loud*.6*this.d);this.advance()}
  report(){this.quiet=0;this.raise(S.ALERTED,.75)} evidence(){this.quiet=0;this.raise(S.SEARCHING,.6)} hit(){this.quiet=0;this.raise(S.ALERTED,.9)} arrived(){if(this.state===S.INVESTIGATING)this.enter(S.SEARCHING)}
  enter(n){if(n===this.state)return;this.state=n;this.t=0;if(n>=S.SEARCHING)this.wary=true}
  raise(n,m){this.meter=Math.max(this.meter,m);if(this.state<n)this.enter(n);else if(this.state===n)this.t=0}
  calm(){this.meter=0;this.enter(0)}
  advance(){const T=this.T;switch(this.state){case 0:if(this.meter>=T.suspiciousAt)this.enter(1);break;case 1:if(this.meter>=T.investigateAt)this.enter(2);else if(this.quiet>T.suspicion)this.calm();break;case 2:if(this.t>T.investigate&&this.quiet>T.suspicion)this.enter(3);break;case 3:if(this.t>T.search&&this.quiet>T.suspicion)this.calm();break;case 4:if(this.t>T.alerted)this.enter(3);break;case 5:if(this.contact>T.memory)this.enter(4)}}
}
export class Health{
  constructor(armour=0){this.hp=100;this.armour=armour;this.bleed=0;this.since=1e3}
  get dead(){return this.hp<=0}
  // zone: head, torso or limb
  hit(damage,zone='torso',pen=.4,scale=1){let d=damage*scale*(zone==='head'?4:zone==='limb'?.6:1);if(zone==='torso'&&this.armour>0){const stop=this.armour*(1-pen);d*=1-stop;this.armour=Math.max(0,this.armour-.12)}this.hp=Math.max(0,this.hp-d);this.since=0;if(d>18&&!this.dead)this.bleed=Math.min(3,this.bleed+(d>40?1.2:.6));return d}
  tick(dt){if(this.dead)return;this.since+=dt;if(this.bleed>0){this.hp=Math.max(1,this.hp-this.bleed*dt*.8);this.bleed=Math.max(0,this.bleed-dt*.16);return}if(this.since>6){const cap=Math.min(100,Math.max(25,Math.ceil(this.hp/25)*25));this.hp=Math.min(cap,this.hp+dt*5)}}
}
export const WEAPONS={
  carbine:{name:'KR-4 carbine',mag:30,rpm:760,modes:['auto','single'],reload:2.35,empty:3.0,noise:120,dmg:34,pen:.45,v0:880,drag:.0011,spread:2.6,aimSpread:.09,aimTime:.24,zoom:.62,kick:.62,side:.24,sway:.55,weight:3.4,start:90},
  pistol:{name:'P-9 pistol, suppressed',mag:12,rpm:420,modes:['single'],reload:1.8,empty:2.2,noise:14,dmg:27,pen:.15,v0:300,drag:.0016,spread:2.1,aimSpread:.2,aimTime:.17,zoom:.8,kick:.9,side:.28,sway:.45,weight:1.1,start:48},
};
export class Weapon{
  constructor(id){this.id=id;this.d=WEAPONS[id];this.ammo=this.d.mag;this.reserve=this.d.start;this.mode=0;this.cool=0;this.reloading=0;this.held=0;this.heat=0;this.chamber=true}
  get auto(){return this.d.modes[this.mode]==='auto'}
  tick(dt){this.cool=Math.max(0,this.cool-dt);this.heat=Math.max(0,this.heat-dt*3.2);if(this.reloading>0){this.reloading-=dt;if(this.reloading<=0){this.reloading=0;const n=Math.min(this.d.mag-this.ammo,this.reserve);this.ammo+=n;this.reserve-=n;return'reloaded'}}}
  trigger(pressed,held){if(this.reloading||this.cool>0)return null;if(!(pressed||(held&&this.auto)))return null;if(this.ammo<=0)return pressed?'dry':null;this.ammo--;this.cool=60/this.d.rpm;this.heat=Math.min(6,this.heat+1);return'shot'}
  reload(){if(this.reloading||this.ammo>=this.d.mag||this.reserve<=0)return 0;this.reloadTime=this.reloading=this.ammo?this.d.reload:this.d.empty;return this.reloading}
}
// mission objectives: a goal opens when what it needs is done; early progress on a locked goal is kept
export class Objectives{
  constructor(list){this.o=list.map(x=>({...x,n:0,state:'locked'}));this.log=[];this.open()}
  get(id){return this.o.find(x=>x.id===id)}
  open(){let ch=true;while(ch){ch=false;for(const x of this.o){if(x.state==='locked'&&(x.requires||[]).every(r=>this.get(r).state==='done')){x.state='active';ch=true;this.log.push(['open',x])}if(x.state==='active'&&x.n>=(x.count||1)){x.state='done';ch=true;this.log.push(['done',x])}}}}
  event(id){for(const x of this.o){if(x.fail===id&&x.state==='active'){x.state='failed';this.log.push(['failed',x])}if(x.event===id&&x.state!=='done'&&x.state!=='failed')x.n++}this.open();const l=this.log;this.log=[];return l}
  active(){return this.o.filter(x=>x.state==='active')}
  get complete(){return this.o.every(x=>x.optional||x.state==='done')} get failed(){return this.o.some(x=>!x.optional&&x.state==='failed')}
  save(){return this.o.map(x=>[x.id,x.state,x.n])} load(s){for(const[i,st,n]of s){const o=this.get(i);if(o){o.state=st;o.n=n}}this.log=[]}
}
export const NOISE={prone:1,slow:2,crouch:4,walk:9,sprint:22};
