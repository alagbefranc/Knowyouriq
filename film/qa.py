"""python3 qa.py <mp4> <frames dir>: measures size, length, stillness, loudness and hit sync against timing.json."""
import sys, json, subprocess, re, glob
import numpy as np
mp4 = sys.argv[1]; T = json.load(open('timing.json'))
sh = lambda c: subprocess.run(c, shell=True, capture_output=True, text=True)
i = json.loads(sh(f'ffprobe -v error -show_streams -show_format -count_packets -of json {mp4}').stdout); v = i['streams'][0]
print('size', v['width'], v['height'], 'fps', v['r_frame_rate'], 'frames', v['nb_read_packets'], 'expected', T['frames'], 'duration', i['format']['duration'], 'MB', round(int(i['format']['size']) / 1e6, 1))
w, h = (180, 320) if v['height'] > v['width'] else (320, 180)
raw = subprocess.run(f'ffmpeg -v error -i {mp4} -vf scale={w}:{h} -pix_fmt gray -f rawvideo -', shell=True, capture_output=True).stdout
a = np.frombuffer(raw, 'u1').reshape(-1, h, w).astype('f4'); d = np.abs(np.diff(a, axis=0)); moving = (d > 2).mean((1, 2)) > .0004
run = best = tot = at = 0
for k, m in enumerate(moving):
    run = 0 if m else run + 1; tot += not m
    if run > best: best, at = run, k
print(f'still frames total {tot/60:.2f}s, longest still stretch {best/60:.2f}s ending {at/60:.2f}s')
l = sh(f'ffmpeg -hide_banner -i {mp4} -af ebur128=peak=true -f null -').stderr; s = l[l.rindex('Summary'):]
print('loudness', re.search(r'I:\s+(\S+) LUFS', s)[1], 'LUFS, true peak', re.search(r'Peak:\s+(\S+) dBFS', s)[1], 'dBFS')
# sync: strongest audio onset near each heavy hit, in the finished file
x = np.frombuffer(subprocess.run(f'ffmpeg -v error -i {mp4} -ac 1 -ar 48000 -f s16le -', shell=True, capture_output=True).stdout, '<i2').astype('f4') / 32768
hop = 96; e = np.sqrt(np.convolve(x ** 2, np.ones(192) / 192, 'same'))[::hop]; on = np.maximum(0, np.diff(np.log(e + 1e-3)))
for n in ['ballLand', 'slam48', 'keyLand', 'gloveLand', 'sockLand', 'stomp', 'canIn', 'lock1', 'lock2', 'lock3', 'button', 'tap']:
    c = int(T['hits'][n] / 60 * 48000 / hop); win = on[c - 25:c + 26]; print(f'{n} {(int(win.argmax()) - 25) * hop / 48000 * 60:+.1f}f', end='  ')
print()
