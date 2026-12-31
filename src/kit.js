// Building kit: walls with openings, floors, roofs and trims, joined per surface, with worn edges and dust.
import * as THREE from 'three';
import {shadowRange} from './scatter.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
const hash=(x,y,z)=>{const s=Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453;return s-Math.floor(s)};
const noise=(x,y,z)=>{const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z),f=t=>t*t*(3-2*t),u=f(x-i),v=f(y-j),w=f(z-k),L=(a,b,t)=>a+(b-a)*t;return L(L(L(hash(i,j,k),hash(i+1,j,k),u),L(hash(i,j+1,k),hash(i+1,j+1,k),u),v),L(L(hash(i,j,k+1),hash(i+1,j,k+1),u),L(hash(i,j+1,k+1),hash(i+1,j+1,k+1),u),v),w)};
// surface: texture set, metres per tile, tint, wobble (m), metal, roughness multiplier
export const MATS={
  mud:{t:'clay_plaster',s:2.6,c:[2.75,2.5,2.35],w:.05,n:1.1},
  plaster:{t:'rough_plaster_broken',s:2.8,c:[1.2,1.28,1.38],w:.015,n:1.2},
  wash:{t:'patterned_clay_plaster',s:2.4,c:[1.25,1.14,1.0],w:.012,n:1},
  brick:{t:'damaged_plaster',s:2.6,c:[1.1,1.02,.92],w:.012,n:1.2},
  concrete:{t:'concrete_wall_008',s:2.6,c:[1.05,.98,.86],w:0,n:1},
  floor:{t:'concrete_floor_worn_001',s:2.5,c:[1.5,1.36,1.16],w:0,n:1},
  tarmac:{t:'worn_asphalt',s:3,c:[1.6,1.45,1.25],w:0,n:1},
  sheet:{t:'worn_corrugated_iron',s:1.7,c:[1.05,.98,.88],w:0,m:.35,n:1},
  sheet2:{t:'corrugated_iron_02',s:1.7,c:[1.6,1.55,1.4],w:0,m:.3,n:1.1},
  green:{t:'green_metal_rust',s:1.6,c:[.9,.95,.85],w:0,m:.2,n:1},
  steel:{t:'rusty_metal_02',s:1.4,c:[.36,.33,.31],w:0,m:.5,n:1},
  planks:{t:'wood_planks_grey',s:1.8,c:[1.7,1.45,1.15],w:0,n:1.2},
  beam:{t:'weathered_planks',s:1.2,c:[1.25,1.1,.92],w:.008,n:1},
};
export class Kit{
  constructor(assets,shading,env,phys,scene){Object.assign(this,{assets,shading,env,phys,scene});this.b=new Map();this.mats=new Map();this.rects=[]}
  material(name,inside){const k=name+(inside?':in':'');if(this.mats.has(k))return this.mats.get(k);const d=MATS[name],t=this.assets.surf[d.t];
    const m=new THREE.MeshStandardMaterial({map:t.c,normalMap:t.n,roughnessMap:t.r,aoMap:t.r,vertexColors:true,roughness:1,metalness:d.m||0});m.normalScale.setScalar(d.n);m.color.setRGB(...d.c);m.name=k;
    if(inside){m.envMap=this.env;m.envMapIntensity=.62}
    m.userData.key='kit'+(inside?1:0);this.shading.use(m);this.mats.set(k,m);return m}
  push(name,geo,inside=false){const k=name+(inside?':in':'');if(!this.b.has(k))this.b.set(k,{name,inside,g:[]});this.b.get(k).g.push(geo)}
  // axis-aligned block turned about y, uv in metres. faces: string of x X y Y z Z to keep; inFaces go to the indoor surface
  block(name,cx,cy,cz,sx,sy,sz,rot=0,{faces='xXyYzZ',inFaces='',base=cy-sy/2,solid=true,surface,seg,uvo=0,shade=1,see=false}={}){
    const M=MATS[name],w=M.w,step=seg??(w>0?.45:sy>1.5?1.2:50),c=Math.cos(rot),s=Math.sin(rot),out={0:{p:[],n:[],u:[],c:[],i:[]},1:{p:[],n:[],u:[],c:[],i:[]}};
    const face=(f,ax,u,v,su,sv,sgn)=>{if(!faces.includes(f))return;const o=out[inFaces.includes(f)?1:0];const nu=Math.max(1,Math.min(60,Math.round(su/step))),nv=Math.max(1,Math.min(30,Math.round(sv/Math.min(step,.9))));const st=o.p.length/3;const half=[sx/2,sy/2,sz/2],nrm=[0,0,0];nrm[ax]=sgn;
      for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const q=[0,0,0];q[ax]=half[ax]*sgn;q[u]=-half[u]+su*i/nu;q[v]=-half[v]+sv*j/nv;let wx=cx+q[0]*c+q[2]*s,wy=cy+q[1],wz=cz-q[0]*s+q[2]*c;
        let nx=nrm[0]*c+nrm[2]*s,ny=nrm[1],nz=-nrm[0]*s+nrm[2]*c;
        const tu=(ax===0?q[2]:q[0])+uvo,tv=ax===1?q[2]:wy-base;const h=wy-base;
        if(w>0){const e=1.15;wx+=(noise(wx*e,wy*e,wz*e)-.5)*2*w;wz+=(noise(wx*e+40,wy*e,wz*e)-.5)*2*w;if(q[1]>half[1]-.01)wy+=(noise(wx*.9,7,wz*.9)-.55)*w*2.4}
        o.p.push(wx,wy,wz);o.n.push(nx,ny,nz);o.u.push(tu/M.s,tv/M.s);
        const gr=noise(wx*1.7,wy*1.1,wz*1.7),dust=ax===1?0:Math.max(0,1-h/(.35+gr*.5)),under=ax===1?0:Math.max(0,1-(sy-h)/.5)*.12*gr,k=shade*(.86+.2*noise(wx*.5,wy*.5,wz*.5))*(1-dust*.28-under);
        o.c.push(k*(1+dust*.05),k*(1-dust*.02),k*(1-dust*.12))}
      const flip=(ax===1?-1:ax===0?-1:1)*sgn;for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=st+j*(nu+1)+i,b=a+1,d=a+nu+1,e=d+1;flip>0?o.i.push(a,b,e,a,e,d):o.i.push(a,e,b,a,d,e)}};
    face('x',0,2,1,sz,sy,-1);face('X',0,2,1,sz,sy,1);face('z',2,0,1,sx,sy,-1);face('Z',2,0,1,sx,sy,1);face('y',1,0,2,sx,sz,-1);face('Y',1,0,2,sx,sz,1);
    for(const k of[0,1]){const o=out[k];if(!o.p.length)continue;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(o.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(o.n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(o.u,2));g.setAttribute('color',new THREE.Float32BufferAttribute(o.c,3));g.setIndex(o.i);if(w>.02)g.computeVertexNormals();this.push(name,g,!!k)}
    if(solid)this.phys.box(cx,cy,cz,sx,sy,sz,rot,surface||(M.m?'metal':/plank|beam/.test(name)?'wood':'stone'),{see});
  }
  // wall from a to b; openings: {at: metres along, w, h, sill}; inside: which side ('L' left of a->b, 'R' right, '' none) is indoors
  wall(name,ax,az,bx,bz,y,h,t,{open=[],inside='',inName,cap}={}){
    const L=Math.hypot(bx-ax,bz-az),rot=Math.atan2(-(bz-az),bx-ax),ux=(bx-ax)/L,uz=(bz-az)/L;const inF=inside==='L'?'z':inside==='R'?'Z':'';
    const seg=(s0,s1,y0,y1,ends)=>{if(s1-s0<.02||y1-y0<.02)return;const m=(s0+s1)/2;this.block(name,ax+ux*m,(y0+y1)/2,az+uz*m,s1-s0,y1-y0,t,rot,{base:y,inFaces:inF,uvo:m,faces:'zZ'+ends})};
    let s=0;const os=[...open].sort((p,q)=>p.at-q.at);for(const o of os){const a=o.at-o.w/2,b=o.at+o.w/2,sl=o.sill||0;seg(s,a,y,y+h,'xXY');if(sl>0)seg(a,b,y,y+sl,'Y');if(sl+o.h<h)seg(a,b,y+sl+o.h,y+h,'yY');s=b;
      if(o.lintel!==false&&h>sl+o.h)this.block(o.frame||'beam',ax+ux*o.at,y+sl+o.h-.06,az+uz*o.at,o.w+.36,.14,t+.06,rot,{solid:false});
      if(o.frameBox){const f=o.frameBox;for(const e of[-1,1])this.block(f,ax+ux*(o.at+e*(o.w/2-.03)),y+sl+o.h/2,az+uz*(o.at+e*(o.w/2-.03)),.06,o.h,.08,rot,{solid:false});this.block(f,ax+ux*o.at,y+sl+o.h/2,az+uz*o.at,o.w,.05,.06,rot,{solid:false});this.block(f,ax+ux*o.at,y+sl+.03,az+uz*o.at,o.w,.06,t+.08,rot,{solid:false})}}
    seg(s,L,y,y+h,'xXY');if(cap)this.block(cap,ax+ux*L/2,y+h+.05,az+uz*L/2,L+.16,.12,t+.16,rot,{solid:false});
  }
  // rectangular room block, walls inside-out aware. doors/windows per side: n s e w
  house(name,cx,cz,w,d,y,h,{t=.4,n=[],s=[],e=[],west=[],roof='mud',parapet=.45,floor='floor',beams=true,over=0,cap}={}){
    const x0=cx-w/2+t/2,x1=cx+w/2-t/2,z0=cz-d/2+t/2,z1=cz+d/2-t/2,H=h+parapet;
    this.wall(name,x0-t/2,z0,x1+t/2,z0,y,H,t,{open:n,inside:'R',cap});this.wall(name,x0-t/2,z1,x1+t/2,z1,y,H,t,{open:s,inside:'L',cap});
    this.wall(name,x0,z0+t/2,x0,z1-t/2,y,H,t,{open:west,inside:'L',cap});this.wall(name,x1,z0+t/2,x1,z1-t/2,y,H,t,{open:e,inside:'R',cap});
    this.block(roof,cx,y+h+.09,cz,w-t*2+.02,.18,d-t*2+.02,0,{faces:'yY',inFaces:'y',base:y+h,shade:.95});
    this.block(floor,cx,y+.02,cz,w-t*.9,.1,d-t*.9,0,{faces:'Y',inFaces:'Y',solid:true});
    if(beams){const nn=Math.floor(w/1.15);for(let i=0;i<nn;i++){const x=cx-w/2+(i+.5)*w/nn;this.round('beam',x,y+h-.1,cz,.085,d+.55,'z',true)}}
    this.rects.push({x:cx,z:cz,w,d,y,h});
  }
  round(name,cx,cy,cz,r,len,axis='y',inside=false,seg=8,solid=false){const g=new THREE.CylinderGeometry(r,r*1.04,len,seg,1);if(axis==='z')g.rotateX(Math.PI/2);if(axis==='x')g.rotateZ(Math.PI/2);g.translate(cx,cy,cz);const u=g.attributes.uv,M=MATS[name];for(let i=0;i<u.count;i++)u.setXY(i,u.getX(i)*r*6.3/M.s,u.getY(i)*len/M.s);const k=.85+hash(cx,cy,cz)*.25;g.setAttribute('color',new THREE.Float32BufferAttribute(new Array(g.attributes.position.count*3).fill(k),3));this.push(name,g,inside);if(solid)this.phys.box(cx,cy,cz,axis==='x'?len:r*2,axis==='y'?len:r*2,axis==='z'?len:r*2,0,MATS[name].m?'metal':'wood')}
  // any prepared geometry (needs position, normal, uv)
  custom(name,g,inside,k=1){if(!g.attributes.color)g.setAttribute('color',new THREE.Float32BufferAttribute(new Array(g.attributes.position.count*3).fill(k),3));if(!g.index){const n=g.attributes.position.count;g.setIndex([...Array(n).keys()])}this.push(name,g,inside)}
  finish(){this.meshes=[];
    // split by 64 m cells so whole towns are not drawn at once
    for(const{name,inside,g}of this.b.values()){const cells=new Map();for(const x of g){x.computeBoundingBox();const c=x.boundingBox.getCenter(new THREE.Vector3());const k=Math.floor(c.x/70)+','+Math.floor(c.z/70);(cells.get(k)||cells.set(k,[]).get(k)).push(x)}
      for(const l of cells.values()){const m=new THREE.Mesh(mergeGeometries(l),this.material(name,inside));m.castShadow=m.receiveShadow=true;m.matrixAutoUpdate=false;this.scene.add(m);this.meshes.push(m)}}
    this.b.clear()}
}
// props: scanned models placed many times, drawn as instances with two detail levels
export class Props{
  constructor(assets,shading,env,phys,scene,terrain){Object.assign(this,{assets,shading,env,phys,scene,terrain});this.s=new Map();this.v=new THREE.Vector3(1e9,0,0)}
  add(model,x,z,rot=0,{y,scale=1,solid=true,inside=false,variant='',surface,tilt=0,roll=0,see=false,shrink=1}={}){
    const k=model+variant+(inside?':in':'');if(!this.s.has(k)){const L=this.assets.lods(model,variant).slice(0,3);if(inside)for(const l of L)for(const p of l){const m=this.inMat(p.mat);p.mat=m}else for(const l of L)for(const p of l)this.shading.use(p.mat);const bb=new THREE.Box3();for(const p of L[0])bb.union(p.geo.boundingBox);this.s.set(k,{L,bb,items:[]})}
    const s=this.s.get(k);const yy=y??this.terrain.height(x,z);const m=new THREE.Matrix4().compose(new THREE.Vector3(x,yy,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt,rot,roll,'YXZ')),new THREE.Vector3(scale,scale,scale));s.items.push(m);
    if(solid){const c=s.bb.getCenter(new THREE.Vector3()),z2=s.bb.getSize(new THREE.Vector3()).multiplyScalar(scale*shrink);c.applyMatrix4(m);const q=new THREE.Quaternion().setFromRotationMatrix(m);if(z2.y>.12)this.phys.ramp(c.x,c.y,c.z,z2.x,z2.y,z2.z,q,surface||'metal')}
    return{m,bb:s.bb,y:yy,top:yy+s.bb.max.y*scale}}
  inMat(src){this.im??=new Map();if(this.im.has(src))return this.im.get(src);const m=src.clone();m.envMap=this.env;m.envMapIntensity=.7;this.shading.use(m);this.im.set(src,m);return m}
  finish(q){for(const s of this.s.values())s.im=s.L.map(l=>l.map(p=>{const im=new THREE.InstancedMesh(p.geo,p.mat,s.items.length);im.castShadow=im.receiveShadow=true;im.frustumCulled=false;im.count=0;im.matrixAutoUpdate=false;this.scene.add(im);return im}));for(const s of this.s.values()){const z=Math.max(1,s.bb.max.y-s.bb.min.y),k=q.lod;s.im.forEach((l,i)=>l.forEach(im=>shadowRange(im,this.shading.csm,i===0?0:(i===1?16:60)*k*z,i===s.im.length-1?1e9:(i===0?16:60)*k*z,8)))}}
  update(cam,q,force){if(!force&&cam.distanceToSquared(this.v)<4)return;this.v.copy(cam);const d1=16*q.lod,d2=60*q.lod;
    for(const s of this.s.values()){const n=s.L.map(()=>0),size=s.bb.max.y-s.bb.min.y,far=Math.max(70,size*170);for(const m of s.items){const e=m.elements,d=Math.hypot(e[12]-cam.x,e[13]-cam.y,e[14]-cam.z);if(d>far)continue;let l=d<d1*Math.max(1,size)?0:d<d2*Math.max(1,size)?1:2;l=Math.min(l,s.L.length-1);for(const im of s.im[l])im.setMatrixAt(n[l],m);n[l]++}
      s.im.forEach((a,l)=>{for(const im of a){im.count=n[l];im.visible=n[l]>0;im.instanceMatrix.needsUpdate=true}})}}
}
