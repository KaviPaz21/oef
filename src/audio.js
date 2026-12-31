// Sound: placed in the world, delayed and dulled by distance, with an outdoor echo and a quiet original score.
import {settings} from './settings.js';
import {BASE} from './assets.js';
const WAV=['ak_1','ak_2','ak_3','body0','body1','body2','breath','click','door_c','door_o','grunt0','grunt1','grunt2','grunt3','grunt4','grunt5','grunt6','grunt7','grunt8','heart','m4_1','m4_2','m4_3','metal0','metal1','metal2','pi_1','pi_2','reload1','reload2','sand0','sand1','sand2','sand3','sand4','sand5','start','stone0','stone1','stone2','stone3'];
const MP3=['wind','crickets','radio','engine'];
export class Audio{
  constructor(){this.buf={};this.loops={};this.ready=false;this.tension=0;this.count=0}
  async load(){const C=window.AudioContext||window.webkitAudioContext;if(!C)return;try{this.raw=await Promise.all([...WAV.map(n=>n+'.wav'),...MP3.map(n=>n+'.mp3')].map(async f=>[f.replace(/\..*/,''),await(await fetch(BASE+'s/'+f)).arrayBuffer()]))}catch(e){console.warn('sound files missing',e)}}
  // must follow a click: browsers keep sound off until then
  async start(){if(this.ctx){this.ctx.resume();return}if(!this.raw)return;const x=this.ctx=new(window.AudioContext||window.webkitAudioContext)();
    this.master=x.createGain();const comp=x.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=5;comp.attack.value=.002;comp.release.value=.22;this.master.connect(comp).connect(x.destination);this.setVolume();
    this.duck=x.createGain();this.duck.connect(this.master);this.muffle=x.createBiquadFilter();this.muffle.type='lowpass';this.muffle.frequency.value=20000;this.muffle.connect(this.duck);
    const rv=x.createConvolver();rv.buffer=this.echo(x);const rg=x.createGain();rg.gain.value=.55;rv.connect(rg).connect(this.duck);this.rev=rv;
    await Promise.all(this.raw.map(async([n,b])=>{try{this.buf[n]=await x.decodeAudioData(b)}catch{}}));this.raw=null;this.ready=true;
    this.loop('wind','wind',.0);this.loop('crickets','crickets',.0);this.loop('engine','engine',0);this.score();this.onReady?.()}
  echo(x){const L=x.sampleRate*2.6,b=x.createBuffer(2,L,x.sampleRate);for(let c=0;c<2;c++){const d=b.getChannelData(c);let lp=0;for(let i=0;i<L;i++){const t=i/x.sampleRate;const n=(Math.random()*2-1)*(Math.exp(-t*2.3)*.5+(t>.18&&t<.32?.5*Math.exp(-(t-.18)*9):0)+(t>.5&&t<.8?.28*Math.exp(-(t-.5)*7):0));lp+=(n-lp)*Math.max(.06,.55-t*.3);d[i]=lp*Math.min(1,t*60)}}return b}
  setVolume(){if(this.master)this.master.gain.value=settings.volume*settings.volume*1.5}
  loop(id,name,vol){const b=this.buf[name];if(!b)return;const s=this.ctx.createBufferSource();s.buffer=b;s.loop=true;const g=this.ctx.createGain();g.gain.value=vol;s.connect(g).connect(this.duck);s.start();this.loops[id]={s,g}}
  set(id,vol,rate,t=.25){const l=this.loops[id];if(!l)return;l.g.gain.setTargetAtTime(vol,this.ctx.currentTime,t);if(rate)l.s.playbackRate.setTargetAtTime(rate,this.ctx.currentTime,.08)}
  listener(cam){if(!this.ready)return;const l=this.ctx.listener,e=cam.matrixWorld.elements;this.lx=e[12];this.ly=e[13];this.lz=e[14];if(l.positionX){const t=this.ctx.currentTime,k=(p,v)=>p.setTargetAtTime(v,t,.015);k(l.positionX,e[12]);k(l.positionY,e[13]);k(l.positionZ,e[14]);k(l.forwardX,-e[8]);k(l.forwardY,-e[9]);k(l.forwardZ,-e[10]);k(l.upX,e[4]);k(l.upY,e[5]);k(l.upZ,e[6])}else{l.setPosition(e[12],e[13],e[14]);l.setOrientation(-e[8],-e[9],-e[10],e[4],e[5],e[6])}}
  play(name,{vol=1,rate=1,at=null,ref=2,echo=0,muffled=0,delay=0,jitter=.05}={}){
    if(!this.ready||this.count>44)return;const b=this.buf[name];if(!b)return;const x=this.ctx,s=x.createBufferSource();s.buffer=b;s.playbackRate.value=rate*(1+(Math.random()*2-1)*jitter);const g=x.createGain();g.gain.value=vol;s.connect(g);let n=g,t=x.currentTime+delay;
    if(at){const d=Math.hypot(at.x-this.lx,at.y-this.ly,at.z-this.lz);if(d>ref*170)return;const f=x.createBiquadFilter();f.type='lowpass';f.frequency.value=Math.max(500,(muffled?1100:19000)*Math.exp(-d/130));const p=x.createPanner();p.panningModel=d<45?'HRTF':'equalpower';p.distanceModel='inverse';p.refDistance=ref;p.rolloffFactor=1.05;p.positionX?(p.positionX.value=at.x,p.positionY.value=at.y,p.positionZ.value=at.z):p.setPosition(at.x,at.y,at.z);n.connect(f).connect(p);n=p;t+=d/343}
    n.connect(this.muffle);if(echo&&this.rev){const e=x.createGain();e.gain.value=echo;n.connect(e).connect(this.rev)}
    s.start(t);this.count++;s.onended=()=>{this.count--;g.disconnect();n.disconnect()};return s}
  any(list,o){return this.play(list[Math.random()*list.length|0],o)}
  // slow drone that tightens with danger. All synthesised here, nothing sampled.
  score(){const x=this.ctx,out=x.createGain();out.gain.value=.0;const f=x.createBiquadFilter();f.type='lowpass';f.frequency.value=260;f.Q.value=.8;f.connect(out).connect(this.master);const rev=x.createGain();rev.gain.value=.5;f.connect(rev).connect(this.rev);
    const o=(hz,ty,g,det=0)=>{const a=x.createOscillator(),b=x.createGain();a.type=ty;a.frequency.value=hz;a.detune.value=det;b.gain.value=g;a.connect(b).connect(f);a.start();const l=x.createOscillator(),lg=x.createGain();l.frequency.value=.03+Math.random()*.06;lg.gain.value=g*.6;l.connect(lg).connect(b.gain);l.start();return b};
    o(55,'sawtooth',.10,-5);o(55,'sawtooth',.10,6);o(82.4,'triangle',.12);o(110,'sine',.09,3);const hi=o(116.5,'sawtooth',0);const pulse=x.createOscillator(),pg=x.createGain();pulse.type='sine';pulse.frequency.value=46;pg.gain.value=0;pulse.connect(pg).connect(out);pulse.start();this.sc={out,f,hi,pg};this.beat=0}
  mood(dt,level,menu=false){if(!this.sc)return;this.tension+=(level-this.tension)*Math.min(1,dt*(level>this.tension?1.2:.12));const t=this.ctx.currentTime,k=this.tension;this.sc.out.gain.setTargetAtTime(menu?.30:.06+k*.24,t,.6);this.sc.f.frequency.setTargetAtTime(menu?420:180+k*700,t,.5);this.sc.hi.gain.setTargetAtTime(k>.35?(k-.35)*.12:0,t,.6);
    this.beat-=dt;if(k>.45&&this.beat<=0){this.beat=k>.8?.42:.78;const g=this.sc.pg.gain;g.cancelScheduledValues(t);g.setValueAtTime(0,t);g.linearRampToValueAtTime(.6*k,t+.012);g.exponentialRampToValueAtTime(.001,t+.3)}}
}
