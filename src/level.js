// Mission 1 places: desert airstrip, logistics yard, handover compound, border post, ruins and the road between them.
// All locations, names and layouts are invented.
import * as THREE from 'three';
import {Kit,Props} from './kit.js';
import {rng} from './scatter.js';
export const PADS=[[-180,322,116,104],[52,178,96,72],[-34,-100,76,62],[-182,-402,60,44]];
const RUINS=[[118,96,17,13],[-14,44,16,12],[86,24,12,10],[-108,-222,14,11]];
export const keepOut=(x,z,p=0)=>{for(const[cx,cz,w,d]of PADS)if(Math.abs(x-cx)<w/2-2+p&&Math.abs(z-cz)<d/2-2+p)return true;for(const[cx,cz,w,d]of RUINS)if(Math.abs(x-cx)<w/2+p&&Math.abs(z-cz)<d/2+p)return true;
  if(Math.abs(z-356)<14+p&&x>-450&&x<-50)return true;if(Math.abs(z+402)<1.4+p)return true;return false};
export function sign(lines,w,h,{bg='#c9bfa6',fg='#2a2620',size=.34,px=256}={}){const c=document.createElement('canvas');c.width=px*w/h|0;c.height=px;const x=c.getContext('2d');x.fillStyle=bg;x.fillRect(0,0,c.width,c.height);const r=rng(lines.join().length*31+7);
  x.fillStyle=fg;x.textAlign='center';x.textBaseline='middle';lines.forEach((l,i)=>{x.font=`600 ${px*size*(i?.62:1)}px "Barlow Condensed",sans-serif`;x.fillText(l,c.width/2,px*(lines.length>1?(.36+i*.36):.52),c.width*.92)});
  for(let i=0;i<900;i++){x.globalAlpha=r()*.22;x.fillStyle=r()<.5?'#5b4430':'#d8cdb4';const s=r()*r()*px*.09;x.fillRect(r()*c.width,r()*px,s*(.4+r()),s*.5)}for(let i=0;i<40;i++){x.globalAlpha=.10;x.fillStyle='#4a2f1b';const a=r()*c.width;x.fillRect(a,r()*px*.2,1+r()*3,px*(.2+r()*.7))}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t}
export function buildLevel(ctx){
  const{assets,shading,env,phys,scene,terrain:T}=ctx;const K=new Kit(assets,shading,env,phys,scene),P=new Props(assets,shading,env,phys,scene,T),r=rng(515);
  const H=(x,z)=>T.height(x,z);const L={kit:K,props:P,use:[],lamps:[],signs:[],rects:K.rects,covers:[],dyn:{}};
  const add=(m,x,z,rot=0,o)=>P.add(m,x,z,rot,o);const cover=(x,z)=>L.covers.push(new THREE.Vector3(x,H(x,z),z));
  const board=(lines,x,y,z,rot,w,h,o)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,.05),[0,1,2,3,4,5].map(i=>shading.use(i===4?new THREE.MeshStandardMaterial({map:sign(lines,w,h,o),roughness:.78}):(L.back??=new THREE.MeshStandardMaterial({color:0x6b6358,roughness:.8})))));m.position.set(x,y,z);m.rotation.y=rot;m.castShadow=m.receiveShadow=true;scene.add(m);return m};
  const lampMat=new THREE.MeshStandardMaterial({color:0x222222,emissive:0xffd9a0,emissiveIntensity:5});shading.use(lampMat);
  const lamp=(x,y,z,power=14,color=0xffd9b0)=>{const m=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,1.1,8).rotateZ(Math.PI/2),lampMat);m.position.set(x,y,z);scene.add(m);L.lamps.push({p:new THREE.Vector3(x,y-.12,z),power,color})};
  const fence=(ax,az,bx,bz)=>{const n=Math.round(Math.hypot(bx-ax,bz-az)/1.86),rot=Math.atan2(-(bz-az),bx-ax);for(let i=0;i<n;i++){const a=(i+.5)/n,x=ax+(bx-ax)*a,z=az+(bz-az)*a;const x1=ax+(bx-ax)*i/n,z1=az+(bz-az)*i/n;const y=Math.min(H(x1,z1),H(ax+(bx-ax)*(i+1)/n,az+(bz-az)*(i+1)/n));add('fence',x,z,rot,{y:y-.03,solid:false});add('fence_post',x1,z1,rot,{y:H(x1,z1)-.05,solid:false})}
    const l=Math.hypot(bx-ax,bz-az),seg=Math.ceil(l/8);for(let i=0;i<seg;i++){const a=(i+.5)/seg,x=ax+(bx-ax)*a,z=az+(bz-az)*a;phys.box(x,H(x,z)+1.1,z,l/seg+.1,3.4,.1,rot,'metal',{see:true})}};
  const bags=(x,z,rot,n=5,rows=3)=>{for(let j=0;j<rows;j++)for(let i=0;i<n-(j%2);i++){const o=(i-(n-1)/2+(j%2)*.5)*.56;const px=x+Math.cos(rot)*o,pz=z-Math.sin(rot)*o;add('sandbag',px,pz,rot+Math.PI/2+(r()-.5)*.12,{y:H(x,z)+.09+j*.165,scale:1.02+r()*.06,solid:false})}phys.box(x,H(x,z)+rows*.09,z,n*.56,rows*.19,.34,rot,'sand');cover(x+Math.sin(rot)*.8,z+Math.cos(rot)*.8);cover(x-Math.sin(rot)*.8,z-Math.cos(rot)*.8)};
  const barrels=(x,z,n,m='barrel_a')=>{for(let i=0;i<n;i++)add(r()<.7?m:'barrel_b',x+(i%3)*.68+r()*.08,z+(i/3|0)*.7+r()*.1,r()*6)};
  // ------------------------------------------------ airstrip
  {const y=H(-180,300);
    K.house('wash',-190,293,26,11,y,3.5,{t:.3,roof:'floor',floor:'floor',beams:false,parapet:.35,cap:'concrete',s:[{at:8,w:2.4,h:2.4,frameBox:'steel'},{at:14,w:2.2,h:1.2,sill:1,frameBox:'steel'},{at:18.5,w:2.2,h:1.2,sill:1,frameBox:'steel'},{at:23,w:2.2,h:1.2,sill:1,frameBox:'steel'}],n:[{at:19,w:2.4,h:2.4,frameBox:'steel'},{at:4,w:1.8,h:1.1,sill:1.1,frameBox:'steel'},{at:8,w:1.8,h:1.1,sill:1.1,frameBox:'steel'},{at:12.5,w:1.8,h:1.1,sill:1.1,frameBox:'steel'}],e:[{at:5,w:1.6,h:1.1,sill:1.1,frameBox:'steel'}],west:[]});
    K.wall('wash',-184,287.8,-184,293.2,y,3.4,.16,{open:[]});K.wall('wash',-203,293.2,-197.6,293.2,y,3.4,.16,{open:[]});
    // passenger canopy
    for(let i=0;i<5;i++)K.round('steel',-201+i*5.5,y+1.5,301.6,.06,3,'y',false,10,true);K.block('sheet2',-190,y+3.05,300.75,25,.07,4.2,0,{solid:false});K.block('steel',-190,y+2.96,302.4,25,.12,.1,0,{solid:false});
    // small control cabin on the roof
    K.house('wash',-199,293,5,5,y+3.68,2.3,{t:.2,roof:'sheet2',floor:'floor',beams:false,parapet:.05,n:[{at:2.5,w:3.4,h:1.1,sill:.9,frameBox:'steel'}],s:[{at:2.5,w:3.4,h:1.1,sill:.9,frameBox:'steel'}],e:[{at:2.5,w:3.4,h:1.1,sill:.9,frameBox:'steel'}],west:[{at:2.5,w:3.4,h:1.1,sill:.9,frameBox:'steel'}]});
    for(let i=0;i<4;i++){K.round('steel',-196.9,y+7.2+i*1.4,290.9,.03,1.4)}
    board(['SAHREZ AIRSTRIP','DOMESTIC ARRIVALS'],-190,y+3.55,302.5,0,6.4,1.0);board(['EXIT'],-182.8,y+2.75,297.95-10.1,0,1,.3,{bg:'#3f5b46',fg:'#e8e4d6',size:.6});board(['SAHREZ AIRSTRIP'],-187,y+3.25,287.4,Math.PI,5.2,.7);
    for(let i=0;i<8;i++)add('chair',-200+(i%4)*.8,295.6+(i/4|0)*1.6,(i/4|0)?Math.PI:0,{y:y+.07,inside:true});add('desk',-181.5,295.2,Math.PI,{y:y+.07,inside:true});add('clipboard',-181.2,295.1,.4,{y:y+.86,inside:true,solid:false});add('trashbag',-179,290,1,{y:y+.07,inside:true});add('shelves',-179.1,292.6,Math.PI/2,{y:y+.07,inside:true});add('pot',-186,297.2,0,{y:y+.07,inside:true,scale:1.8});
    lamp(-196,y+3.3,293);lamp(-181,y+3.3,292.5);
    for(const x of[-196,-184])add('walllamp',x,298.75,0,{y:y+2.55,solid:false});add('aircon',-178.6,299,0,{y:y+.05});add('aircon',-201,287.1,Math.PI,{y:y+.05});add('cctv',-202.8,298.8,.6,{y:y+3,solid:false});add('cctv',-177.2,287.2,-2.4,{y:y+3,solid:false});
    // hangar: half-round corrugated shell on a low wall
    const hx=-154,hz=307,hw=17,hd=15;for(const s of[-1,1])K.wall('concrete',hx+s*hw/2,hz-hd/2,hx+s*hw/2,hz+hd/2,y,1.1,.3);const g=new THREE.CylinderGeometry(hw/2,hw/2,hd,40,1,true,0,Math.PI);g.rotateZ(Math.PI/2);g.rotateY(Math.PI/2);{const u=g.attributes.uv;for(let i=0;i<u.count;i++)u.setXY(i,u.getX(i)*16,u.getY(i)*9)}const g1=g.clone();g1.scale(1,.78,1);g1.translate(hx,y+1.05,hz);g1.computeVertexNormals();const up=g1.attributes.normal.getY(20)>0;
    const flip=q=>{const f=q.clone(),i=f.index.array;for(let k=0;k<i.length;k+=3){const t=i[k];i[k]=i[k+1];i[k+1]=t}f.computeVertexNormals();return f};K.custom('sheet',up?g1:flip(g1));K.custom('sheet',up?flip(g1):g1.clone(),true);phys.tri(g1,new THREE.Matrix4(),'metal');
    K.block('floor',hx,y+.0,hz,hw,.1,hd,0,{faces:'Y',inFaces:'Y',solid:false});K.wall('sheet2',hx-hw/2,hz-hd/2,hx+hw/2,hz-hd/2,y,5.6,.08,{inside:'R'});
    add('car',-158,305,.1,{y:y+.05,inside:true});add('toolchest',-149,301.5,-.3,{y:y+.05,inside:true});add('generator',-148,304.5,1.4,{y:y+.05,inside:true});barrels(-161,310,4);add('handtruck',-147.6,308,2.2,{y:y+.05,inside:true});add('ladder',-147.2,311,-1.3,{y:y+.05,inside:true});lamp(hx,y+6.2,hz);
    // aircraft, stands, clutter
    L.plane=add('plane',-214,343,.55,{solid:false});phys.box(-214,H(-214,343)+1.6,343,9,2.4,2.2,.55+Math.PI/2,'metal');for(const[x,z]of[[-205,334],[-204.2,334.6],[-203.7,333.6]])add('crate_wood',x,z,r()*3);add('crate_long',-206,331.4,.5);add('box',-203.6,333.6,.7,{y:H(-204,334)+.33});add('handtruck',-201.8,332.6,-.8);barrels(-226,322,6);add('tyre',-222.4,321,0,{tilt:Math.PI/2,solid:false});add('jerrycan',-223.6,322.6,.7);
    add('car',-206,281.6,1.5);L.van=add('car',-171,281.8,1.62);
    // perimeter wire: gate to the road at x=-148, a worn gap by the generators on the east side
    fence(-236,277,-152.6,277);fence(-143.4,277,-120,277);fence(-120,277,-120,300);fence(-120,304.6,-120,330);fence(-236,277,-236,330);
    fence(-177,283.2,-177,277);K.house('concrete',-139.4,281,3.4,3,y,2.5,{t:.18,roof:'floor',beams:false,parapet:.1,west:[{at:1.5,w:1.4,h:1,sill:1}],s:[{at:1.7,w:.95,h:2.05}],n:[{at:1.7,w:1.3,h:1,sill:1}]});
    for(const s of[-1,1])K.block('concrete',-148+s*4.9,y+1.2,277,.5,2.5,.5);board(['SAHREZ AIRSTRIP','STOP AT THE GATE'],-139.2,y+2.0,276.7,Math.PI,2.6,.8);add('barrier_b',-155.4,272,.2);add('barrier_b',-141.6,271,-.3);
    for(const[x,z]of[[-222,300],[-168,300.5],[-128,290]]){K.round('steel',x,H(x,z)+3,z,.07,6,'y',false,8,true);add('seclight',x,z,r()*6,{y:H(x,z)+5.8,solid:false})}
    for(let i=0;i<9;i++){const x=-430+i*46;for(const s of[-13.5,13.5]){K.block('concrete',x,H(x,356+s)+.12,356+s,.5,.35,.5,0,{solid:false})}}
    L.start={x:-203,z:328,yaw:.25};L.gate1=[-148,277];
  }
  // ------------------------------------------------ logistics yard
  {const y=H(52,178),w=(a,b,c,d,o)=>K.wall('brick',a,b,c,d,y-.3,2.75,.3,{cap:'concrete',...o});
    w(4,214,45,214);w(56,214,100,214);w(100,214,100,142);w(4,142,16,142);w(23.5,142,66,142);w(71,142,100,142,{});w(4,142,4,177);w(4,181,4,214);
    for(const s of[45,56])K.block('concrete',s,y+1.5,214,.7,3.4,.7);board(['KOH TRANSPORT','STORES AND FREIGHT'],50.5,y+3.8,214,0,6.4,1.1);for(const s of[47.6,53.4])K.round('steel',s,y+3.3,214,.05,1.2);K.block('steel',50.5,y+3.15,214,11,.14,.14,0,{solid:false});
    // warehouse 34 x 18
    const wx=74,wz=163,W=34,D=18,h=6.4,x0=wx-W/2,x1=wx+W/2,z0=wz-D/2,z1=wz+D/2;
    K.wall('sheet',x0,z1,x1,z1,y,h,.12,{inside:'L',open:[{at:8,w:4.4,h:4.2,frameBox:'steel'},{at:27,w:1.1,h:2.15,frameBox:'steel'}]});K.wall('sheet',x0,z0,x1,z0,y,h,.12,{inside:'R',open:[{at:20,w:1.1,h:2.15,frameBox:'steel'}]});K.wall('sheet',x0,z0,x0,z1,y,h,.12,{inside:'L',open:[{at:9,w:3.6,h:3.6,frameBox:'steel'}]});K.wall('sheet',x1,z0,x1,z1,y,h,.12,{inside:'R'});
    for(const s of[-1,1]){const a=.17,len=(D/2+.6)/Math.cos(a);const g=new THREE.BoxGeometry(W+1,.07,len,30,1,12);const p=g.attributes.position,u=g.attributes.uv;for(let i=0;i<p.count;i++)u.setXY(i,p.getX(i)/1.7,p.getZ(i)/1.7);g.rotateX(s*a);g.translate(wx,y+h+(D/4)*Math.tan(a)+.02,wz+s*(D/4+.12));const gi=g.clone();gi.translate(0,-.06,0);K.custom('sheet2',g);K.custom('sheet2',gi,true);const q=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),s*a);phys.ramp(wx,y+h+(D/4)*Math.tan(a),wz+s*(D/4+.1),W+1,.1,len,q,'metal')}
    for(const x of[x0,x1]){const t=new THREE.Shape([new THREE.Vector2(-D/2,0),new THREE.Vector2(D/2,0),new THREE.Vector2(0,D/2*Math.tan(.17))]);const g=new THREE.ExtrudeGeometry(t,{depth:.1,bevelEnabled:false});const u=g.attributes.uv,p=g.attributes.position;for(let i=0;i<u.count;i++)u.setXY(i,p.getX(i)/1.7,p.getY(i)/1.7);g.rotateY(Math.PI/2);g.translate(x-.05,y+h,wz);K.custom('sheet',g)}
    for(let i=0;i<=6;i++){const x=x0+.2+i*(W-.4)/6;for(const z of[z0+.2,z1-.2])K.block('steel',x,y+h/2,z,.2,h,.24,0,{inFaces:'xXzZ'});for(const s of[-1,1]){const g=new THREE.BoxGeometry(.14,.26,D/2/Math.cos(.17));g.rotateX(s*.17);g.translate(x,y+h+D/4*Math.tan(.17)-.2,wz+s*D/4);K.custom('steel',g,true)}K.block('steel',x,y+h-.1,wz,.1,.16,D-.4,0,{inFaces:'xXyYzZ',solid:false})}
    K.block('floor',wx,y+.03,wz,W-.2,.12,D-.2,0,{faces:'Y',inFaces:'Y'});for(let i=0;i<5;i++)lamp(x0+4+i*6.6,y+5.6,wz,20);
    for(const[x,z,ro]of[[66,155.6,0],[70,155.6,0],[82,155.6,0],[86.2,155.6,0],[88.6,162,1.57],[88.6,166,1.57]])add('shelves',x,z,ro,{y:y+.09,inside:true});
    for(const[x,z]of[[63,166.4],[64.4,166.6],[63.6,168.2],[72.6,162],[74.1,162.2],[73.2,163.8],[80,167],[81.4,166.4],[84.6,160]]){const c=add(r()<.5?'crate_mil':'crate_long',x,z,r()*.5+(r()<.5?0:1.57),{y:y+.09,inside:true});if(r()<.55)add('box',x+.1,z,r()*3,{y:c.top,inside:true,solid:false});cover(x,z+1)}
    for(const[x,z]of[[77,169],[77.7,169.4],[78.3,168.8]])add('cement',x,z,r()*3,{y:y+.09,inside:true});add('cement',77.4,169.1,1,{y:y+.27,inside:true});add('handtruck',69.6,167.4,1,{y:y+.09,inside:true});add('generator',60.4,157,.4,{y:y+.09,inside:true});add('propane',59.4,158.8,0,{y:y+.09,inside:true});add('propane',59.7,159.4,0,{y:y+.09,inside:true});
    board(['STORE 2'],59,y+4.9,z1+.12,0,2.2,.7);
    // contact's office
    K.house('plaster',22,163,13,9,y,3,{t:.38,s:[{at:9.5,w:1.05,h:2.1}],e:[{at:4.6,w:1.3,h:1.1,sill:1}],west:[{at:4.6,w:1.1,h:.9,sill:1.2}],n:[{at:4,w:1.1,h:.9,sill:1.2}]});K.wall('wash',20.4,159,20.4,167.2,y,3,.16,{open:[{at:5.9,w:1,h:2.1}],inside:'L'});
    add('table',17.4,161.2,0,{y:y+.07,inside:true});L.radio=add('radio',16.7,161.2,.2,{y:y+.87,inside:true,solid:false});add('chair',17.6,162.5,Math.PI,{y:y+.07,inside:true});add('chair',24.6,161,1.2,{y:y+.07,inside:true});for(const[a,b,c]of[[26.9,167,.2],[27.5,166.5,1],[20.9,159.6,.1],[21.4,160.2,2],[15.9,159.4,.4]])add('box',a,b,c,{y:y+.24,inside:true});add('crate_wood',21.4,167,0,{y:y+.07,inside:true});add('clipboard',25.1,159.6,.5,{y:y+.86,inside:true,solid:false});add('toolchest',26.1,159.7,-.1,{y:y+.86,inside:true,solid:false});add('desk',25.4,159.7,0,{y:y+.07,inside:true});add('shelves',16.1,164.6,Math.PI/2,{y:y+.07,inside:true});add('basket',18.6,166.4,0,{y:y+.07,inside:true,solid:false,scale:1.4});add('pot',19.6,166.6,0,{y:y+.07,inside:true,scale:1.6});add('box',27.4,166.2,.3,{y:y+.24,inside:true});add('jerrycan',27.6,165.2,1,{y:y+.07,inside:true});
    const cr=add('crate_long',23.4,166.3,0,{y:y+.07,inside:true});L.kitCrate=new THREE.Vector3(23.4,cr.top,166.3);L.mapSpot=new THREE.Vector3(17.75,y+.885,161.2);lamp(17.6,y+2.75,163,9);lamp(24.4,y+2.75,163,9);add('ladder',29.2,164.5,-1.57,{y});add('aircon',28.8,161,1.57,{y:y+.03});barrels(26.8,168.2,3);
    // containers
    const con=(m,x,z,ro,lift=0)=>{const c=add(m,x,z,ro,{y:y+lift,surface:'metal'});cover(x+Math.cos(ro)*3.8,z-Math.sin(ro)*3.8);return c};con('container',38,196,0);con('container_b',38.4,199,.03);con('container',38.3,197.4,.05,2.27);con('container_b',63,190,1.52);con('container',70,186,1.6);con('container',70.2,192.6,1.55);con('container_b',84,200,0);con('container',84.5,206,.1);con('container',33,177,1.57);con('container_b',89,184,.9);
    L.yardVan=null;add('car',12,196,.2);add('car',14.4,203,1.4);barrels(8,184,8);barrels(92,176,6);for(const[x,z]of[[52,172],[53.6,172.8],[46,184],[47.3,185],[60,198],[61.4,198.8],[78,193],[79.2,194]]){add(r()<.5?'crate_wood':'crate_long',x,z,r()*3);cover(x+.9,z)}
    add('barrier_a',44,205,.3);add('barrier_a',57.4,206,-.2);add('tyre',10.6,190.6,0,{tilt:Math.PI/2,solid:false});add('tyre',10.9,190.9,0,{tilt:Math.PI/2,y:H(10,190)+.18,solid:false});add('trashbag',29.6,172,0);add('trashbag',30.3,172.4,2);
    for(const[x,z]of[[30,186],[56,176],[80,178],[97,206]]){K.round('steel',x,y+3.2,z,.07,6.4,'y',false,8,true);add('seclight',x,z,r()*6,{y:y+6.2,solid:false})}
  }
  // ------------------------------------------------ handover compound
  {const y=H(-34,-100),w=(a,b,c,d,hh=2.7,o)=>K.wall('mud',a,b,c,d,y-.4,hh+.4+(r()-.5)*.2,.46,o);
    w(4,-69,4,-72);w(4,-90,4,-131);w(4,-131,-48,-131);w(-66,-131,-72,-131);w(-72,-131,-72,-69);w(-72,-69,-36,-69);w(-36,-69,-34,-69,1.3);w(-34,-69,-32.2,-69,.45);w(-28.6,-69,-27,-69,.7);w(-27,-69,-25,-69,1.7);w(-25,-69,4,-69);
    for(const[x,z]of[[4,-71.6],[4,-90.4],[-47.6,-131],[-66.4,-131]])K.block('mud',x,y+1.55,z,1.1,3.7,1.1);
    for(let i=0;i<10;i++)add('rocks_m',-31+r()*3-1.5,-69+(r()-.5)*3,r()*6,{variant:r()<.5?'_':'',solid:false,...{variant:r()<.5?'a':'b'},scale:.6+r()*.7});
    K.house('mud',-13,-113,19,10.5,y,3.1,{t:.5,s:[{at:5,w:1.15,h:2.1},{at:10.4,w:1,h:.9,sill:1.15},{at:15.4,w:1,h:.9,sill:1.15}],west:[{at:5.2,w:.9,h:.8,sill:1.3}],e:[{at:4.6,w:1.05,h:2.1}],n:[{at:4,w:.9,h:.8,sill:1.4},{at:14,w:.9,h:.8,sill:1.4}]});K.wall('mud',-12.2,-117.8,-12.2,-108.2,y,3.1,.34,{open:[{at:6.4,w:1.05,h:2.1}]});
    add('table',-7.4,-114.6,1.57,{y:y+.07,inside:true});L.manifest=new THREE.Vector3(-7.4,y+.885,-114.5);add('clipboard',-7.4,-114.5,1.7,{y:y+.87,inside:true,solid:false});add('chair',-8.6,-114.2,1.4,{y:y+.07,inside:true});add('chair',-6.1,-115,-1.6,{y:y+.07,inside:true});add('radio',-7.35,-115.05,1.4,{y:y+.87,inside:true,solid:false});add('shelves',-9,-117.2,0,{y:y+.07,inside:true});for(const[x,z]of[[-20.6,-116.6],[-19.2,-116.8],[-20.2,-115.2],[-14.2,-110.2]])add(r()<.5?'crate_mil':'crate_long',x,z,r()*.4,{y:y+.07,inside:true});add('ammo',-19.2,-116.7,.6,{y:y+.5,inside:true,solid:false});add('ammo',-14.1,-110.2,.6,{y:y+.5,inside:true,solid:false});lamp(-8,y+2.85,-113,9);lamp(-17,y+2.85,-113,9);
    add('ladder',-3,-113.6,1.4,{y});add('jerrycan',-18.8,-106.9,.3);add('jerrycan',-19.2,-106.8,1.3);
    K.house('mud',-58,-82,11,8,y,2.9,{t:.46,e:[{at:4,w:1.05,h:2.05}],s:[{at:5,w:.9,h:.8,sill:1.3}],n:[{at:4,w:.9,h:.8,sill:1.3}]});add('shelves',-62,-82,1.57,{y:y+.07,inside:true});add('crate_mil',-58,-84.4,0,{y:y+.07,inside:true});add('crate_wood',-56,-79.4,1,{y:y+.07,inside:true});L.ammo2=new THREE.Vector3(-58,y+.4,-84.4);lamp(-58,y+2.65,-82,8);
    // shade over the vehicle bay
    for(const[x,z]of[[-45,-126],[-33,-126],[-45,-117],[-33,-117]])K.round('beam',x,y+1.5,z,.08,3.1,'y',false,8,true);K.block('sheet',-39,y+3.1,-121.5,13.4,.06,10.4,0,{solid:false});for(const x of[-45,-41,-37,-33])K.round('beam',x,y+3,-121.5,.06,10.2,'z');
    L.jeep={x:-39,z:-121,yaw:Math.PI/2-.12};
    // lookout
    {const tx=-66,tz=-121,th=4.4;for(const a of[-1.2,1.2])for(const b of[-1.2,1.2])K.round('beam',tx+a,y+th/2+1.2,tz+b,.09,th+2.6,'y',false,8,true);K.block('planks',tx,y+th,tz,2.9,.12,2.9);for(const[a,b,c,d]of[[0,1.4,2.9,.08],[0,-1.4,2.9,.08],[-1.4,0,.08,2.9],[1.4,.5,.08,1.9]])K.block('planks',tx+a,y+th+.55,tz+b,c,.8,d);K.block('sheet',tx,y+th+2.5,tz,3.6,.06,3.6,0,{solid:false});const q=new THREE.Quaternion();for(const s of[-1,1])for(const f of[0,1]){const g=new THREE.BoxGeometry(.08,.1,4.6);g.rotateX(s*1.05);if(f)g.rotateY(Math.PI/2);g.translate(tx+(f?0:s*1.2),y+th/2,tz+(f?s*1.2:0));const u=g.attributes.uv;K.custom('beam',g)}add('ladder',tx+1.7,tz-1,-1.3,{y:y,scale:2});L.tower=new THREE.Vector3(tx,y+th+.06,tz)}
    bags(6.4,-93,1.35,6,4);bags(8.8,-70,1.8,5,4);bags(-27,-92,.2,5);bags(-46,-104,-.5,6);bags(-44.6,-134.4,.2,5,4);bags(-68,-134.8,-.3,5,4);bags(-30,-107,1.57,4);
    for(const[x,z]of[[-24,-78],[-22.6,-77.4],[-23.2,-79.6],[-40,-84],[-41.4,-84.8],[-48,-94],[-10,-98],[-8.6,-98.8]]){const c=add(r()<.6?'crate_long':'crate_mil',x,z,r()*3);cover(x+.9,z+.6);if(r()<.4)add('ammo',x,z,r()*3,{y:c.top,solid:false})}
    barrels(-1.4,-126,7);barrels(-52,-72.6,5);add('generator',-22,-120.4,0,{y});add('propane',-23.2,-120,0);add('car',-44,-75,1.35);add('car',-1,-77.4,.1,{solid:true});add('barrier_a',13,-68,.9);add('barrier_a',13.4,-83,-.8);add('handtruck',-47.4,-118,.4);add('tyre',-47,-123.6,0,{tilt:Math.PI/2,solid:false});add('tyre',-47.1,-123.4,0,{tilt:Math.PI/2,y:y+.17,solid:false});add('trashbag',-64,-76,0);
    for(const[x,z]of[[-24,-103.6],[-50,-86]]){K.round('steel',x,y+2.6,z,.06,5.4,'y',false,8,true);add('seclight',x,z,r()*6,{y:y+5.1,solid:false})}
  }
  // ------------------------------------------------ border post
  {const y=H(-182,-402);
    for(const s of[-1,1])for(let x=0;x<6;x++){const a=-181+s*(6+x*46),b=-181+s*(6+Math.min(6,x+1)*46);if(Math.abs(b)<470)fence(a,-402,b,-402)}
    K.house('wash',-194,-397,6,5,y,2.8,{t:.24,roof:'floor',beams:false,parapet:.2,e:[{at:1.4,w:1,h:2.1},{at:3.7,w:1.3,h:1,sill:1}],s:[{at:3,w:1.6,h:1,sill:1}],n:[{at:3,w:1.6,h:1,sill:1}]});K.house('wash',-168,-407,6,5,y,2.8,{t:.24,roof:'floor',beams:false,parapet:.2,west:[{at:1.4,w:1,h:2.1},{at:3.7,w:1.3,h:1,sill:1}],s:[{at:3,w:1.6,h:1,sill:1}]});
    add('desk',-195.2,-398.4,0,{y:y+.07,inside:true});add('chair',-195,-397.2,Math.PI,{y:y+.07,inside:true});lamp(-194,y+2.6,-397,8);lamp(-168,y+2.6,-407,8);
    // canopy across the lane
    for(const x of[-188.4,-173.6])for(const z of[-405.5,-398.5])K.round('steel',x,y+2.6,z,.12,5.2,'y',false,12,true);K.block('sheet2',-181,y+5.2,-402,16.4,.12,9,0,{solid:false});K.block('green',-181,y+5.12,-397.45,16.4,.42,.08,0,{solid:false});K.block('green',-181,y+5.12,-406.55,16.4,.42,.08,0,{solid:false});
    board(['BORDER POST 9','HAVE PAPERS READY'],-181,y+5.95,-397.4,0,5.6,1.1);
    for(const[x,z,a]of[[-186.6,-385,1.57],[-186.8,-388.4,1.5],[-174.4,-379,1.6],[-174.6,-382.6,1.5],[-187.4,-413,1.57],[-174.8,-416,1.57]])add('barrier_b',x,z,a);bags(-190.4,-389.6,.2,6,4);bags(-171.6,-391,-.2,6,4);bags(-190,-411,0,5,4);
    barrels(-199.6,-393,4);add('generator',-164,-403.4,1.57,{y});add('crate_long',-165,-399.6,.2);add('car',-202,-404,.1);
    const arm=new THREE.Group();arm.position.set(-187.2,y+1.05,-402);const am=new THREE.Mesh(new THREE.BoxGeometry(12.6,.1,.1),(()=>{const c=document.createElement('canvas');c.width=512;c.height=16;const x=c.getContext('2d');for(let i=0;i<16;i++){x.fillStyle=i%2?'#7e2a20':'#cfc8b6';x.fillRect(i*32,0,32,16)}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return shading.use(new THREE.MeshStandardMaterial({map:t,roughness:.6}))})());am.position.x=6.1;am.castShadow=true;arm.add(am);scene.add(arm);K.block('concrete',-187.4,y+.55,-402,.5,1.2,.5);L.dyn.arm=arm;L.dyn.armCol=phys.box(-181,y+1.05,-402,12.4,.35,.2,0,'metal');L.border={x:-181,z:-402,y};
  }
  // ------------------------------------------------ ruined farms on the way
  for(const[i,[cx,cz,w,d]]of RUINS.entries()){const y=H(cx,cz),R=rng(i*77+5);const part=(ax,az,bx,bz)=>{const n=Math.max(3,Math.round(Math.hypot(bx-ax,bz-az)/1.6));let hh=1+R()*1.8;for(let k=0;k<n;k++){hh=Math.min(2.7,Math.max(.15,hh+(R()-.5)*1.3));if(R()<.13)continue;const a=k/n,b=(k+1)/n,mx=ax+(bx-ax)*(a+b)/2,mz=az+(bz-az)*(a+b)/2;K.wall('mud',ax+(bx-ax)*a,az+(bz-az)*a,ax+(bx-ax)*b,az+(bz-az)*b,H(mx,mz)-.6,hh+.6,.42)}};
    const x0=cx-w/2,x1=cx+w/2,z0=cz-d/2,z1=cz+d/2;part(x0,z0,x1,z0);part(x1,z0,x1,z1);part(x1,z1,x0,z1);part(x0,z1,x0,z0);part(cx+R()*3,z0,cx+R()*3,z1-2);for(let k=0;k<14;k++)add('rocks_m',cx+(R()-.5)*w,cz+(R()-.5)*d,R()*6,{variant:R()<.5?'a':'b',solid:false,scale:.5+R()*.8});add('barrel_b',x0+1.5,z0+1.5,0);add('pot',x1-2,z1-2,0,{scale:2,solid:false});cover(x0+1,cz);cover(x1-1,cz)}
  // ------------------------------------------------ roadside: poles and wires, stones, signs
  {const pts=[[-139,254],[-96,243],[-52,236],[-8,225],[34,219],[110,205],[152,172],[170,128],[163,84],[137,42],[108,8],[76,-40],[36,-64]];const tops=[];pts.forEach(([x,z],i)=>{const a=pts[Math.min(i+1,pts.length-1)],b=pts[Math.max(i-1,0)],rot=Math.atan2(-(a[1]-b[1]),a[0]-b[0])+Math.PI/2;const p=add(i%4===2?'pole_b':'pole_a',x,z,rot,{solid:false,y:H(x,z)-.35,scale:1.25});phys.box(x,H(x,z)+3,z,.22,7,.22,0,'wood');tops.push([-.62,0,.62].map(o=>new THREE.Vector3(x+Math.cos(rot)*o,p.y+7.3,z-Math.sin(rot)*o)))});
    const pos=[];for(let i=0;i+1<tops.length;i++)for(let k=0;k<3;k++){const a=tops[i][k],b=tops[i+1][k];let q=null;for(let s=0;s<=14;s++){const t=s/14,v=a.clone().lerp(b,t);v.y-=Math.sin(Math.PI*t)*1.15;if(q)pos.push(q.x,q.y,q.z,v.x,v.y,v.z);q=v}}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));const wm=new THREE.LineBasicMaterial({color:0x14110e});scene.add(new THREE.LineSegments(g,wm));
    for(const[x,z,ro,l]of[[-128,245,2.6,['KOH YARD','1']],[58,-50,.9,['BORDER','ROAD CONTROLLED']],[-206,-292,.2,['BORDER 100 m','SLOW']]]){const y=H(x,z);for(const s of[-.55,.55])K.round('steel',x+Math.cos(ro)*s,y+.9,z-Math.sin(ro)*s,.035,1.9);board(l,x,y+1.6,z,ro,1.7,.8)}}
  K.finish();P.finish(ctx.q);
  const lights=[0,1,2,3].map(()=>{const l=new THREE.PointLight(0xffd9b0,0,13,1.8);scene.add(l);return l});
  L.updateLights=p=>{L.lamps.sort((a,b)=>a.p.distanceToSquared(p)-b.p.distanceToSquared(p));lights.forEach((l,i)=>{const a=L.lamps[i];l.position.copy(a.p);const d=a.p.distanceTo(p);l.intensity=a.power*2.4*Math.max(0,1-Math.max(0,d-18)/16);l.color.set(a.color)})};
  return L;
}
