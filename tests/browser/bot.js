// Drives the real game through its own input layer, one simulated step at a time, without drawing.
export function makeBot(G){
  const I=G.input,B={held:new Set(),hits:new Set(),mv:[0,0],aim:false,fire:false,log:[]};
  I.lock=()=>{};I.unlock=()=>{};I.poll=()=>{};I.down=a=>B.held.has(a);I.pressed=a=>B.hits.has(a);I.move=()=>B.mv;I.look=()=>[0,0];Object.defineProperty(I,'aiming',{get:()=>B.aim});Object.defineProperty(I,'firing',{get:()=>B.fire});
  B.step=(n=1,dt=1/30)=>{for(let i=0;i<n;i++){G.sim(dt);B.hits.clear();I.fireHit=false}};
  B.tap=a=>{B.hits.add(a);B.step()};
  B.look=(x,z,y)=>{const p=G.player,c=G.cam.position;p.yaw=Math.atan2(-(x-p.pos.x),-(z-p.pos.z));if(y!==undefined)p.pitch=Math.atan2(y-c.y,Math.hypot(x-c.x,z-c.z))};
  B.walk=(pts,{sprint=false,r=.6,max=90,crouch}={})=>{const P=G.player;if(crouch!==undefined&&(P.stance==='crouch')!==crouch)B.tap('crouch');for(const[x,z]of pts){let t=0,best=1e9,still=0;while(Math.hypot(P.pos.x-x,P.pos.z-z)>r){B.look(x,z);B.mv=[0,1];sprint?B.held.add('sprint'):B.held.delete('sprint');B.step();t+=1/30;const d=Math.hypot(P.pos.x-x,P.pos.z-z);if(d<best-.02){best=d;still=0}else still+=1/30;if(still>1.2){B.hits.add('jump');still=.2;B.stuck=(B.stuck||0)+1}if(t>max||P.hp.dead||G.mission.over){B.mv=[0,0];B.held.clear();B.step();return{ok:false,at:[+P.pos.x.toFixed(1),+P.pos.z.toFixed(1)],to:[x,z],dead:P.hp.dead,over:G.mission.over}}}}B.mv=[0,0];B.held.clear();B.step(6);return{ok:true}};
  B.go=(nav,x,z,o)=>{const p=nav.path(G.player.pos.x,G.player.pos.z,x,z);return p?B.walk(p.slice(1).map(q=>[q.x,q.z]),{r:.35,...o}):{ok:false,why:'no path'}};
  B.use=(v)=>{B.look(v.x,v.z,v.y);B.step(4);B.look(v.x,v.z,v.y);B.step(2);const t=G.pr?.t;B.tap('interact');return t};
  B.state=()=>({p:G.player.pos.toArray().map(x=>+x.toFixed(1)),hp:G.player.hp.hp|0,main:G.mission.main()?.id,cover:+G.crowd.cover.toFixed(2),over:G.mission.over||0,alert:G.soldiers.level(),t:G.mission.stats.t|0,down:G.mission.stats.down});
  return B}
