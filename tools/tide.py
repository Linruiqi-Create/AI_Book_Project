# An original pearlescent shell. Its growth follows a logarithmic spiral, with
# two scales of ribs, ambient occlusion at the seams and iridescent highlights.
import numpy as np
from PIL import Image
from pathlib import Path
N=1500
rng=np.random.default_rng(75)
y,x=np.mgrid[:N,:N].astype('f')*2/N-1
x=(x-.08)*1.01;y=(y+.096)*.99
r=np.hypot(x,y)+.0001;a=np.arctan2(-y,x);turn=2*np.pi
p0=-.57;b=.153
z=(np.log(r/.972)/b-a+p0)/turn
k=np.ceil(z);u=z-k+1
turnAngle=a-p0+k*turn
width=(np.exp(b*u*turn)-1)/(np.exp(b*turn)-1)
phase=turnAngle*43+.65*np.sin(4*turnAngle)+width*6.3+np.sin(width*3.14)*1.65
lim=p0+.88*np.sin(width*3.14)-width*.58
mask=(turnAngle<lim-p0)&(r<1.3)
width=np.clip(width,0,1)
arc=np.sin(np.pi*width)**.56
ridge=((1+np.cos(phase))*.5)**2
fine=np.sin(phase*7+width*7)*.14+np.sin(phase*11)*.1+np.sin(width*361)*.065
height=arc*(.73+.19*ridge+.04*fine)*r**.74+.21*(1-r)
ny,nx=np.gradient(height*N*.44);nz=np.ones_like(x);l=np.sqrt(1+nx*nx+ny*ny);ny/=l;nx/=l;nz/=l
lum=np.clip(.34*nx+.64*ny+.65*nz,0,1);spec=np.clip(.24*nx+.33*ny+.91*nz,0,1)**12
band=.5+.5*np.sin(width*7.6-a*1.93+np.sin(phase)*.19+1.1*nz)
base=np.stack([.29+.27*band,.265+.26*(1-band),.76+.11*np.sin(a+2*width)],-1)
col=base*(.23+.77*lum[:,:,None])*(.36+.64*arc[:,:,None])
col+=spec[:,:,None]*[.62,.52,.32]+(ridge**2*arc)[:,:,None]*[.18,.17,.19]+(.5+.5*np.sin(phase*3))[:,:,None]*[.016,.025,.035]
col+=np.clip((.71-width)*1.5,0,1)[:,:,None]*[.0,.06,.05]
col+=np.power(np.clip((1-nz)*.96,0,1),4)[:,:,None]*[.19,.12,.26]
col+=rng.normal(0,.018,(N,N,1));alpha=np.uint8(mask*255)
img=Image.fromarray(np.dstack([np.uint8(np.clip(col*255,0,255)),alpha]));img=img.crop(img.getbbox());img.save('assets/nautilus.webp',quality=94,method=5);print(img.size)
