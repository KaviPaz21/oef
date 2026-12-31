// Keyboard, mouse and gamepad, read as actions. Bindings come from the settings.
import {settings} from './settings.js';
const PAD={jump:0,crouch:1,reload:2,interact:3,leanL:4,leanR:5,tasks:8,pause:9,sprint:10,melee:11,binoc:12,thermal:13,w1:14,w2:15};
export class Input{
  constructor(el){
    this.el=el;this.keys=new Set();this.hit=new Set();this.mx=this.my=0;this.wheel=0;this.fire=this.aim=false;this.fireHit=this.aimHit=false;this.locked=false;this.captureKey=null;this.pad=null;this.padPrev=[];this.usingPad=false;this.enabled=false;
    addEventListener('keydown',e=>{if(this.captureKey){e.preventDefault();const f=this.captureKey;this.captureKey=null;f(e.code);return}if(!this.enabled)return;if(e.code!=='F11'&&e.code!=='F12'&&!e.metaKey)e.preventDefault();if(!e.repeat){this.keys.add(e.code);this.hit.add(e.code)}});
    addEventListener('keyup',e=>this.keys.delete(e.code));addEventListener('blur',()=>this.clear());
    addEventListener('mousemove',e=>{if(!this.locked)return;if(Math.abs(e.movementX)>400||Math.abs(e.movementY)>400)return;this.mx+=e.movementX;this.my+=e.movementY;this.usingPad=false});
    addEventListener('mousedown',e=>{if(!this.enabled)return;if(!this.locked){this.lock();return}if(e.button===0){this.fire=this.fireHit=true}if(e.button===2){this.aim=this.aimHit=true}});
    addEventListener('mouseup',e=>{if(e.button===0)this.fire=false;if(e.button===2)this.aim=false});
    addEventListener('contextmenu',e=>e.preventDefault());addEventListener('wheel',e=>{if(this.locked)this.wheel+=Math.sign(e.deltaY)},{passive:true});
    document.addEventListener('pointerlockchange',()=>{const was=this.locked;this.locked=document.pointerLockElement===el;if(was&&!this.locked){this.clear();if(this.enabled)this.onUnlock?.()}});
  }
  clear(){this.keys.clear();this.hit.clear();this.fire=this.aim=this.fireHit=this.aimHit=false;this.mx=this.my=0}
  lock(){try{const p=this.el.requestPointerLock({unadjustedMovement:true});p?.catch?.(()=>{try{this.el.requestPointerLock()?.catch?.(()=>{})}catch{}})}catch{try{this.el.requestPointerLock()}catch{}}}
  unlock(){if(document.pointerLockElement)document.exitPointerLock()}
  poll(dt){
    const p=[...(navigator.getGamepads?.()||[])].find(x=>x&&x.connected);this.pad=p;this.padHit={};if(!p){this.pfire=this.paim=false;return}
    const b=p.buttons.map(x=>x.pressed||x.value>.4);for(const[a,i]of Object.entries(PAD))if(b[i]&&!this.padPrev[i])this.padHit[a]=true;if(b.some(x=>x))this.usingPad=true;
    if(b[7]&&!this.padPrev[7])this.fireHit=true;this.pfire=!!b[7];this.paim=!!b[6];this.padPrev=b;
    const dz=(x,y)=>{const l=Math.hypot(x,y);if(l<.16)return[0,0];const k=(l-.16)/.84/l;return[x*k,y*k]};const[rx,ry]=dz(p.axes[2]||0,p.axes[3]||0);if(rx||ry){this.usingPad=true;const c=v=>v*Math.abs(v);this.mx+=c(rx)*1250*dt;this.my+=c(ry)*800*dt}
    this.lx=dz(p.axes[0]||0,p.axes[1]||0);
  }
  down(a){if(this.keys.has(settings.keys[a]))return true;return!!(this.pad&&PAD[a]!==undefined&&this.pad.buttons[PAD[a]]?.pressed)}
  pressed(a){return this.hit.has(settings.keys[a])||!!this.padHit?.[a]}
  get pausePressed(){return this.hit.has('Escape')||!!this.padHit?.pause}
  move(){let x=(this.down('right')?1:0)-(this.down('left')?1:0),y=(this.down('forward')?1:0)-(this.down('back')?1:0);if(this.pad&&this.lx){x+=this.lx[0];y-=this.lx[1]}const l=Math.hypot(x,y);return l>1?[x/l,y/l]:[x,y]}
  get firing(){return this.fire||this.pfire} get aiming(){return this.aim||this.paim}
  look(){const r=[this.mx,this.my];this.mx=this.my=0;return r}
  end(){this.hit.clear();this.fireHit=this.aimHit=false;this.wheel=0;this.padHit={}}
}
export const keyName=c=>({Space:'Space',ShiftLeft:'Shift',ShiftRight:'Right Shift',ControlLeft:'Ctrl',ControlRight:'Right Ctrl',AltLeft:'Alt',AltRight:'Right Alt',Tab:'Tab',ArrowUp:'Up',ArrowDown:'Down',ArrowLeft:'Left',ArrowRight:'Right'}[c]||c.replace(/^Key|^Digit/,''));
