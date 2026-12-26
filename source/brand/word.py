# BLACK TIDE lettering: own letter shapes, chiselled by a distance field, gold over steel
import numpy as np,cv2,math
from scipy import ndimage as nd
S=5.0;H=100;pad=16
def curve(p0,p1,p2,n=14):return [((1-t)**2*p0[0]+2*t*(1-t)*p1[0]+t*t*p2[0],(1-t)**2*p0[1]+2*t*(1-t)*p1[1]+t*t*p2[1]) for t in np.linspace(0,1,n)]
def stem(x,w=17,y0=0,y1=100,s=8,top=1,bot=1):
    L,R_=x-w/2,x+w/2;p=[]
    if top:p+=[(L-s,y0),(x,y0+2.6),(R_+s,y0)]+curve((R_+s,y0+3),(R_,y0+4),(R_-1,y0+20))
    else:p+=[(L,y0),(R_,y0)]
    if bot:p+=curve((R_-1,y1-20),(R_,y1-4),(R_+s,y1-3))+[(R_+s,y1),(x,y1-2.6),(L-s,y1)]+curve((L-s,y1-3),(L,y1-4),(L+1,y1-20))
    else:p+=[(R_,y1),(L,y1)]
    if top:p+=curve((L+1,y0+20),(L,y0+4),(L-s,y0+3))
    return p
def ringD(x,y0,y1,w,t0,t1,sp=0):  # bowl to the right of x between y0,y1, angular shoulders like a cut
    h=y1-y0;out=[(x,y0),(x+w*.45,y0)]+curve((x+w*.45,y0),(x+w,y0+h*.02),(x+w,y0+h*.5-sp),16)+[(x+w+sp*.8,y0+h*.5)]+curve((x+w,y0+h*.5+sp),(x+w,y1-h*.02),(x+w*.45,y1),16)+[(x,y1)]
    a,b=y0+t0,y1-t0;H_=b-a;W=w-t1
    inn=[(x,a),(x+w*.38,a)]+curve((x+w*.38,a),(x+W,a+H_*.04),(x+W,a+H_*.5),16)+curve((x+W,a+H_*.5),(x+W,b-H_*.04),(x+w*.38,b),16)+[(x,b)]
    return out,inn
def B():
    o,i=ringD(12,0,49,42,8,17);o2,i2=ringD(12,44,100,50,8,18);return 74,[('+',o),('+',o2),('-',i),('-',i2),('+',stem(18))]
def L():return 64,[('+',stem(18)),('+',[(18,92)]+[(50,92)]+curve((50,92),(58,90),(61,76))+[(63,100),(18,100)])]
def A():return 88,[('+',[(44,-7),(48,0),(80,92),(88,97),(88,100),(57,100),(57,97),(62,94),(37,20),(34,22)]),('+',[(44,-7),(50,14),(20,93),(27,97),(27,100),(0,100),(0,97),(8,92),(38,8)]),('+',[(22,62),(64,62),(67,70),(19,70)]),('+',[(40,57),(44,52),(48,57),(48,75),(44,80),(40,75)])]
def C():
    o=curve((74,6),(40,-9),(18,18),20)+curve((18,18),(-6,50),(18,82),22)+curve((18,82),(40,109),(76,92),20)+[(80,74),(76,74)]+curve((76,74),(56,100),(34,80),18)+curve((34,80),(16,50),(34,20),20)+curve((34,20),(54,0),(74,27),18)+[(78,27)]
    return 84,[('+',o)]
def K():return 90,[('+',stem(18)),('+',[(24,52),(62,8),(54,3),(54,0),(84,0),(84,3),(76,6),(38,50)]),('+',[(32,48),(42,38),(78,88)]+curve((78,88),(86,100),(104,112))+curve((104,112),(80,112),(62,96)) )]
def T():return 86,[('+',[(2,0),(43,3),(84,0),(87,24),(83,24)]+curve((83,24),(78,9),(62,9))+[(24,9)]+curve((24,9),(8,9),(3,24))+[(-1,24)]),('+',stem(43,18,2,100,8,0,1))]
def I():return 38,[('+',stem(19)),('+',[(19-13,50),(19,43),(19+13,50),(19,57)])]
def D():
    o,i=ringD(12,0,100,70,8.5,19,0);return 92,[('+',o),('-',i),('+',stem(18))]
def E_():return 70,[('+',stem(18)),('+',[(18,0),(62,0),(64,22),(61,22)]+curve((61,22),(56,8.5),(44,8.5))+[(18,8.5)]),('+',[(18,45.5),(44,45.5),(50,36),(52,36),(52,64),(50,64),(44,54.5),(18,54.5)]),('+',[(18,91.5),(46,91.5)]+curve((46,91.5),(60,91),(65,74))+[(68,74),(66,100),(18,100)])]
def word(gl,gap=5):
    W=int((sum(g[0] for g in gl)+gap*(len(gl)-1)+2*pad+20)*S);h=int((H+2*pad+14)*S);M=np.zeros((h,W),np.uint8);x=pad
    for w,parts in gl:
        G=np.zeros_like(M)
        for sg,p in parts:
            q=(np.array([((a+x)*S,(b+pad+4)*S) for a,b in p])*16).astype(np.int32);cv2.fillPoly(G,[q],255 if sg=='+' else 0,cv2.LINE_AA,4)
        M=np.maximum(M,G);x+=w+gap
    return M
def metal(M,seed=3):
    rng=np.random.default_rng(seed);h,w=M.shape
    # battle notches: small chips out of the edges
    m=(M>127);edge=m&~nd.binary_erosion(m,iterations=2);ys,xs=np.nonzero(edge);N=M.copy()
    for k in rng.choice(len(ys),46,replace=False):
        a=rng.uniform(0,6.28);r=rng.uniform(3,8.5);q=np.array([[xs[k]+math.cos(a+t)*r*rng.uniform(.5,1.15),ys[k]+math.sin(a+t)*r*rng.uniform(.4,1.1)] for t in(0,1.6,3.1,4.6)]);cv2.fillPoly(N,[(q*16).astype(np.int32)],0,cv2.LINE_AA,4)
    A=cv2.GaussianBlur(N,(0,0),.8).astype(np.float32)/255
    d=nd.distance_transform_edt(N>127).astype(np.float32);cap=9.2*S;z=np.minimum(d,cap);z=cv2.GaussianBlur(z,(0,0),1.1)
    # hammered texture and scratches
    n=cv2.GaussianBlur(rng.normal(0,1,(h,w)).astype(np.float32),(0,0),5)*5;n+=cv2.GaussianBlur(rng.normal(0,1,(h,w)).astype(np.float32),(0,0),1.2)*.55
    zz=z+n*.55;gy,gx=np.gradient(zz);nz=1.0/np.sqrt(gx*gx+gy*gy+1);nx,ny=-gx*nz,-gy*nz
    lig=lambda L:np.clip(nx*L[0]+ny*L[1]+nz*L[2],0,1);nrm=lambda v:np.array(v)/np.linalg.norm(v)
    L1=lig(nrm((-.45,-.75,.5)));L2=lig(nrm((.6,.65,.35)));sp=lig(nrm((-.28,-.55,.9)))**26
    yy=np.linspace(0,1,h)[:,None]
    ramp=lambda t,c:np.stack([np.interp(t,[p for p,_ in c],[q[i] for _,q in c]) for i in range(3)],-1)
    v=np.clip(L1*1.0+.04,0,1);gold=ramp(v,[(0,(38,18,5)),(.25,(104,58,16)),(.5,(188,122,40)),(.72,(236,184,86)),(.9,(255,233,165)),(1,(255,250,226))])
    steel=ramp(v,[(0,(12,16,20)),(.25,(44,54,62)),(.5,(104,120,130)),(.72,(172,188,196)),(.9,(228,238,242)),(1,(255,255,255))])
    k=np.clip((yy-.60)/.22,0,1)[...,None]*np.ones((h,w,1));col=gold*(1-k)+steel*k
    col+=L2[...,None]*np.array([40,70,86])*.8;col+=sp[...,None]*np.array([255,240,205])*.85
    # dark groove along the outer rim, thin bright lip
    rim=np.clip(1-np.abs(d-2.2*S*.5)/(1.0*S*.5),0,1)[...,None];col=col*(1-.55*rim)
    return np.clip(col,0,255),A
def render(M,out):
    col,A=metal(M);h,w=A.shape;Z=np.zeros((h,w,4),np.float32)
    dark=cv2.dilate((A*255).astype(np.uint8),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(int(2.6*S)|1,)*2)).astype(np.float32)/255;dark=cv2.GaussianBlur(dark,(0,0),1.2)
    sh=np.roll(cv2.GaussianBlur(dark,(0,0),3.4*S),(int(3*S),int(1.2*S)),(0,1))*.85
    a=sh;rgb=np.zeros((h,w,3),np.float32)+np.array([4,6,8])
    rgb=rgb*(1-dark[...,None])+np.array([16,12,9])*dark[...,None];a=np.maximum(a,dark)
    rgb=rgb*(1-A[...,None])+col*A[...,None];a=np.maximum(a,A)
    o=np.dstack([rgb[...,::-1],a*255]).clip(0,255).astype(np.uint8);cv2.imwrite(out,o);print(out,o.shape)
W1=[B(),L(),A(),C(),K()];W2=[T(),I(),D(),E_()]
sp=[(26,[])]
render(word(W1+sp+W2),'word.png');render(word(W1),'w1.png');render(word(W2),'w2.png')
