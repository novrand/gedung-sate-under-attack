# Membuat kepala.blend dan kepala.glb dari bahan MakeHuman (CC0). Atur dulu MAKEHUMAN, lihat dasar.py.
# blender -b --factory-startup --python model/buat/kepala.py -- <folder ini> <folder keluaran>
import sys,os; sys.dont_write_bytecode=True; A=sys.argv[sys.argv.index('--')+1:]; sys.path.insert(0,A[0]); from bentuk import *
import bpy,math,time
OUT=A[1]; N=2048; t0=time.time(); rng=np.random.default_rng(7)
ss=lambda a,b,x:(lambda k:k*k*(3-2*k))(np.clip((x-a)/(b-a),0,1))
def img(p): i=bpy.data.images.load(p); w,h=i.size; a=np.empty(w*h*4,'f'); i.pixels.foreach_get(a); return a.reshape(h,w,4)
def samp(a,u,v): # bilinear, u v 0..1, v dari bawah
    h,w=a.shape[:2]; x=np.clip(u*w-.5,0,w-1.001); y=np.clip(v*h-.5,0,h-1.001); i=x.astype(int); j=y.astype(int); f=(x-i)[...,None]; g=(y-j)[...,None]
    return a[j,i]*(1-f)*(1-g)+a[j,i+1]*f*(1-g)+a[j+1,i]*(1-f)*g+a[j+1,i+1]*f*g
# ---------- kulit ----------
AS=S+'aset/'
def neck(P):
    P=P.copy(); k=1-ss(1.5,1.548,P[:,1]); ax=.018; x=P[:,0]; z=P[:,2]-ax; r=np.hypot(x,z)+1e-9; q=np.minimum(r,.056-.022*(1-ss(1.468,1.512,P[:,1]))); s=1+(q/r-1)*k; P[:,0]=x*s; P[:,2]=z*s+ax+.009*(1-ss(1.468,1.512,P[:,1])); P[:,1]-=np.maximum(0,1.505-P[:,1])*.75 # leher masuk jauh ke dalam kerah
    e=ss(.0795,.09,np.abs(P[:,0]))*ss(1.6,1.62,P[:,1]); P[:,0]-=np.sign(P[:,0])*e*np.maximum(0,np.abs(P[:,0])-.0815)*.8; return P # telinga merapat di balik pelindung
P0=neck(game(B)); fs=[f for f in F['body'] if min(P0[c[0]-1,1] for c in f)<1.733 and min(P0[c[0]-1,1] for c in f)>1.452 and max(abs(P0[c[0]-1,0]) for c in f)<.1]
isl=lambda f:(lambda u,v:'muka' if u>.6 and v>.145 else 'mulut' if u>.6 else 'mata' if u<.2 else 'leher')(T[f[0][1]-1][0],T[f[0][1]-1][1])
fs=[f for f in fs if not(isl(f)=='mata' and min(P0[c[0]-1,2] for c in f)>-.081)] # bagian belakang rongga mata tidak terlihat
used=sorted({c[0]-1 for f in fs for c in f}); R=-np.ones(len(V),int); R[used]=range(len(used))
# wajah mendapat piksel terbanyak; pelipis dan tengkuk dirapatkan
wv=lambda v:np.interp(v,[.149,.35,.617,.818],[0,.0905,.3575,.448]); wu=lambda u:np.interp(u,[.663,.74,.994],[0,.031,.285]); KS=.985/.448; PAD=.006; SPLIT=PAD*2+.285*KS; X0=SPLIT+.008
def tuv(f,c):
    u,v=T[c[1]-1]; k=isl(f)
    if k=='muka': return (PAD+wu(u)*KS,PAD+wv(v)*KS)
    if k=='leher': return (X0+(u-.249)*1.25,.485+(v-.869)*1.1)
    if k=='mulut': return (X0+.002+(u-.758)*.42,.605+(v-.012)*.4)
    return (X0+.09+(u-.012)*.45,.61+(v-.547)*.45)
print('kulit',len(used),'titik',len(fs),'muka; batas',SPLIT)
VT=[];FC=[];UV=[] # titik, muka, uv per sudut
FC+=[[R[c[0]-1] for c in f] for f in fs]; UV+=[[tuv(f,c) for c in f] for f in fs]; SRC=[[tuple(T[c[1]-1]) for c in f] for f in fs]
LID={'lirikBawah':.32*(RAUT['pejamKiri']+RAUT['pejamKanan']),'lirikAtas':.45*ex(('eye-left-opened-up',1),('eye-right-opened-up',1))} # kelopak mengikuti arah pandang
PART={}
nv=len(used); PART['kulit']=(0,nv)
# ---------- bola mata ----------
EW=.985-X0; EB=(X0,.995-EW,EW) # kotak mata: x, y, lebar
eg=[];ef=[];eu=[]; NR,NS=13,28; r=ER*SC*.985
for cen in (0,1):
    b=len(eg); ang=np.concatenate([[0],np.linspace(.09,1.62,NR)])
    for i,a in enumerate(ang):
        for j in range(1 if i==0 else NS):
            th=j/NS*2*np.pi; d=np.sin(a); q=r+.00062*np.clip(1-(d*r/.0066)**2,0,1); eg.append((cen,np.array([d*np.cos(th)*r,d*np.sin(th)*r,-np.cos(a)*q]))); eu.append((EB[0]+EB[2]*(.5+.49*d*np.cos(th)*(a if a>1.2 else 1)/(max(a,1))),EB[1]+EB[2]*(.5+.49*d*np.sin(th)*(a if a>1.2 else 1)/(max(a,1)))))
    I=lambda i,j:b+(0 if i==0 else 1+(i-1)*NS+j%NS)
    for i in range(NR):
        for j in range(NS): ef.append([I(0,0),I(1,j+1),I(1,j)] if i==0 else [I(i,j),I(i,j+1),I(i+1,j+1),I(i+1,j)])
def spin(y,p): # rad: y kanan +, p atas +
    cy,sy,cp,sp=np.cos(y),np.sin(y),np.cos(p),np.sin(p); RX=np.array([[1,0,0],[0,cp,-sp],[0,sp,cp]]); RY=np.array([[cy,0,-sy],[0,1,0],[sy,0,cy]]); return np.array([RY@RX@v for c,v in eg])
# muka ke -z: kanan prajurit +x
LK={'lirikKanan':spin(math.radians(22),0),'lirikKiri':spin(-math.radians(22),0),'lirikAtas':spin(0,math.radians(13)),'lirikBawah':spin(0,-math.radians(15))}
EI=np.array([c for c,v in eg]); S0=spin(0,0)
print('uji lirik kanan dx',(LK['lirikKanan'][0]-spin(0,0)[0]).round(4),'atas dy',(LK['lirikAtas'][0]-spin(0,0)[0]).round(4))
b=nv; FC+=[[i+b for i in f] for f in ef]; UV+=[[eu[i] for i in f] for f in ef]; nv+=len(eg); PART['mata']=(b,nv)
# ---------- gigi ----------
TB=(X0,.30,EW,.16); tb=[]
ti=np.concatenate([idx('helper-upper-teeth'),idx('helper-lower-teeth')]); tr={a:i for i,a in enumerate(ti)}; g=game(B)[ti]; nu=len(idx('helper-upper-teeth'))
def tuvs(i):
    p=g[i]; up=i<nu; h=g[:nu] if up else g[nu:]; a=math.atan2(p[0],-(p[2]+.045)); v=(p[1]-h[:,1].min())/np.ptp(h[:,1]); return (TB[0]+TB[2]*np.clip(.5+a/3.4,.01,.99),TB[1]+TB[3]*(.52+.46*v if up else .02+.46*v))
b=nv; tf=[f for kx in ('helper-upper-teeth','helper-lower-teeth') for f in F[kx]]; FC+=[[tr[c[0]-1]+b for c in f] for f in tf]; UV+=[[tuvs(tr[c[0]-1]) for c in f] for f in tf]
nv+=len(ti); PART['gigi']=(b,nv)
# ---------- bulu mata ----------
LV,LT,LF=load(AS+'eyelashes/eyelashes01/eyelashes01.obj'); li=[];on=False
for l in open(AS+'eyelashes/eyelashes01/eyelashes01.mhclo'):
    q=l.split()
    if q[:1]==['verts']: on=True; continue
    if on and q and q[0].isdigit(): li.append(int(q[0]))
assert len(li)==len(LV); li=np.array(li)
def lash(P,cs):
    o=P[li].copy()
    for cen in cs:
        m=np.sign(o[:,0])==np.sign(cen[0]); d=o[m]-cen; rr=np.linalg.norm(d,axis=1); e=ER*SC*1.03; o[m]=cen+d*((np.where(rr>e,e+(rr-e)*.5,rr))/rr)[:,None]
    return o
LB=(X0,.01,EW); b=nv; l0=game(B)[li]; lf=[f for q in LF.values() for f in q if np.mean([l0[c[0]-1,1] for c in f])>1.6632-.0008]; print('bulu',len(lf)); FC+=[[c[0]-1+b for c in f] for f in lf]; UV+=[[(LB[0]+LB[2]*LT[c[1]-1][0],LB[1]+.28*LT[c[1]-1][1]) for c in f] for f in lf]
nv+=len(li); PART['bulu']=(b,nv)
def susun(B,n='diam'): # semua titik satu kepala: kulit, bola mata, gigi, bulu mata
    cs=mata(B); c=(cs[0]+cs[1])/2; d=RAUT.get(n,LID.get(n,0)); G=game(B+d,c); cs=[game(q,c) for q in cs]
    q=G[ti].copy(); q[:,0]*=.9; q[:,2]=-.03+(q[:,2]+.03)*.9+.0022
    return np.vstack([neck(G)[used],np.array(cs)[EI]+LK.get(n,S0),q,lash(G,cs)])
P=susun(B); geo={n:susun(B,n) for n in [*RAUT,*LK]}; print(PART,'muka',len(FC),round(time.time()-t0,1),'s')
# ---------- kumis ---------- helai pita di atas bibir; tiap akar mengikuti empat titik kulit terdekat
KS_=np.arange(len(used)); near=lambda p:(lambda d:(lambda i,w:(i,w/w.sum()))(np.argpartition(d,4)[:4],1/(np.sort(np.partition(d,4)[:4])+1e-7)))(((P[KS_]-p)**2).sum(1))
hq=np.random.default_rng(11); kp=[];kf=[];ku=[];kb=[]; kulitdepan=[(P[f].mean(0),f) for f in FC[:len(fs)]]
def depan(x,y): # permukaan kulit terdepan di (x, y)
    best=None
    for c,f in kulitdepan:
        if abs(c[0]-x)>.008 or abs(c[1]-y)>.008 or c[2]>-.05: continue
        for t in ((0,1,2),(0,2,3))[:len(f)-2]:
            a,b_,c_=P[[f[i] for i in t]]; de=(b_[0]-a[0])*(c_[1]-a[1])-(c_[0]-a[0])*(b_[1]-a[1])
            if abs(de)<1e-12: continue
            u=((x-a[0])*(c_[1]-a[1])-(c_[0]-a[0])*(y-a[1]))/de; w=((b_[0]-a[0])*(y-a[1])-(x-a[0])*(b_[1]-a[1]))/de
            if u<-.01 or w<-.01 or u+w>1.01: continue
            z=a[2]+u*(b_[2]-a[2])+w*(c_[2]-a[2]); nn=np.cross(b_-a,c_-a); nn/=np.linalg.norm(nn)+1e-12; nn*=-np.sign(nn[2])
            if best is None or z<best[0]: best=(z,nn)
    return best
KM=(X0+.004,.468,.2,.008); b=nv
for sg in (-1,1):
    for _ in range(250):
        t=hq.random()**.85; top=1.6118-.0070*t*t; bot=1.5998-.0036*t*t; x=sg*(.0012+.0262*t); y=bot+(top-bot)*hq.random()**.8; o=depan(x,y)
        if o is None: continue
        z,nn=o; r0=np.array([x,y,z]); an=math.radians(-84+58*t+hq.normal(0,7)); ln=(.0078-.0034*t*t)*hq.uniform(.75,1.12)*(1 if y>bot+.003 else .72); dr=np.array([sg*math.cos(an),math.sin(an),0]); dr-=nn*(dr@nn); dr/=np.linalg.norm(dr); sd=np.cross(dr,nn); w=.00034*hq.uniform(.7,1.2); up=hq.uniform(.0010,.0024); i0=len(kp); tone=hq.random()
        for q,h,ww in ((0,-.0004,1),(.5,1.,.9)):
            for e in (-1,1): kp.append(r0+dr*ln*q+nn*(h*up if h>0 else h)+sd*w*ww*e); ku.append((KM[0]+KM[2]*tone,KM[1]+KM[3]*(.1+.8*q)))
        kp.append(r0+dr*ln+nn*up*.55); ku.append((KM[0]+KM[2]*tone,KM[1]+KM[3]*.9)); kf+=[[i0,i0+1,i0+3],[i0,i0+3,i0+2],[i0+2,i0+3,i0+4]]; kb+=[near(r0)]*5
kp=np.array(kp); KI=np.array([i for i,w in kb]); KW=np.array([w for i,w in kb]); FC+=[[i+b for i in f] for f in kf]; UV+=[[ku[i] for i in f] for f in kf]; nv+=len(kp); PART['kumis']=(b,nv); print('kumis',len(kp),'titik',len(kf),'muka',round(time.time()-t0,1),'s')
ikut=lambda q:np.vstack([q,kp+((q[KI]-P0_[KI])*KW[...,None]).sum(1)]); P0_=P.copy()
WJ={n:ikut(susun(b_)) for n,b_ in WATAK.items() if n!='balaklava'}; geo={n:ikut(q) for n,q in geo.items()}; P=ikut(P)
mg=ss(.031,.022,np.abs(P0_[:len(used),0]))*ss(1.6155,1.611,P0_[:len(used),1])*ss(1.5965,1.6005,P0_[:len(used),1])*(P0_[:len(used),2]<-.06); WJ['kumis'][:len(used),2]-=.0011*mg # sedikit tebal di bawah kumis
# ---------- objek ----------
bpy.ops.wm.read_factory_settings(use_empty=True)
B3=lambda p:np.stack([p[:,0],-p[:,2],p[:,1]],1) # game -> Blender
me=bpy.data.meshes.new('kepala'); me.from_pydata(B3(P-[0,1.55,.01]).tolist(),[],FC); me.shade_smooth(); ul=me.uv_layers.new(name='UVMap'); ul.data.foreach_set('uv',np.array([c for f in UV for c in f],'f').ravel()); ob=bpy.data.objects.new('kepala',me); bpy.context.collection.objects.link(ob)
ob.shape_key_add(name='diam')
for n,g in {**geo,**WJ}.items():
    kb=ob.shape_key_add(name=n,from_mix=False); kb.data.foreach_set('co',B3(g-[0,1.55,.01]).astype('f').ravel()); kb.value=0
me.update(); NRM=np.empty(len(me.vertices)*3,'f'); me.vertices.foreach_get('normal',NRM); NRM=NRM.reshape(-1,3); NG=np.stack([NRM[:,0],NRM[:,2],-NRM[:,1]],1); print('normal hidung',NG[P[:,2].argmin()])
# ---------- raster ke ruang UV ----------
pos=np.zeros((N,N,3),'f'); nr=np.zeros((N,N,3),'f'); src=np.zeros((N,N,2),'f'); cov=np.zeros((N,N),bool)
def ras(tri,uvp,at,bufs,n,cv):
    x=uvp[:,0]; y=uvp[:,1]; x0,x1=max(0,int(x.min()-1)),min(n-1,int(x.max()+2)); y0,y1=max(0,int(y.min()-1)),min(n-1,int(y.max()+2)); d=(y[1]-y[2])*(x[0]-x[2])+(x[2]-x[1])*(y[0]-y[2])
    if abs(d)<1e-9: return
    gx,gy=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5); a=((y[1]-y[2])*(gx-x[2])+(x[2]-x[1])*(gy-y[2]))/d; b=((y[2]-y[0])*(gx-x[2])+(x[0]-x[2])*(gy-y[2]))/d; c=1-a-b; e=-.6/max(1,math.sqrt(abs(d))); m=(a>=e)&(b>=e)&(c>=e)
    for bf,v in zip(bufs,at): bf[y0:y1+1,x0:x1+1][m]=(a[m][:,None]*v[0]+b[m][:,None]*v[1]+c[m][:,None]*v[2])
    cv[y0:y1+1,x0:x1+1]|=m
for i in range(len(fs)):
    f=FC[i]; u=np.array(UV[i])*N; s=np.array(SRC[i])
    for t in ((0,1,2),(0,2,3))[:len(f)-2]: t=list(t); ff=[f[j] for j in t]; ras(t,u[t],(P[ff],NG[ff],s[t]),(pos,nr,src),N,cov)
print('raster',cov.mean().round(3),round(time.time()-t0,1),'s')
# kedalaman dari depan, 0.25 mm per piksel, untuk rongga mulut
DN=640; dep=np.full((DN,DN),9.,'f'); FX=lambda x:((x+.08)/.16*DN).astype(int).clip(0,DN-1); FY=lambda y:((y-1.55)/.16*DN).astype(int).clip(0,DN-1)
m=cov&(nr[...,2]<-.15); np.minimum.at(dep,(FY(pos[...,1][m]),FX(pos[...,0][m])),pos[...,2][m]); 
for _ in range(3): q=np.pad(dep,1,mode='edge'); dep=np.minimum.reduce([dep,q[:-2,1:-1],q[2:,1:-1],q[1:-1,:-2],q[1:-1,2:]])
# ---------- warna ----------
def blur(a,s):
    r=int(s*3)+1; k=np.exp(-.5*(np.arange(-r,r+1)/s)**2); k/=k.sum()
    n=len(a); fk=np.fft.rfft(np.roll(np.pad(k,(0,n-len(k))),-r)); a=np.fft.irfft(np.fft.rfft(a,axis=0)*(fk[:,None] if a.ndim==2 else fk[:,None,None]),n,axis=0); return np.fft.irfft(np.fft.rfft(a,axis=1)*(fk[None,:] if a.ndim==2 else fk[None,:,None]),n,axis=1)
lin=lambda c:np.where(c<=.04045,c/12.92,((np.maximum(c,0)+.055)/1.055)**2.4); srg=lambda c:np.where(c<=.0031308,c*12.92,1.055*np.maximum(c,1e-9)**(1/2.4)-.055)
ph=img(AS+'skins/young_asian_male/young_lightskinned_male_diffuse3.png')[...,:3]; ph2=img(AS+'skins/middleage_asian_male/middleage_lightskinned_male_diffuse2.png')[...,:3]
c1=samp(ph,src[...,0],src[...,1]); c2=samp(ph2,src[...,0],src[...,1])
x,y,z=pos[...,0],pos[...,1],pos[...,2]; ax=np.abs(x); front=nr[...,2]<-.1
face=cov&(y>1.56)&(y<1.7)&(z<-.03)
wn=lambda s:(lambda b:b/b.std())(blur(rng.standard_normal((N,N)),s)); n1,n3,n40=wn(.8),wn(2.6),wn(38)
g2=lambda cx,cy,sx,sy:np.exp(-((ax-cx)/sx)**2-((y-cy)/sy)**2)
# lukisan depan 0.05 mm per piksel: alis dan bekas cukur per helai
PX=5e-5; fw,fh=2440,900; X1,Y1=-.061,1.66
def strokes(L):
    a=np.zeros((fh,fw),'f')
    for (px,py,an,ln,wd,cv,op) in L:
        n=int(ln/PX/1.2)+2; t=np.linspace(0,1,n); aa=an+cv*t; xs=px+np.cumsum(np.cos(aa))*ln/n; ys=py+np.cumsum(np.sin(aa))*ln/n
        for q in range(n):
            w=max(.55,wd/PX*(1-t[q]**2)); i,j=(xs[q]-X1)/PX,(ys[q]-Y1)/PX; r=int(w+1.5); i0,j0=int(i),int(j)
            if i0-r<0 or j0-r<0 or i0+r+1>=fw or j0+r+1>=fh: continue
            gx,gy=np.meshgrid(np.arange(i0-r,i0+r+1),np.arange(j0-r,j0+r+1)); d=np.hypot(gx-i,gy-j); s=a[j0-r:j0+r+1,i0-r:i0+r+1]; np.maximum(s,op*np.clip(w+.5-d,0,1)*(1-.35*t[q]),out=s)
    return a
MY=1.5915 # garis bibir
def kulit(TONE,tua=.38,tebal=1,cukur=1,kumis=False,benih=7): # tua: porsi foto kulit yang lebih tua; tebal: alis; cukur: bekas cukur
    TONE=np.array(TONE)
    rng=np.random.default_rng(benih); col=lin(c1*(1-tua)+c2*tua)
    mean=col[face].mean(0); col=col*(TONE*.97/mean); lum=col.mean(-1,keepdims=True); col=lum+(col-lum)*1.06
    col*=(1+.022*n1+.02*n3+.025*n40)[...,None]
    rd=np.clip(.5*g2(.047,1.632,.02,.016)+.75*g2(0,1.627,.016,.012)*front,0,1); col*=1+rd[...,None]*np.array([.05,-.09,-.1])
    rk=ss(-.03,.005,z)*.6; lum=col.mean(-1,keepdims=True); col=col*(1-rk[...,None])+lum*(TONE/TONE.mean())*rk[...,None] # kemerahan di sekitar telinga diredam
    # rambut cepak di pelipis dan tengkuk
    hs=ss(1.655,1.69,y+.25*np.minimum(0,z+.02))*ss(-.035,-.012,z)+ss(.03,.055,z)*ss(1.555,1.59,y); hs=np.clip(hs,0,1)*(.75+.25*np.clip(n1,-1,1)); col=col*(1-hs[...,None])+np.array([.03,.024,.021])*(1+.35*n1[...,None])*hs[...,None]
    L=[]
    for sg in (-1,1):
        for _ in range(int(620*tebal**.5)):
            t=rng.random()**.92; c=1.6795+.0052*np.sin(min(t*1.95,2.5))-.0036*t; w=(.0037*(1-t)**.55+.0009)*tebal*(.55+.45*min(1,t*7)); d=rng.uniform(-1,1); bx=.0115+.0405*t+rng.normal(0,.0004); an=math.radians(np.interp(t,[0,.12,.35,.7,1],[82,58,30,8,-14])-d*np.interp(t,[0,.3,1],[8,22,16]))+rng.normal(0,.09); ln=np.interp(t,[0,.15,.6,1],[.0042,.0062,.0066,.0045])*rng.uniform(.7,1.1)
            if sg<0: an=math.pi-an
            L.append((sg*bx,c+d*w-.0012*np.sin(max(0,an if sg>0 else math.pi-an)),an,ln,8.5e-5*rng.uniform(.7,1.2),sg*rng.uniform(-.35,-.05),rng.uniform(.55,.95)))
    br=strokes(L); bw=np.zeros_like(br)
    fm=cov&(nr[...,2]<-.2)&(y>1.662)&(y<1.703)&(ax<.0585); u=(x[fm]-X1)/(PX*fw); v=(y[fm]-Y1)/(PX*fh); bm=np.zeros((N,N),'f'); br3=blur(np.pad(br,((0,fw-fh),(0,0))),14)[:fh]; bm[fm]=np.clip(samp(br[...,None],u,v)[...,0]*.93+.3*np.clip(samp(br3[...,None].astype('f'),u,v)[...,0]*1.0,0,.6),0,.96)
    col=col*(1-bm[...,None])+np.array([.016,.0125,.011])*bm[...,None]
    # bekas cukur: bintik halus di dagu, rahang, dan atas bibir
    bd=ss(1.622,1.603,y+.10*np.maximum(0,.042-ax)*ss(1.6,1.62,y))*ss(1.545,1.56,y)*ss(.0,-.03,z); bd=np.maximum(bd*ss(.03,.05,ax),bd*ss(1.602,1.59,y+.0*ax))+ss(.028,.02,ax)*ss(1.6165,1.611,y)*ss(MY+.004,MY+.009,y)*.8*front; bd=np.clip(bd,0,1)*(1-ss(.012,.0,np.abs(y-MY))*ss(.03,.02,ax)*(np.abs(y-MY)<.0095))
    dots=(blur((rng.random((N,N))<.045).astype('f'),.75)*4.2).clip(0,1); st=np.clip(bd*(.12+.30*dots)*cukur,0,.8); col=col*(1-st[...,None])+np.array([.05,.045,.045])*st[...,None]
    km=(ss(.031,.024,ax)*ss(1.6155,1.6115,y+.0068*(ax/.026)**2)*ss(1.5955,1.599,y)*front*(z<-.06) if kumis else 0*x)*(.62+.25*np.clip(n1,-1,1)); col=col*(1-km[...,None])+np.array([.02,.016,.014])*km[...,None]
    lp=np.clip((col[...,0]/np.maximum(col[...,1],1e-4)-1.85)/.6,0,1)*(ax<.03)*(np.abs(y-MY)<.014)*front; col=col*(1-lp[...,None])+(col.mean(-1,keepdims=True)*np.array([1.36,.86,.77])*.98)*lp[...,None]
    # rongga mulut dan lubang hidung gelap
    fd=dep[FY(y),FX(x)]; beh=ss(.0025,.007,z-fd)*(z<-.03)*(ax<.034)*(y>1.565)*(y<1.612); col=col*(1-beh[...,None])+np.array([.085,.018,.015])*beh[...,None]*np.exp(-np.clip(z-fd,0,.05)*45)[...,None]
    nos=ss(.002,.006,z-fd)*(z<-.03)*(ax<.018)*(y>1.612)*(y<1.632); col*=1-.62*nos[...,None]
    cav=np.zeros((N,N),bool); cx0,cx1,cy0,cy1=[int(q*N) for q in (X0,X0+.076,.603,.657)]; cav[cy0:cy1,cx0:cx1]=True; cav&=cov; col[cav]=np.array([.075,.017,.015])*(.55+.45*ss(.02,.0,z[cav]-fd[cav]))[...,None]
    lipR=np.clip((col[...,0]/np.maximum(col[...,1],1e-4)-2.05)/.5,0,1)*(ax<.03)*(np.abs(y-MY)<.013)*front
    return TONE,col,bm,hs,beh,lipR
from concurrent.futures import ThreadPoolExecutor
kerja=ThreadPoolExecutor(3); WARNA={'kacamata':(1024,dict(TONE=[.37,.222,.146],tua=.55,tebal=1.2,cukur=1,benih=21)),'kumis':(N,dict(TONE=[.42,.258,.172],tua=.85,tebal=1.3,cukur=1.7,kumis=True,benih=33))}
JOB={n:kerja.submit(kulit,**o) for n,(_,o) in WARNA.items()}; TONE,col,bm,hs,beh,lipR=kulit([.46,.295,.205]); print('kulit',round(time.time()-t0,1),'s')
# ---------- tekstur atlas ----------
atl=np.zeros((N,N,4),'f'); atl[...,:3]=np.array([.4,.25,.18]); atl[...,3]=1
def dil(a,c,n):
    a=a.copy(); c=c.copy()
    for _ in range(n):
        for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)): r=np.roll(a,(dy,dx),(0,1)); q=np.roll(c,(dy,dx),(0,1))&~c; a[q]=r[q]; c|=q
    return a
atl[...,:3]=dil(col.astype('f'),cov,10); outside=~dil(cov.astype('f')[...,None],cov,10)[...,0].astype(bool); atl[outside,:3]=TONE
orm=np.zeros((N,N,3),'f'); orm[...,0]=1; oil=np.clip(g2(0,1.63,.012,.03)+.6*g2(0,1.70,.035,.014)+.4*g2(.045,1.642,.014,.01),0,1)
orm[...,1]=np.clip(.55-.13*oil+.025*n3+.012*n1-.17*lipR+.2*bm+.25*hs-.1*beh,.2,.95)
uu,vv=np.meshgrid((np.arange(N)+.5)/N,(np.arange(N)+.5)/N)
# mata
E=img(AS+'eyes/materials/brown_eye.png')[...,:3]; ex_,ey_=(uu-EB[0])/EB[2]-.5,(vv-EB[1])/EB[2]-.5; em=(np.abs(ex_)<=.5)&(np.abs(ey_)<=.5); e=lin(samp(E,(725+ex_*2*296)/1024,1-(305-ey_*2*296)/1024)); d=np.hypot(ex_,ey_)*2*296; L_=e.mean(-1,keepdims=True)
ir=ss(121,113,d)[...,None]; iris=np.clip(L_*2.6,0,1)*np.array([.62,.36,.2])+np.array([.006,.0035,.002]); iris*=(1-.55*ss(92,116,d)+0)[...,None]; pup=ss(47,42,d)[...,None]; iris=iris*(1-pup)+.0015*pup; scl=e*np.array([1.34,1.26,1.2])*(1-.38*ss(150,285,d))[...,None]*np.array([1,.985,.965]); atl[em,:3]=(scl*(1-ir)+iris*ir)[em]; orm[em,1]=.09; 
# gigi
tm=(uu>=TB[0])&(uu<=TB[0]+TB[2])&(vv>=TB[1])&(vv<=TB[1]+TB[3]); tx=((uu-TB[0])/TB[2]-.5)*3.4; ty=((vv-TB[1])/TB[3])%.5*2; up=vv>TB[1]+TB[3]*.5; wdt=np.where(up,.27,.2); fr=np.abs((tx/wdt)%1-.5)*2; ro=ss(.98,.8,fr); edge=np.where(up,ss(.03,.12+.1*fr**3,ty),ss(.97,.88-.1*fr**3,ty)); gum=np.where(up,ss(.78,.9,ty+.12*fr**2),ss(.22,.1,ty-.12*fr**2)); tc=np.array([.60,.52,.41])*(.55+.45*ro)[...,None]*(.35+.65*edge)[...,None]*(1-.9*ss(.3,.95,np.abs(tx)))[...,None]; tc=tc*(1-gum[...,None])+np.array([.30,.10,.09])*gum[...,None]; atl[tm,:3]=tc[tm]; orm[tm,1]=.28
# bulu mata
Lh=img(AS+'eyelashes/eyelashes01/eyelashes01.png'); lm=(uu>=LB[0])&(uu<=LB[0]+LB[2])&(vv>=LB[1])&(vv<=LB[1]+.28); q=samp(Lh,((uu-LB[0])/LB[2]),((vv-LB[1])/.28)); atl[lm,:3]=[.012,.01,.009]; atl[lm,3]=np.clip(q[lm][:,3]*1.25,0,1); orm[lm,1]=.6
# helai kumis: gelap dengan sedikit beda warna per helai
km_=(uu>=KM[0]-.002)&(uu<=KM[0]+KM[2]+.002)&(vv>=KM[1]-.002)&(vv<=KM[1]+KM[3]+.002); wk=np.interp(uu,np.linspace(KM[0],KM[0]+KM[2],24),np.random.default_rng(3).uniform(.45,1.3,24)); atl[km_,:3]=(np.array([.0125,.0095,.008])*wk[...,None])[km_]; orm[km_,1]=.8
# wajah lain: hanya kulitnya yang berbeda
def atlas(T_,c,*_):
    a=atl.copy(); a[...,:3]=dil(c.astype('f'),cov,10); a[outside,:3]=T_
    for m_ in (em,tm,lm,km_): a[m_]=atl[m_]
    a[...,:3]=np.clip(srg(a[...,:3]),0,1); return a
LAIN={n:(WARNA[n][0],atlas(*j.result())) for n,j in JOB.items()}
# ---------- normal: pori, garis bibir, lipatan ----------
lumi=c1.mean(-1)*.6+c2.mean(-1)*.4; mk=cov.astype('f'); lo3=blur(lumi*mk,7)/np.maximum(blur(mk,7),.02); hp=(lumi-lo3)*mk; hh=hp*1.0+.010*np.minimum(0,wn(1.3)+.5)*(1-lipR)+.006*wn(4)+lipR*.012*np.sin(x*4200+n3*1.2)+bm*.05+.0*hs; hh=blur(hh,.8)*(1-beh); gx=(np.roll(hh,-1,1)-np.roll(hh,1,1))/2; gy=(np.roll(hh,-1,0)-np.roll(hh,1,0))/2; gx=np.where(cov,gx,0); gy=np.where(cov,gy,0); K=9.; nn=np.stack([-gx*K,-gy*K,np.ones_like(gx)],-1); nn[~cov]=[0,0,1]; nn/=np.linalg.norm(nn,axis=-1,keepdims=True); nm=nn*.5+.5
print('lukis',round(time.time()-t0,1),'s')
def mkimg(n,a,srgb,size=N):
    i=bpy.data.images.new(n,N,N,alpha=True); i.colorspace_settings.name='sRGB' if srgb else 'Non-Color'; q=np.ones((N,N,4),'f'); q[...,:a.shape[-1]]=a; i.pixels.foreach_set(q.ravel()); 
    if size!=N: i.scale(size,size)
    i.file_format='PNG'; i.pack(); i.filepath_raw='//'+n+'.png'; [setattr(p,'filepath','//'+n+'.png') for p in i.packed_files]; return i
atl[...,:3]=np.clip(srg(atl[...,:3]),0,1); IC=mkimg('kulit_warna',atl,True); IN=mkimg('kulit_normal',nm,False,1024)
ILAIN={n:mkimg('kulit_'+n,a,True,z_) for n,(z_,a) in LAIN.items()}
# ---------- keteduhan (Cycles), dengan helm tiruan ----------
sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=40; sc.world=bpy.data.worlds.new('w'); sc.world.light_settings.distance=.08
def hel():
    vs=[];ff=[];n,mm=48,20
    for i in range(mm+1):
        a=i/mm*math.pi*.62
        for j in range(n):
            th=j/n*2*math.pi; p=np.array([.109*math.sin(a)*math.cos(th),.104*math.cos(a),.128*math.sin(a)*math.sin(th)])+[0,1.708,.014]
            low=1.712 if p[2]<-.045 else (1.69 if p[2]<.06 else 1.645); p[1]=max(p[1],low); vs.append(p-[0,1.55,.01])
    for i in range(mm):
        for j in range(n): ff.append([i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j])
    m=bpy.data.meshes.new('helm'); m.from_pydata(B3(np.array(vs)).tolist(),[],ff); o=bpy.data.objects.new('helm',m); sc.collection.objects.link(o); return o
h=hel(); IA=bpy.data.images.new('ao',1024,1024); IA.colorspace_settings.name='Non-Color'
mt=bpy.data.materials.new('kepala'); mt.use_nodes=True; nt=mt.node_tree; bs=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED'); ta=nt.nodes.new('ShaderNodeTexImage'); ta.image=IA; nt.nodes.active=ta; me.materials.append(mt)
# bulu mata tidak ikut meneduhi
lm_=bpy.data.materials.new('sementara'); lm_.use_nodes=True; me.materials.append(lm_)
bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active=ob
bpy.ops.object.duplicate(); dp=bpy.context.object; dp.shape_key_clear(); import bmesh
bm_=bmesh.new(); bm_.from_mesh(dp.data); bm_.verts.ensure_lookup_table(); bmesh.ops.delete(bm_,geom=[v for v in bm_.verts if v.index>=PART['bulu'][0]],context='VERTS'); bm_.to_mesh(dp.data); bm_.free(); ob.hide_render=True; sc.render.bake.margin=8
bpy.ops.object.select_all(action='DESELECT'); dp.select_set(True); bpy.context.view_layer.objects.active=dp; bpy.ops.object.bake(type='AO'); ao=np.empty(1024*1024*4,'f'); IA.pixels.foreach_get(ao); ao=ao.reshape(1024,1024,4)[...,0]; ao=np.repeat(np.repeat(ao,2,0),2,1); ao=blur(ao,1.6)
bpy.data.objects.remove(dp); ob.hide_render=False
orm[...,0]=np.clip(ao,0,1); orm[outside,0]=1; orm[lm,0]=.8; orm[km_,0]=.6; orm[tm,0]=np.clip(ao[tm]*1.6+.12,0,1); orm[...,2]=0; IO=mkimg('kulit_orm',orm,False,1024); bpy.data.images.remove(IA); print('ao',round(time.time()-t0,1),'s',ao[cov].mean())
# ---------- bahan dan ekspor ----------
nt.nodes.remove(ta); me.materials.pop(index=1); bpy.data.materials.remove(lm_)
tx=nt.nodes.new('ShaderNodeTexImage'); tx.image=IC; nt.links.new(tx.outputs['Color'],bs.inputs['Base Color']); nt.links.new(tx.outputs['Alpha'],bs.inputs['Alpha']); bs.inputs['Metallic'].default_value=0
tn=nt.nodes.new('ShaderNodeTexImage'); tn.image=IN; nmn=nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(tn.outputs['Color'],nmn.inputs['Color']); nt.links.new(nmn.outputs['Normal'],bs.inputs['Normal'])
to=nt.nodes.new('ShaderNodeTexImage'); to.image=IO; sp=nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(to.outputs['Color'],sp.inputs['Color']); nt.links.new(sp.outputs['Green'],bs.inputs['Roughness']); nt.links.new(sp.outputs['Blue'],bs.inputs['Metallic'])
gg=bpy.data.node_groups.new('glTF Material Output','ShaderNodeTree'); gg.interface.new_socket('Occlusion',in_out='INPUT',socket_type='NodeSocketFloat'); gn=nt.nodes.new('ShaderNodeGroup'); gn.node_tree=gg; nt.links.new(sp.outputs['Red'],gn.inputs['Occlusion'])
for n,(a,b) in PART.items(): vg=ob.vertex_groups.new(name=n); vg.add(list(range(a,b)),1,'REPLACE')
# contoh kulit wajah lain: lempeng di samping kepala, dipakai game sebagai pembawa tekstur
for k,(n,i) in enumerate(ILAIN.items()):
    m=bpy.data.meshes.new('warna_'+n); m.from_pydata([(.2+.22*k,0,0),(.4+.22*k,0,0),(.4+.22*k,0,.2),(.2+.22*k,0,.2)],[],[(0,1,2,3)]); m.uv_layers.new(name='UVMap').data.foreach_set('uv',[0,0,1,0,1,1,0,1]); q=bpy.data.materials.new('kulit_'+n); q.use_nodes=True; t_=q.node_tree; b_=next(a for a in t_.nodes if a.type=='BSDF_PRINCIPLED'); e=t_.nodes.new('ShaderNodeTexImage'); e.image=i; t_.links.new(e.outputs['Color'],b_.inputs['Base Color']); m.materials.append(q); sc.collection.objects.link(bpy.data.objects.new('warna_'+n,m))
# ---------- kain rajut ---------- membungkus kepala: digembungkan, dirapatkan lagi, lalu diberi lipatan
def belah(V,F,s,buang=True): # potong segitiga di garis s=0; sisi s<0 dibuang
    V=[*V]; s=[*s]; E={}; o=[]
    def mid(a,b):
        k=(min(a,b),max(a,b))
        if k not in E: t=s[a]/(s[a]-s[b]); V.append(V[a]+(V[b]-V[a])*t); s.append(0.); E[k]=len(V)-1
        return E[k]
    for f in F:
        f=[int(i) for i in f]; n=sum(s[i]>=0 for i in f)
        if n==3: o.append(f); continue
        if n==0:
            if not buang: o.append(f)
            continue
        while not((s[f[0]]>=0)==(n==1) and (s[f[1]]>=0)==(n!=1)): f=f[1:]+f[:1]
        a,b,c=f; p,q=mid(a,b),mid(a,c); A,B_=[[a,p,q]],[[p,b,c],[p,c,q]]; o+=(A if n==1 else B_)+([] if buang else (B_ if n==1 else A))
    V=np.array(V); o=np.array(o); u,iv=np.unique(o,return_inverse=True); return V[u],iv.reshape(-1,3)
TEPI=lambda z:1.6+.046*ss(.06,-.105,z) # tepi atas penutup leher; rumus yang sama ada di wajah.js
OFF=np.array([0,1.55,.01]); G3=lambda p:np.stack([p[:,0],p[:,2],-p[:,1]],1)+OFF
def norm(V,F): n=np.zeros_like(V); c=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); [np.add.at(n,F[:,k],c) for k in range(3)]; return n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-12)
mk_=bpy.data.materials.new('kain'); mk_.use_nodes=True
def kain(nm,b_,leher,segi):
    Q=susun(b_)[:len(used)]
    if leher: q=Q-[0,0,.018]; k=np.minimum(1,.062/(np.hypot(q[:,0],q[:,2])+1e-9))**(ss(1.645,1.63,Q[:,1])*ss(-.012,.004,Q[:,2])); Q[:,0]*=k; Q[:,2]=.018+q[:,2]*k # daun telinga tidak ikut dibungkus
    bm=bmesh.new(); vs=[bm.verts.new(p) for p in B3(Q-OFF)]
    for f in FC[:len(fs)]: bm.faces.new([vs[i] for i in f])
    bmesh.ops.holes_fill(bm,edges=[e for e in bm.edges if e.is_boundary],sides=0); bmesh.ops.triangulate(bm,faces=bm.faces); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); m=bpy.data.meshes.new(nm); bm.to_mesh(m); bm.free(); o=bpy.data.objects.new(nm,m); sc.collection.objects.link(o)
    def md(t,**k):
        a=o.modifiers.new(t,t)
        for x_,v in k.items(): setattr(a,x_,v)
    md('REMESH',mode='VOXEL',voxel_size=.003); md('DISPLACE',strength=.009,mid_level=0); md('REMESH',mode='VOXEL',voxel_size=.003); md('DISPLACE',strength=-.0058,mid_level=0); md('SMOOTH',factor=.5,iterations=9); md('TRIANGULATE')
    ev=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); nF=len(ev.polygons); print(nm,'rapat',nF); md('DECIMATE',ratio=min(1,segi/nF)); ev=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    V_=np.empty(len(ev.vertices)*3); ev.vertices.foreach_get('co',V_); V_=G3(V_.reshape(-1,3)); F_=np.array([p.vertices[:] for p in ev.polygons]); 
    lab=np.arange(len(V_)) # buang rongga di dalam: simpan bagian terbesar
    for _ in range(400):
        q=lab[F_].min(1); l2=lab.copy(); [np.minimum.at(l2,F_[:,k],q) for k in range(3)]
        if (l2==lab).all(): break
        lab=l2
    c=np.bincount(lab[F_[:,0]]).argmax(); F_=F_[lab[F_[:,0]]==c]; V_,F_=belah(V_,F_,np.ones(len(V_)))
    V_,F_=belah(V_,F_,V_[:,1]-(V_[:,1].min()+.007)); V_,F_=belah(V_,F_,1.727-V_[:,1])
    if leher:
        V_,F_=belah(V_,F_,TEPI(V_[:,2])-V_[:,1])
        for d in (.0055,.0068): V_,F_=belah(V_,F_,TEPI(V_[:,2])-V_[:,1]-d,False)
    X_,Y_,Z_=V_.T; th=np.arctan2(X_,-(Z_-.018)); nn=norm(V_,F_)
    d=.0015*np.sin(Y_*390+1.4*np.sin(th*2+1)+.9*np.sin(th*5+.4))*ss(1.57,1.545,Y_)*ss(1.485,1.5,Y_)*(.65+.35*np.sin(th*3+2)) # lipatan mendatar di leher
    d+=.0006*np.sin(Y_*520+np.abs(X_)*300+1.1*np.sin(th*4))*ss(.03,.05,np.abs(X_))*ss(1.63,1.6,Y_)*ss(1.555,1.575,Y_) # kerut tarikan di rahang
    if leher: f=TEPI(Z_)-Y_; d+=.0010*ss(.0066,.0056,f)
    V_=V_+nn*d[:,None]
    if leher: # tepi dilipat ke dalam
        e={}
        for f in F_:
            for a,b in ((f[0],f[1]),(f[1],f[2]),(f[2],f[0])): e[(a,b)]=1
        bd=[(a,b) for a,b in e if (b,a) not in e and V_[a,1]>1.585 and V_[b,1]>1.585]; nn=norm(V_,F_); iu={}; W=[*V_]; F2=[*F_.tolist()]
        for a,b in bd:
            for i in (a,b):
                if i not in iu: iu[i]=len(W); W.append(V_[i]-nn[i]*.0052-[0,.0012,0])
            F2+=[[b,a,iu[a]],[b,iu[a],iu[b]]]
        V_,F_=np.array(W),np.array(F2)
    m2=bpy.data.meshes.new(nm); m2.from_pydata(B3(V_-OFF).tolist(),[],F_.tolist()); m2.shade_smooth(); m2.materials.append(mk_); o.modifiers.clear(); o.data=m2; bpy.data.meshes.remove(m); ca=m2.color_attributes.new('teduh','FLOAT_COLOR','POINT'); m2.color_attributes.active_color=ca; m2.color_attributes.render_color_index=0
    ob.hide_render=True; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o; sc.render.bake.target='VERTEX_COLORS'; bpy.ops.object.bake(type='AO'); o.hide_render=True; o.location=(-.25 if leher else -.5,0,0); print(nm,len(V_),'titik',len(F_),'muka',round(time.time()-t0,1),'s')
for l_ in list(bpy.data.objects):
    if l_.name.startswith('warna_'): l_.hide_render=True
kain('kain_leher',WATAK['kacamata'],True,3600); kain('kain_balaklava',WATAK['balaklava'],False,5200)
bpy.data.objects.remove(h); ob.hide_render=False
for o in sc.objects: o.hide_render=False
# simpan isinya saja, supaya alamat folder pribadi tidak ikut
sc.render.filepath='//'; bpy.data.libraries.write(OUT+'/kepala.blend',{sc},compress=True); print('BLEND',os.path.getsize(OUT+'/kepala.blend')/1e6,round(time.time()-t0,1),'s')
