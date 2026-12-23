"""python3 encode.py <frames dir> <wav> <gain dB> <out.mp4>: averages motion-blur sub-frames in linear light, encodes H.264 + AAC."""
import sys, glob, os, subprocess
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image
d, wav, gain, out = sys.argv[1:5]; g = defaultdict(list)
for f in sorted(glob.glob(d + '/*.jpg')): g[int(os.path.basename(f)[:5])].append(f)
W, H = Image.open(g[0][0]).size; lut = (np.arange(256) / 255.) ** 2.2
def frame(n):
    a = [np.asarray(Image.open(f).convert('RGB')) for f in g[n]]
    if len(a) == 1: return a[0].tobytes()
    return (np.mean([lut[x].astype('f4') for x in a], axis=0) ** (1 / 2.2) * 255 + .5).astype('u1').tobytes()
p = subprocess.Popen(f'ffmpeg -y -hide_banner -loglevel error -f rawvideo -pix_fmt rgb24 -s {W}x{H} -r 60 -i - -i {wav} -af volume={gain}dB,aresample=192000,alimiter=limit=0.78:level=0:attack=2:release=60,aresample=48000 -vf scale=out_color_matrix=bt709:out_range=tv,format=yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:v libx264 -preset medium -crf 16 -c:a aac -b:a 256k -ar 48000 -t {len(g)/60} -movflags +faststart {out}'.split(), stdin=subprocess.PIPE)
with ThreadPoolExecutor(3) as ex:
    ks = sorted(g)
    for i in range(0, len(ks), 24):
        for b in ex.map(frame, ks[i:i + 24]): p.stdin.write(b)
p.stdin.close(); sys.exit(p.wait())
