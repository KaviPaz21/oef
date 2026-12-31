// Walkable grid for one area, tested against the collision world, with A* and straightened paths.
import {RAPIER,groups,G_WORLD,G_SEE,G_PLAYER} from './physics.js';
const C=.5;
export class Nav{
  constructor(phys,T,x0,z0,x1,z1){Object.assign(this,{phys,T,x0,z0});this.w=Math.ceil((x1-x0)/C);this.h=Math.ceil((z1-z0)/C);const n=this.w*this.h;this.ok=new Uint8Array(n);this.y=new Float32Array(n);
    const sh=new RAPIER.Capsule(.42,.21),f=groups(G_PLAYER,G_WORLD|G_SEE),q={x:0,y:0,z:0,w:1};phys.world.step();
    for(let j=0;j<this.h;j++)for(let i=0;i<this.w;i++){const x=x0+(i+.5)*C,z=z0+(j+.5)*C,k=j*this.w+i;let y=T.height(x,z);const r=phys.ray({x,y:y+.75,z},{x:0,y:-1,z:0},1);if(r)y=y+.75-r.t;this.y[k]=y;this.ok[k]=phys.world.intersectionWithShape({x,y:y+1.02,z},q,sh,undefined,f)?0:1}
    const o=this.ok.slice();this.near=new Uint8Array(n);for(let j=1;j<this.h-1;j++)for(let i=1;i<this.w-1;i++){const k=j*this.w+i;if(o[k]&&(!o[k-1]||!o[k+1]||!o[k-this.w]||!o[k+this.w]))this.near[k]=1}
    this.g=new Float64Array(n);this.from=new Int32Array(n);this.st=new Int32Array(n);this.run=0}
  idx(x,z){const i=Math.floor((x-this.x0)/C),j=Math.floor((z-this.z0)/C);return i<0||j<0||i>=this.w||j>=this.h?-1:j*this.w+i}
  inside(x,z){return this.idx(x,z)>=0}
  free(x,z){const k=this.idx(x,z);return k>=0&&!!this.ok[k]}
  height(x,z){const k=this.idx(x,z);if(k<0)return this.T.height(x,z);const t=this.T.height(x,z);return Math.max(t,this.ok[k]?this.y[k]:t)}
  nearest(x,z,r=8){const c=this.idx(Math.min(this.x0+this.w*C-.3,Math.max(this.x0+.3,x)),Math.min(this.z0+this.h*C-.3,Math.max(this.z0+.3,z)));if(this.ok[c])return c;const ci=c%this.w,cj=c/this.w|0;let b=-1,bd=1e9;for(let d=1;d<r/C&&b<0;d++)for(let j=-d;j<=d;j++)for(let i=-d;i<=d;i++){if(Math.max(Math.abs(i),Math.abs(j))!==d)continue;const a=ci+i,e=cj+j;if(a<0||e<0||a>=this.w||e>=this.h)continue;const k=e*this.w+a;if(this.ok[k]&&i*i+j*j<bd){bd=i*i+j*j;b=k}}return b}
  pt(k){return{x:this.x0+(k%this.w+.5)*C,z:this.z0+((k/this.w|0)+.5)*C}}
  line(a,b){const d=Math.hypot(b.x-a.x,b.z-a.z),n=Math.ceil(d/.22);for(let i=0;i<=n;i++){const t=i/n;if(!this.free(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t))return false}return true}
  path(ax,az,bx,bz){const s=this.nearest(ax,az),e=this.nearest(bx,bz);if(s<0||e<0)return null;const id=++this.run,W=this.w,heap=[],fs=[];const ex=e%W,ey=e/W|0,h=k=>{const dx=Math.abs(k%W-ex),dy=Math.abs((k/W|0)-ey);return Math.max(dx,dy)+.414*Math.min(dx,dy)};
    const push=(k,f)=>{let i=heap.length;heap.push(k);fs.push(f);while(i){const p=(i-1)>>1;if(fs[p]<=f)break;heap[i]=heap[p];fs[i]=fs[p];i=p}heap[i]=k;fs[i]=f};const pop=()=>{const r=heap[0],k=heap.pop(),f=fs.pop();if(heap.length){let i=0;for(;;){let c=i*2+1;if(c>=heap.length)break;if(c+1<heap.length&&fs[c+1]<fs[c])c++;if(fs[c]>=f)break;heap[i]=heap[c];fs[i]=fs[c];i=c}heap[i]=k;fs[i]=f}return r};
    this.g[s]=0;this.st[s]=id;this.from[s]=-1;push(s,h(s));let n=0,bk=s,bh=h(s);while(heap.length&&n++<26000){const k=pop();const hk=h(k);if(hk<bh){bh=hk;bk=k}if(k===e)break;const x=k%W,y=k/W|0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;const X=x+dx,Y=y+dy;if(X<0||Y<0||X>=W||Y>=this.h)continue;const q=Y*W+X;if(!this.ok[q])continue;if(dx&&dy&&(!this.ok[y*W+X]||!this.ok[Y*W+x]))continue;if(Math.abs(this.y[q]-this.y[k])>.5)continue;const g=this.g[k]+(dx&&dy?1.414:1)+(this.near[q]?.6:0);if(this.st[q]===id&&this.g[q]<=g)continue;this.st[q]=id;this.g[q]=g;this.from[q]=k;push(q,g+h(q))}}
    const E=this.st[e]===id?e:bh<8?bk:-1;if(E<0)return null;const p=[];for(let k=E;k>=0;k=this.from[k])p.push(this.pt(k));p.reverse();const o=[p[0]];let i=0;while(i<p.length-1){let j=Math.min(p.length-1,i+60);while(j>i+1&&!this.line(p[i],p[j]))j--;o.push(p[j]);i=j}return o}
}
