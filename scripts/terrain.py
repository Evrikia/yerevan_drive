"""Resample Terrarium rasters. Run in project root with Python, numpy, scipy, Pillow."""
from concurrent.futures import ThreadPoolExecutor
from urllib.request import urlopen
from io import BytesIO
from pathlib import Path
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
import numpy as np
import math

def tile(key):
    z,x,y = key
    with urlopen(f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png",timeout=30) as req:
        rgb=np.asarray(Image.open(BytesIO(req.read()))).astype(float)
    return rgb[:,:,0]*256+rgb[:,:,1]+rgb[:,:,2]/256-32768

def dem(name,z,half,step,sigma):
    s=2**z*256
    x=(180+44.5126)*s/360
    y=(1-math.asinh(math.tan(math.radians(40.1776)))/math.pi)*s/2
    dx=2*math.pi*6378137*math.cos(math.radians(40.1776))/s
    r=half*step/dx
    xs=range(int((x-r-3*sigma)/256),int((x+r+3*sigma)/256)+1)
    ys=range(int((y-r-3*sigma)/256),int((y+r+3*sigma)/256)+1)
    with ThreadPoolExecutor(4) as pool:
        arrays=list(pool.map(tile,[(z,i,j) for j in ys for i in xs]))
    source=np.vstack([np.hstack(arrays[i:i+len(xs)]) for i in range(0,len(arrays),len(xs))])
    q=np.arange(-half,half+1)*step/dx
    gx,gy=np.meshgrid(x-xs.start*256+q-.5,y-ys.start*256-q-.5)
    out=map_coordinates(gaussian_filter(source,sigma),[gy,gx],order=3)
    print(name,dx,out.min(),out.max(),out[half,half])
    assert 850<out[half,half]<1100
    Path('public/data').mkdir(exist_ok=True)
    np.rint(out*10).astype('<u2').tofile('public/data/'+name+'.bin')
dem('terrain',11,256,64,1.7)
dem('horizon',9,256,320,.33)
