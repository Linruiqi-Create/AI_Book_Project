# Original print textures: each petal is a warped polar field with ink striations.
import numpy as np, math, random
from PIL import Image,ImageDraw,ImageFilter
from pathlib import Path

def flower(size,seed,count,bg,light,shadow,shape,center=.17):
    rng=np.random.default_rng(seed);r=random.Random(seed)
    y,x=np.mgrid[0:size,0:size].astype('f');x=x*2/size-1;y=y*2/size-1
    out=np.zeros((size,size,3),np.float32)+np.array(bg,np.float32)
    theta=np.arctan2(y,x);rad=np.hypot(x,y);pi=np.pi
    for i in [*range(0,count,2),*range(1,count,2)]:
        a=i*2*pi/count+r.uniform(-.13,.13)+seed
        d=(theta-a+pi)%(2*pi)-pi
        m=(abs(d)<pi/count*2.55)&(rad<1.01)
        q=rad[m];d=d[m];t=q/r.uniform(.73,1.02);w=(d+(.06*np.sin(t*6+a)+.15*t*np.sin(2*a)))/(pi/count*shape)
        u=np.abs(w)
        rim=.94+.034*np.sin(w*9+a)+.018*np.cos(24*w-i)+.005*np.sin(w*74+2*a)+.004*np.cos(164*w+a)+.004*np.sin(399*w)+.03*np.sin(4*w)
        lim=np.clip(1-u**(2.7 if count<12 else 2.05),0,1)**.35*rim
        cover=np.clip((lim-t)*size*.32,0,1)*np.clip((1-u)*size*.1,0,1)
        v=w+.013*np.cos(10*w+a-5*t)+.026*t*np.sin(6*w-i)
        # ridged, translucent tissue
        fold=.12*np.sin(7*v+3*a)+.06*np.cos(v*19+1.7*t)+.044*np.sin(v*48-i)+.026*np.sin(105*v+a)
        fibres=(.05*np.cos(199*v+3*t+a)+.035*np.cos(457*v+t)+.03*np.sin(697*v-a))*(.3+t)
        for j in range(12):
            f=r.uniform(-.93,.93);line=f+.026*np.sin(t*3+j)+.01*np.sin(8*t+a)
            fibres+=.13*np.exp(-abs(v-line)*250)*np.clip(1.3-t,0,1)
        ink=np.clip(.13+.88*t**.69+.12*np.sin(3*a)+fold+fibres-.28*u**3+.09*np.sin(3*t+4*w)-.28*np.exp(-((q-.20)/.105)**2),.035,1.09)
        pix=np.array(shadow,np.float32)+ink[:,None]*(np.array(light,np.float32)-shadow)
        edge=np.exp(-np.abs(t-lim)*140)*.42
        pix=pix*(1-edge[:,None])+np.array(light)*edge[:,None]
        alpha=cover[:,None]*(.84+.15*t[:,None]);out[m]=out[m]*(1-alpha)+pix*alpha
    out+=rng.normal(0,3.2,(size,size,1)).astype('f');im=Image.fromarray(np.uint8(np.clip(out,0,255)))
    c=ImageDraw.Draw(im,'RGBA');o=size/2
    for j in range(900):
        a=r.random()*2*pi;q=center*o*r.uniform(.5,1.36)*(1+.11*math.sin(5*a));x=o+q*math.cos(a);y=o+q*math.sin(a);b=r.uniform(.6,3)*size/1050
        col=r.choice([(24,21,19,246),(43,30,20,234),(78,43,23,237),(24,21,17,215)])
        if j<540:c.line((o,o,x,y),fill=col,width=max(1,int(.00135*size)))
        c.ellipse((x-b,y-b,x+b,y+b),fill=col)
    for j in range(1950):
        a=j*2.39996;q=center*o*.68*(j/1950)**.54;x=o+q*math.cos(a);y=o+q*math.sin(a);b=r.uniform(.6,2.4)*size/1000
        c.ellipse((x-b,y-b,x+b,y+b),fill=r.choice(['#160f0e','#361b10','#67250f','#221c13','#241812','#da6f1e']))
    return im
if __name__=='__main__':
    palette=[(1450,7,9,[237,73,34],[255,254,225],[173,44,13],1.57,.152),(830,9,14,[235,229,206],[255,96,37],[120,14,9],1.29,.17),(830,13,6,[48,58,38],[246,252,207],[82,114,70],1.55,.15),(830,29,22,[251,188,48],[255,244,159],[197,49,6],1.27,.22),(830,34,8,[235,222,210],[202,71,118],[83,13,30],1.6,.12),(830,53,7,[64,75,131],[242,225,255],[41,35,121],1.56,.14)]
    for i,args in enumerate(palette):
        im=flower(*args);im.save(f'assets/flora{i}.webp',quality=92,method=5)
