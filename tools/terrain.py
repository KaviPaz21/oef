"""Builds the Border Crossing terrain: eroded height field, ground masks and distant mountains.
Everything is invented; no real place is reproduced. Run: python tools/terrain.py public/a/w"""
import sys,json,gzip,os,math,numpy as np
from numba import njit,prange
import scipy.ndimage as nd
from PIL import Image
OUT=sys.argv[1]; os.makedirs(OUT,exist_ok=True)
SUN_EL,SUN_AZ=21.0,None
rng=np.random.default_rng(20261)
def grid_noise(n,cell,seed,shape,ox=0,oz=0,step=1.0):
    r=np.random.default_rng(seed); G=512; ang=r.random((G,G))*2*np.pi; gx,gz=np.cos(ang),np.sin(ang)
    ys,xs=np.mgrid[0:shape[0],0:shape[1]].astype(np.float64); xs=(xs*step+ox)/cell+137.3; ys=(ys*step+oz)/cell+91.7
    return perlin(xs,ys,gx,gz)
def perlin(xs,ys,gx,gz):
    G=gx.shape[0]; xi=np.floor(xs).astype(int); yi=np.floor(ys).astype(int); fx=xs-xi; fy=ys-yi
    f=lambda t:t*t*t*(t*(t*6-15)+10)
    def c(dx,dy):
        a=(yi+dy)%G; b=(xi+dx)%G; return gx[a,b]*(fx-dx)+gz[a,b]*(fy-dy)
    u,v=f(fx),f(fy); return ((c(0,0)*(1-u)+c(1,0)*u)*(1-v)+(c(0,1)*(1-u)+c(1,1)*u)*v)*1.6
def fbm(shape,step,ox,oz,cell,oct,seed,ridged=False,warp=0,gain=.5):
    ys,xs=np.mgrid[0:shape[0],0:shape[1]].astype(np.float64); xs=xs*step+ox; ys=ys*step+oz
    if warp:
        r=np.random.default_rng(seed+99); a=r.random((512,512))*2*np.pi; g=(np.cos(a),np.sin(a))
        wx=perlin(xs/(cell*.8)+31,ys/(cell*.8)+17,*g); wz=perlin(xs/(cell*.8)+71,ys/(cell*.8)+3,*g); xs=xs+wx*warp; ys=ys+wz*warp
    out=np.zeros(shape); amp=1; tot=0; prev=1.0
    for o in range(oct):
        r=np.random.default_rng(seed+o); a=r.random((512,512))*2*np.pi
        n=perlin(xs/cell+137.3+o*7.1,ys/cell+91.7+o*3.7,np.cos(a),np.sin(a))
        if ridged: n=np.clip(1-np.abs(n),0,1)**2.2; out+=n*amp*prev; prev=np.clip(n*1.4,0,1)
        else: out+=n*amp
        tot+=amp; amp*=gain; cell/=2.03
    return out/tot
@njit(cache=True)
def erode(h,n,seed,inertia,cap,dep,ero,evap,steps,minslope,mask):
    np.random.seed(seed); H,W=h.shape
    for i in range(n):
        x=np.random.random()*(W-3)+1; y=np.random.random()*(H-3)+1; dx=dy=0.0; sp=1.0; wa=1.0; se=0.0
        for s in range(steps):
            xi=int(x); yi=int(y); fx=x-xi; fy=y-yi
            a=h[yi,xi]; b=h[yi,xi+1]; c=h[yi+1,xi]; d=h[yi+1,xi+1]
            gx=(b-a)*(1-fy)+(d-c)*fy; gy=(c-a)*(1-fx)+(d-b)*fx; ho=a*(1-fx)*(1-fy)+b*fx*(1-fy)+c*(1-fx)*fy+d*fx*fy
            dx=dx*inertia-gx*(1-inertia); dy=dy*inertia-gy*(1-inertia); l=math.sqrt(dx*dx+dy*dy)
            if l<1e-9: break
            dx/=l; dy/=l; x+=dx; y+=dy
            if x<1 or y<1 or x>=W-2 or y>=H-2: break
            X=int(x); Y=int(y); fX=x-X; fY=y-Y
            hn=h[Y,X]*(1-fX)*(1-fY)+h[Y,X+1]*fX*(1-fY)+h[Y+1,X]*(1-fX)*fY+h[Y+1,X+1]*fX*fY
            dh=hn-ho; c_=max(-dh,minslope)*sp*wa*cap
            if se>c_ or dh>0:
                am=min(dh,se) if dh>0 else (se-c_)*dep; se-=am
                h[yi,xi]+=am*(1-fx)*(1-fy); h[yi,xi+1]+=am*fx*(1-fy); h[yi+1,xi]+=am*(1-fx)*fy; h[yi+1,xi+1]+=am*fx*fy
            else:
                am=min((c_-se)*ero,-dh)*mask[yi,xi]; se+=am
                for oy in range(-1,3):
                    for ox in range(-1,3):
                        yy=yi+oy; xx=xi+ox
                        if 0<=yy<H and 0<=xx<W:
                            w=max(0.0,2.0-math.sqrt((ox-fx)**2+(oy-fy)**2))/9.1; h[yy,xx]-=am*w
            sp=math.sqrt(max(0.0,sp*sp-dh*2.0)); wa*=(1-evap)
@njit(cache=True)
def flow(h):
    H,W=h.shape; f=np.ones((H,W)); idx=np.argsort(-h.ravel())
    for k in idx:
        y=k//W; x=k%W; b=0.0; by=-1; bx=-1
        for oy in(-1,0,1):
            for ox in(-1,0,1):
                yy=y+oy; xx=x+ox
                if 0<=yy<H and 0<=xx<W:
                    d=h[y,x]-h[yy,xx]
                    if ox and oy: d*=.707
                    if d>b: b=d; by=yy; bx=xx
        if by>=0: f[by,bx]+=f[y,x]
    return f
def thermal(h,step,talus,it):
    for _ in range(it):
        for ax in(0,1):
            d=np.diff(h,axis=ax); m=np.clip(np.abs(d)-talus*step,0,None)*np.sign(d)*.25
            if ax==0: h[:-1]+=m; h[1:]-=m
            else: h[:,:-1]+=m; h[:,1:]-=m
    return h
# ---------- distant land, 8 m cells, 8192 m across ----------
N=1025; step=8.0; o=-4096
R=fbm((N,N),step,o,o,1500,7,11,ridged=True,warp=420)
B=fbm((N,N),step,o,o,2600,5,41)
ys,xs=np.mgrid[0:N,0:N]*step+o
r=np.hypot(xs*1.0,ys*.92); far=np.clip((r-560)/1500,0,1)**1.25
gap=np.exp(-((xs+180+(ys+400)*.15)/260)**2)*(ys<-300)      # the pass that the border road runs through
big=18+B*40+(R-.18)*820*far*(1-.72*gap)*(0.75+.5*np.clip(B+.4,0,1))
big+=np.clip(-(ys)-300,0,3000)/3000*60
print('erode far'); big=big.astype(np.float64); erode(big,900000,1,.12,6.0,.25,.28,.018,70,.02,np.ones_like(big)); big=thermal(big,step,.78,20)
# ---------- playable land, 1 m cells ----------
n=1025; s0=-512
yy,xx=np.mgrid[0:n,0:n].astype(np.float64); xx+=s0; yy+=s0
base=nd.map_coordinates(nd.gaussian_filter(big,3),[(yy-o)/step,(xx-o)/step],order=3)
edge=np.clip((512-np.maximum(np.abs(xx),np.abs(yy)))/150,0,1); edge=edge*edge*(3-2*edge)
hill=fbm((n,n),1,s0,s0,240,6,71,ridged=True,warp=70); soft=fbm((n,n),1,s0,s0,170,4,81)
def blob(cx,cz,rx,rz,rot=0):
    c,s=math.cos(rot),math.sin(rot); X=(xx-cx)*c+(yy-cz)*s; Z=-(xx-cx)*s+(yy-cz)*c; return np.exp(-((X/rx)**2+(Z/rz)**2))
ridge=blob(-70,55,150,42,-.32)*1.15+blob(250,-30,95,190,.2)*1.3+blob(-330,-10,110,190,-.15)*1.35+blob(170,-250,150,75,.35)*1.2+blob(-370,-300,110,90)*1.1+blob(10,-300,60,60)*.75+blob(330,280,130,110)*1.1+blob(-30,400,200,60)*.7+blob(-430,300,60,120)*.8
h=base+edge*(soft*5+np.clip(hill-.12,0,None)*62*np.clip(ridge,0,1.4)+ridge*7)
P=json.load(open(os.path.join(os.path.dirname(__file__),'places.json')))
road=[np.array(r['p'],float) for r in P['roads']]
def dist_poly(p):
    d=np.full((n,n),1e9); t=np.zeros((n,n)); L=0; 
    for a,b in zip(p[:-1],p[1:]):
        ab=b-a; l=np.hypot(*ab); u=np.clip(((xx-a[0])*ab[0]+(yy-a[1])*ab[1])/l**2,0,1); q=np.hypot(xx-a[0]-u*ab[0],yy-a[1]-u*ab[1]); m=q<d; d[m]=q[m]; t[m]=(L+u*l)[m]; L+=l
    return d,t,L
def smooth_poly(p,it=4):
    for _ in range(it):
        q=[p[0]]
        for a,b in zip(p[:-1],p[1:]): q+=[a*.75+b*.25,a*.25+b*.75]
        q.append(p[-1]); p=np.array(q)
    return p
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def grade(h,roads,first):
    out=h.copy(); masks=np.zeros((n,n)); 
    for r,(d,t,L) in zip(P['roads'],roads):
        w=r['w']; k=int(L/6)+2; prof=np.zeros(k); cnt=np.zeros(k); 
        near=d<2; bi=np.clip((t[near]/6).astype(int),0,k-1); np.add.at(prof,bi,out[near]); np.add.at(cnt,bi,1); ok=cnt>0; prof=np.interp(np.arange(k),np.arange(k)[ok],prof[ok]/cnt[ok]); prof=nd.gaussian_filter1d(prof,r.get('sm',4),mode='nearest')
        ph=np.interp(t/6-.5,np.arange(k),prof); a=1-ss(w*.55,w*.55+r.get('bank',13),d); out=out*(1-a)+ph*a; masks=np.maximum(masks,(1-ss(w*.38,w*.72,d))*r.get('mask',1))
    for q in P['pads']:
        c,s=math.cos(q['r']),math.sin(q['r']); X=np.abs((xx-q['x'])*c+(yy-q['z'])*s)-q['w']/2; Z=np.abs(-(xx-q['x'])*s+(yy-q['z'])*c)-q['d']/2
        d=np.hypot(np.clip(X,0,None),np.clip(Z,0,None))+np.minimum(np.maximum(X,Z),0); 
        if first: q['y']=float(np.median(out[(X<0)&(Z<0)]))
        a=1-ss(0,q.get('b',22),d); out=out*(1-a)+q['y']*a
    return out,masks
roads=[dist_poly(smooth_poly(p)) for p in road]
h,_=grade(h,roads,True)
keep=np.ones((n,n))
for d,t,L in roads: keep=np.minimum(keep,ss(3,16,d)*.9+.1)
print('erode near'); erode(h,260000,3,.08,3.2,.3,.22,.02,60,.012,keep*edge); h=thermal(h,1,.95,8)
h+=edge*fbm((n,n),1,s0,s0,9,3,55)*.16*np.clip(keep,.25,1)
h,rm=grade(h,roads,False)
rockness=nd.gaussian_filter(np.hypot(*np.gradient(nd.gaussian_filter(h,.8))),1)
# terraced strata on steep rock, so cliffs read as bedded stone
st=ss(.42,.85,rockness)*edge; q=2.6+soft*.8; th=h/q; fr=th-np.floor(th); h=h*(1-st*.55)+st*.55*q*(np.floor(th)+ss(.25,.75,fr)); 
h,rm=grade(h,roads,False)
# ---------- masks ----------
sl=np.hypot(*np.gradient(nd.gaussian_filter(h,1.0)))
fl=np.log1p(nd.gaussian_filter(flow(h+rng.random(h.shape)*1e-3),1.2)); fl=np.clip((fl-2.2)/3.2,0,1)
cav=nd.gaussian_filter(h,7)-h; cav=np.clip(cav/1.6*.5+.5,0,1)
el=math.radians(P['sun']['el']); az=P['sun']['az']; sd=(math.cos(el)*math.sin(az),math.sin(el),math.cos(el)*math.cos(az))   # direction to the sun in game space
def sunvis(h,step,maxd,extra=None):
    vis=np.ones(h.shape); H,W=h.shape; yy_,xx_=np.mgrid[0:H,0:W].astype(np.float32); d=step; hz=math.hypot(sd[0],sd[2]); ux,uz=sd[0]/hz,sd[2]/hz; ta=sd[1]/hz
    while d<maxd:
        s=nd.map_coordinates(h,[yy_+uz*d/step,xx_+ux*d/step],order=1,mode='nearest'); vis=np.minimum(vis,np.clip(.5+(h+.05+ta*d-s)/(d*.02+.15),0,1)); d*=1.06; d+=step*.35
    return vis
full=big.copy()
vb=sunvis(big,step,3000)
v=np.minimum(sunvis(h,1,500),1); vfar=nd.map_coordinates(nd.gaussian_filter(vb,1),[(yy-o)/step,(xx-o)/step],order=1); v=nd.gaussian_filter(v*np.where(edge>.02,1,1),.7)
def ao(h,step,rad):
    a=np.zeros(h.shape)
    for r_ in rad: a+=np.clip((nd.gaussian_filter(h,r_/step)-h)/r_*2.2,0,1)
    return np.clip(1-a/len(rad)*1.5,0,1)
A=ao(h,1,(3,8,20,45)); AB=ao(big,step,(24,60,160))
gravel=np.clip(ss(.10,.34,sl)*.8+fl*.75+np.clip(fbm((n,n),1,s0,s0,46,4,301)*1.6+.1,0,1)*.55-rm*.4,0,1)
rock=ss(.40,.72,sl)
veg=np.clip((fl*1.1+.25+fbm((n,n),1,s0,s0,70,3,401)*.9)*(1-ss(.32,.6,sl))*(1-ss(.05,.5,rm)),0,1)
for q in P['pads']:
    c,s=math.cos(q['r']),math.sin(q['r']); X=np.abs((xx-q['x'])*c+(yy-q['z'])*s)-q['w']/2; Z=np.abs(-(xx-q['x'])*s+(yy-q['z'])*c)-q['d']/2; veg*=np.clip(np.maximum(X,Z)/6,0,1); d=np.maximum(X,Z); rm=np.maximum(rm,(1-ss(-6,3,d))*q.get('mask',.6))
u8=lambda a:(np.clip(a,0,1)*255+.5).astype(np.uint8)
Image.fromarray(np.dstack([u8(rm),u8(gravel),u8(rock)])).save(OUT+'/ma.png',optimize=True)
Image.fromarray(np.dstack([u8(v),u8(A),u8(veg)])).save(OUT+'/mb.png',optimize=True)
def dump(h,name,sc):
    q=np.round((h-h.min())/sc).astype(np.int64); d=np.diff(q,axis=1,prepend=0); d[:,0]=np.diff(q[:,0],prepend=0); z=((d<<1)^(d>>63)).astype(np.uint16); b=z.astype('<u2').tobytes(); b=b[0::2]+b[1::2]; open(OUT+'/'+name,'wb').write(gzip.compress(b,9)); return float(h.min())
# distant land: hollow out the middle so it never pokes through the near ground
inner=(np.maximum(np.abs(ys),np.abs(xs))<512-16); hb=big.copy(); 
g=nd.map_coordinates(h,[np.clip(ys-s0,0,n-1),np.clip(xs-s0,0,n-1)],order=1); inn=(np.maximum(np.abs(ys),np.abs(xs))<=512); hb[inn]=g[inn]; hb[inner]-=14
hm=hb[::2,::2]; m1=dump(h,'h.bin',.005); m2=dump(hm,'f.bin',.05)
gx=np.gradient(big,step,axis=1); gz=np.gradient(big,step,axis=0); l=np.sqrt(gx**2+gz**2+1); fs=np.hypot(gx,gz)
Image.fromarray(np.dstack([u8(-gx/l*.5+.5),u8(-gz/l*.5+.5),u8(vb*.999)])).save(OUT+'/fn.png',optimize=True)
Image.fromarray(u8(AB)).save(OUT+'/fa.png',optimize=True)
json.dump({'n':n,'min':m1,'sc':.005,'fn':hm.shape[0],'fmin':m2,'fsc':.05,'pads':P['pads']},open(OUT+'/meta.json','w'))
# preview
L=np.array(sd); gx=np.gradient(h,axis=1); gz=np.gradient(h,axis=0); l=np.sqrt(gx**2+gz**2+1); sh=np.clip((-gx*L[0]+L[1]-gz*L[2])/l,0,1)*v+.25*A
c=np.dstack([sh*(.8-.1*rock+rm*.2),sh*(.66-.1*rock+veg*.1),sh*(.48-rock*.05)]); Image.fromarray(u8(c)).save('/root/ter/near.png')
gx=np.gradient(big,step,axis=1); gz=np.gradient(big,step,axis=0); l=np.sqrt(gx**2+gz**2+1); Image.fromarray(u8(np.clip((-gx*L[0]+L[1]-gz*L[2])/l,0,1)*vb*.8+.2*AB)).save('/root/ter/far.png')
print('near',h.min(),h.max(),'far',big.min(),big.max(),{q['n']:round(q['y'],1) for q in P['pads']})
