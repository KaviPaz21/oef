// Collision world (Rapier): ground, walls, rocks, a capsule for the player, and ray queries for bullets and sight.
import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
export {RAPIER};
export const G_WORLD=0x0001,G_PLAYER=0x0002,G_VEH=0x0004,G_SEE=0x0008; // SEE: solid but can be seen and shot through (fences)
const grp=(m,f)=>((m<<16)|f)>>>0;
export class Physics{
  static async create(){await RAPIER.init();return new Physics()}
  constructor(){this.world=new RAPIER.World({x:0,y:-9.81,z:0});this.info=new Map();this.fixed=this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed())}
  ground(T){const n=T.n,h=new Float32Array(n*n);for(let x=0;x<n;x++)for(let z=0;z<n;z++)h[x*n+z]=T.h[z*n+x];this.add(RAPIER.ColliderDesc.heightfield(n-1,n-1,h,{x:n-1,y:1,z:n-1}).setFriction(1),'sand')}
  add(desc,surface,{see=false,veh=true}={}){desc.setCollisionGroups(grp(see?G_SEE:G_WORLD,0xffff));const c=this.world.createCollider(desc,this.fixed);this.info.set(c.handle,surface);return c}
  box(x,y,z,sx,sy,sz,rot=0,surface='stone',o){return this.add(RAPIER.ColliderDesc.cuboid(sx/2,sy/2,sz/2).setTranslation(x,y,z).setRotation({x:0,y:Math.sin(rot/2),z:0,w:Math.cos(rot/2)}),surface,o)}
  ramp(x,y,z,sx,sy,sz,q,surface='wood'){return this.add(RAPIER.ColliderDesc.cuboid(sx/2,sy/2,sz/2).setTranslation(x,y,z).setRotation(q),surface)}
  mesh(geo,m,surface='stone'){const p=geo.attributes.position,v=new Float32Array(p.count*3),t=new THREE.Vector3();for(let i=0;i<p.count;i++){t.fromBufferAttribute(p,i).applyMatrix4(m);v[i*3]=t.x;v[i*3+1]=t.y;v[i*3+2]=t.z}const hull=RAPIER.ColliderDesc.convexHull(v);if(hull)this.add(hull,surface)}
  tri(geo,m,surface='stone'){const p=geo.attributes.position,v=new Float32Array(p.count*3),t=new THREE.Vector3();for(let i=0;i<p.count;i++){t.fromBufferAttribute(p,i).applyMatrix4(m);v[i*3]=t.x;v[i*3+1]=t.y;v[i*3+2]=t.z}this.add(RAPIER.ColliderDesc.trimesh(v,new Uint32Array(geo.index.array)),surface)}
  // nearest hit; sight and bullets pass wire fences
  ray(o,d,max,{normal=false,fences=false,veh=true}={}){const f=G_WORLD|(fences?G_SEE:0)|(veh?G_VEH:0);const r=this._r??=new RAPIER.Ray({x:0,y:0,z:0},{x:0,y:0,z:1});r.origin.x=o.x;r.origin.y=o.y;r.origin.z=o.z;r.dir.x=d.x;r.dir.y=d.y;r.dir.z=d.z;
    const h=normal?this.world.castRayAndGetNormal(r,max,true,undefined,grp(0xffff,f)):this.world.castRay(r,max,true,undefined,grp(0xffff,f));if(!h)return null;return{t:h.timeOfImpact,n:h.normal,surface:this.info.get(h.collider.handle)||'metal',collider:h.collider}}
  clear(a,b){const d=this._d??=new THREE.Vector3();d.subVectors(b,a);const l=d.length();if(l<.01)return true;d.divideScalar(l);return!this.ray(a,d,l-.05)}
  step(dt){this.world.timestep=dt;this.world.step()}
}
export const groups=grp;
