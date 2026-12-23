// KnowYourIQ film. Every value on screen is a function of the frame number; seek(f) draws frame f.
const T = await (await fetch('timing.json')).json();
const H = T.hits, S = T.scenes;
const params = new URLSearchParams(location.search);
const tall = params.get('format') !== '16x9';
const W = tall ? 1080 : 1920, HH = tall ? 1920 : 1080;
const stage = document.getElementById('stage');
stage.style.width = W + 'px'; stage.style.height = HH + 'px';
const L = (a, b) => (tall ? a : b); // one value per format: both are composed, neither is cropped

/* ---------- maths ---------- */
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const E = {
  out: (t) => 1 - (1 - t) ** 4, expo: (t) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t)), in: (t) => t ** 3, inX: (t) => (t <= 0 ? 0 : 2 ** (10 * t - 10)),
  io: (t) => (t < .5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2), back: (t) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2, inBack: (t) => 2.4 * t ** 3 - 1.4 * t ** 2,
};
const pr = (f, a, b, e = E.out) => e(clamp((f - a) / (b - a)));
/** Damped spring from 0 to 1, starting at frame a. */
const spring = (f, a, freq = 3.2, damp = 7) => { const t = (f - a) / 60; return t <= 0 ? 0 : 1 - Math.exp(-damp * t) * Math.cos(2 * Math.PI * freq * t); };
/** Squash after an impact at frame a: positive = flattened, rings out. */
const squash = (f, a, amt = .24, freq = 4.2, damp = 9) => { const t = (f - a) / 60; return t < 0 ? 0 : amt * Math.exp(-damp * t) * Math.cos(2 * Math.PI * freq * t); };
const wob = (f, k = 0, amp = 1, per = 150) => Math.sin((f / per + k * .37) * 2 * Math.PI) * amp;
const hop = (f, a, d, h) => { const t = (f - a) / d; return t <= 0 || t >= 1 ? 0 : -4 * h * t * (1 - t); };

/* ---------- elements: declared once, drawn by name; anything not drawn in a frame is hidden ---------- */
const els = new Map(); let used = new Set(), z = 0;
function el(id, cls, html = '', style = '') { const n = document.createElement('div'); n.className = 'el ' + cls; n.innerHTML = html; n.style.cssText += style; stage.append(n); els.set(id, n); return n; }
function draw(id, o) {
  const n = els.get(id); if (!n) throw new Error('no element ' + id);
  const { x = 0, y = 0, s = 1, sx = 1, sy = 1, r = 0, ry = 0, rx = 0, o: op = 1, ax = '-50%', ay = '-50%', w, h, flip = 1, extra = '' } = o;
  if (op <= 0.002 || Math.abs(s * sx) < .002) return n;
  used.add(id); n.style.display = n.classList.contains('tile') || n.classList.contains('btn') ? 'grid' : 'block';
  if (w != null) n.style.width = w + 'px'; if (h != null) n.style.height = h + 'px';
  n.style.zIndex = o.z ?? ++z; n.style.opacity = op;
  const persp = ry || rx ? `perspective(1500px) rotateX(${rx}deg) rotateY(${ry}deg) ` : '';
  n.style.transform = `translate(${x}px,${y}px) translate(${ax},${ay}) ${persp}rotate(${r}deg) scale(${s * sx * flip},${s * sy}) ${extra}`;
  return n;
}
const toy = (n) => `<img src="../brand/assets/Toys/toy-${n}.webp">`;
const quo = (n) => `<img src="../brand/assets/Mascot/quo-${n}.png">`;
const TOYS = ['cube', 'ball', 'key', 'duck', 'can', 'glove', 'hand', 'sock', 'foot', 'gem', 'sun'];

// full-frame fields
for (const [id, c] of [['white', '#fff'], ['blueF', 'var(--blue)'], ['yellowF', 'var(--yellow)'], ['orangeF', 'var(--orange)'], ['greenF', 'var(--green)'], ['nightF', 'var(--night)']]) el(id, 'box', '', `background:${c}`);
el('discBlue', 'disc', '', 'background:var(--blue)'); el('discGreen', 'disc', '', 'background:var(--green)');
el('glow', 'box', '', 'background:radial-gradient(closest-side, rgba(88,204,2,.30), rgba(88,204,2,0))');
for (let i = 0; i < 8; i++) el('sh' + i, 'shadow');
for (let i = 0; i < 6; i++) el('p' + i, 'box', toy(['cube', 'ball', 'cube', 'ball', 'cube', 'ball'][i]));
el('q', 'tile q', '?'); el('qb', 'tile sel', ''); 
for (const n of [3, 6, 12, 24, 48]) el('n' + n, 'tile' + (n === 48 ? ' sel' : ''), String(n));
for (const n of TOYS) el('t-' + n, 'box', toy(n));
for (let i = 0; i < 4; i++) { el('ot' + i, 'tile', ''); el('ok' + i, 'box', toy('key')); }
el('selT', 'tile sel', '');
el('ring', 'ring'); el('ring2', 'ring');
el('timer', 'timer');
const RECAP = [['ball', 'Patterns'], ['48', 'Number series'], ['key', 'Spatial'], ['foot', 'Verbal'], ['can', 'Memory']];
RECAP.forEach(([n, label], i) => { el('rt' + i, 'tile sel', n === '48' ? '48' : toy(n)); el('rl' + i, 'lab', label, `font-size:${L(60, 38)}px;color:var(--ink)`); el('band' + i, 'box', '', 'background:var(--night)'); });
for (let i = 0; i < 3; i++) el('dg' + i, 'digit', `<div class="strip">${'70418295361'.split('').map((d) => `<b>${d}</b>`).join('')}<b>${[1, 2, 0][i]}</b></div>`);
for (const n of ['wave', 'celebrate', 'lock', 'detective', 'thinking']) el('quo-' + n, 'box', quo(n));

// type: words rise out of a mask
function text(id, lines, size, color, align = 'center', extra = '') {
  let k = 0;
  const html = lines.map((ln) => `<span class="ln">${ln.split(' ').map((w) => { const u = w.startsWith('_'); const b = w.replace(/^_/, ''); return `<span class="w"><i data-k="${k++}">${u ? `<u>${b}</u>` : b}</i></span>`; }).join(' ')}</span>`).join('');
  const n = el(id, 'txt', html, `font-size:${size}px;color:${color};text-align:${align};${extra}`); n._w = [...n.querySelectorAll('i')]; return n;
}
function say(id, f, a, b, o, step = 3) {
  if (f < a || f > b + 14) return; const n = draw(id, { z: 400, ...o });
  n._w.forEach((w, k) => { const i = pr(f, a + k * step, a + k * step + 20, E.expo), out = pr(f, b + k, b + k + 9, E.in); w.style.transform = `translateY(${(1 - i) * 125 - out * 125}%) rotate(${(1 - i) * 7}deg)`; });
}
const HL = L(104, 96), INK = 'var(--ink)', NI = 'var(--night)';
text('tNext', ['What comes next?'], HL, NI);
text('tTurn', L(['Which one is the same', 'toy, only turned?'], ['Which one is the same toy, only turned?']), L(88, 84), NI);
text('tPair', ['Finish the pair'], HL, NI);
text('tRem', ['Remember these'], HL, NI);
text('tDuck', L(['Which one came right', 'after the duck?'], ['Which one came right after the duck?']), L(92, 92), NI);
text('t25', L(['25 puzzles.', 'Five skills.'], ['25 puzzles. Five skills.']), L(128, 116), NI);
text('t10', ['About 10 minutes.'], L(76, 72), '#5b5b5b');
text('tComp', ['See how you compare'], L(88, 84), '#fff');
text('tSharp', ['How sharp are', 'you _today'], L(134, 122), NI, L('center', 'left'));
els.get('tSharp').querySelectorAll('.ln')[1].insertAdjacentHTML('beforeend', `<span class="slot" style="width:${L(150, 140)}px;height:10px"></span>`);
el('pulse', 'pulse');
el('sampleL', 'lab', 'Sample report', `font-size:${L(38, 32)}px;color:#9fe870`);
el('fineS', 'fine', L('Made-up values. An estimate for education<br>and entertainment, not a clinical assessment.', 'Made-up values. An estimate for education and entertainment, not a clinical assessment.'), `font-size:${L(37, 34)}px;color:#c9d1ce;white-space:nowrap`);
el('btn', 'btn', 'Get started', `font-size:${L(58, 50)}px`);
el('fineE', 'fine', L('<b>Free to take.</b> Score and report: $3.99 for 7 days,<br>then $39.99 every 4 weeks until you cancel.', '<b>Free to take.</b> Score and report: $3.99 for 7 days,<br>then $39.99 every 4 weeks until you cancel.'), `font-size:${L(42, 38)}px;color:#4a4a4a;white-space:nowrap;text-align:${L('center', 'left')}`);
el('logo', 'box', '<img src="../brand/assets/Logos/knowyouriq-wordmark.svg">'); el('logoR', 'box', '<img src="../brand/assets/Logos/knowyouriq-wordmark-reversed.svg">');

// the curve: same maths as the app (mean 100, SD 15)
const CW = L(880, 800), CH = L(330, 340), sX = (v) => ((v - 55) / 90) * CW, sY = (v) => CH - Math.exp(-.5 * ((v - 100) / 15) ** 2) * CH * .92;
const pts = (a, b) => { const o = []; for (let v = a; v <= b + 1e-6; v += .5) o.push(`${sX(v).toFixed(1)} ${sY(v).toFixed(1)}`); return o.join(' L'); };
el('curve', 'box', `<svg width="${CW}" height="${CH + 60}" viewBox="0 0 ${CW} ${CH + 60}"><defs><clipPath id="cp"><rect id="cpr" x="0" y="-60" width="0" height="${CH + 60}"/></clipPath></defs>
<path clip-path="url(#cp)" d="M0 ${CH} L${pts(55, 145)} L${CW} ${CH} Z" fill="#58cc02"/><path id="cl" d="M${pts(55, 145)}" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" pathLength="1" stroke-dasharray="1 1"/>
<path d="M0 ${CH} H${CW}" stroke="#56625e" stroke-width="5"/><g fill="#c9d1ce" font-size="${L(32, 26)}" font-weight="800" text-anchor="middle">${[70, 85, 100, 115, 130].map((v) => `<text x="${sX(v)}" y="${CH + 46}">${v}</text>`).join('')}</g>
<g id="you"><path d="M0 -6 V${CH}" stroke="#fff" stroke-width="8" stroke-linecap="round"/><g id="youT"><rect x="-62" y="-72" width="124" height="66" rx="22" fill="#fff"/><text y="-26" text-anchor="middle" font-size="40" font-weight="900" fill="#0b1110">YOU</text></g></g></svg>`, `width:${CW}px;height:${CH + 60}px`);

/* ---------- layout per format ---------- */
const HY = L(420, 190); // headline line shared by scenes so it lands on the same pixels
const A = { // pattern grid
  s: L(312, 300), pos: (i) => (tall ? [540 + (i % 3 - 1) * 330, 770 + Math.floor(i / 3) * 370] : [960 + (i - 2.5) * 308, 530]),
};
const NUM = { // baseline row that doubles, then the giant answer
  3: L([140, 878, 130], [175, 830, 170]), 6: L([314, 853, 180], [400, 800, 225]), 12: L([540, 820, 246], [688, 762, 300]), 24: L([834, 780, 326], [1055, 712, 400]), 48: L([540, 1270, 540], [1540, 660, 520]),
};
const SP = { ref: L([540, 700, 470], [500, 620, 620]), opt: (i) => (tall ? [540 + (i % 2 ? 176 : -176), 1050 + (i > 1 ? 350 : 0), 322] : [1230 + (i % 2) * 350, 450 + (i > 1 ? 350 : 0), 322]) };
const PAIR = { lx: L(300, 560), rx: L(780, 1360), top: L(690, 425), bot: L(1130, 765), s: L(430, 335) };
const MEM = { order: ['key', 'duck', 'can', 'ball', 'cube'], pos: (i) => (tall ? (i < 3 ? [540 + (i - 1) * 316, 800] : [540 + (i - 3.5) * 340, 1160]) : [960 + (i - 2) * 364, 600]), s: L(276, 340) };
const REC = { pos: (i) => (tall ? [262, 850 + i * 172] : [960 + (i - 2) * 340, 660]), s: L(150, 262) };
const DG = { pos: (i) => [L(540, 500) + (i - 1) * L(312, 276), L(790, 570)], s: L(1, .88) };
const CV = L([540, 1255], [1410, 610]);
const BTN = L([540, 1262, 800, 156], [560, 730, 640, 136]);

/* ---------- scenes ---------- */
const field = (id, x, y, w, h, z = 2) => draw(id, { x, y, w, h, ax: '0px', ay: '0px', z });
const full = (id) => field(id, 0, 0, W, HH);
let shI = 0; const shade = (x, y, w, o = 1) => { if (shI < 8) draw('sh' + shI++, { x, y, w, h: w * .2, o }); };
const ringAt = (id, f, a, x, y, s, c = 'var(--green)', tile = false) => { if (f < a || f > a + 26) return; const t = pr(f, a, a + 26, E.out); const n = draw(id, { z: 10, x, y, s: s * (tile ? mix(.9, 1.16, t) : mix(.45, 1.05, t)) / 400, o: 1 - pr(f, a + 8, a + 26, E.in) }); n.style.borderColor = c; n.style.borderWidth = mix(46, 6, t) + 'px'; n.style.borderRadius = tile ? '18%' : '50%'; };

function pattern(f) {
  const out = pr(f, 104, 124, E.inX), [qx, qy] = A.pos(5);
  for (let i = 0; i < 5; i++) {
    const [x, y] = A.pos(i), a = 6 + i * 12, h = hop(f, a, 26, 64), sq = squash(f, a + 26, .13) + (f < a ? .06 * pr(f, a - 6, a, E.in) : 0), kick = squash(f, H.ballLand, .16, 3.4, 7);
    const dx = (x - qx), dy = (y - qy), push = 1 + out * 5;
    shade(x + dx * (push - 1), y + A.s * .47 + dy * (push - 1), A.s * .8 * (1 + h / 200), (1 - out));
    draw('p' + i, { x: x + dx * (push - 1), y: y + dy * (push - 1) + h + wob(f, i, 4) + kick * -90 * (1 - Math.min(1, Math.hypot(dx, dy) / 1500)), w: A.s, h: A.s, s: 1 + out * .9, sx: 1 + sq, sy: 1 - sq, r: h * .06 + wob(f, i, 1.6) + out * dx * .06 });
  }
  const j = Math.exp(-((f - 72) ** 2) / 60) * Math.sin(f * 1.1) * 5, ks = squash(f, H.ballLand, .2);
  // the tile turns over: its back is the first number of the next scene, landing on the next scene's pixels
  const turn = pr(f, 100, 128, E.io), [nx, ny, ns] = NUM[3], tx = mix(qx, nx, turn), ty = mix(qy, ny, turn) - Math.sin(turn * Math.PI) * 120, ts = mix(A.s * 1.02, ns, turn) / 300 * (1 + Math.sin(turn * Math.PI) * .5);
  if (turn > 0) draw('discBlue', { x: qx, y: qy, s: pr(f, 101, 124, E.in) * L(20, 24), });
  if (turn < .5) {
    draw(f >= H.ballLand ? 'qb' : 'q', { x: tx + j, y: ty, s: ts, sx: 1 + ks, sy: 1 - ks, ry: turn * 180, r: j * .5 });
    const d = pr(f, 66, H.ballLand, (t) => t * t), bs = squash(f, H.ballLand, .3), str = f < H.ballLand ? -.16 * d : 0;
    if (f >= 66) draw('p5', { x: mix(W + 220, tx, pr(f, 66, H.ballLand, (t) => t)), y: mix(ty - L(330, 230), ty - 8, d), w: A.s, h: A.s, s: mix(1.35, .8, d) * (ts * 300 / (A.s * 1.02)), sx: 1 + bs + str, sy: 1 - bs - str, ry: turn * 180, r: (1 - d) * 60 });
  } else draw('n3', { x: tx, y: ty, s: ts, ry: turn * 180 - 180 });
  const qJ = hop(f, H.ballLand + 4, 26, 70), qK = squash(f, H.ballLand + 30, .12) + squash(f, H.ballLand, .06); draw(f < H.ballLand + 4 ? 'quo-thinking' : 'quo-celebrate', { x: L(540, 960), y: L(1545, 905) + qJ + out * 900 + wob(f, 0, 5), w: L(400, 330), h: L(400, 330), sx: 1 + qK, sy: 1 - qK, r: wob(f, 1, 2.5) });
  ringAt('ring', f, H.ballLand, qx, qy, A.s, undefined, true);
}
function numbers(f) {
  const list = [[3, H.num1], [6, H.num2], [12, H.num3], [24, H.num4]], hit = squash(f, H.slam48, 1, 3.6, 7);
  for (const [n, a] of list) {
    if (f < a) continue; const [x, y, s] = NUM[n], sp = n === 3 ? 1 : spring(f, a, 2.8, 9), k = n === 3 ? squash(f, 128, .1) : squash(f, a + 7, .16);
    draw('n' + n, { x, y: y + (1 - sp) * 260 - hit * 46 + wob(f, n, 3), s: s / 300 * clamp(sp, 0, 1.01), sx: 1 + k * .4, sy: 1 - k, r: (1 - sp) * -14 + hit * (x < NUM[48][0] ? -4 : 4) });
  }
  const [x, y, s] = NUM[48];
  if (f >= H.numQ && f < H.slam48) { const sp = spring(f, H.numQ, 3, 10), j = pr(f, H.slam48 - 22, H.slam48, E.in) * Math.sin(f * 1.5) * 7; draw('q', { x: x + j, y, s: s / 300 * Math.min(sp, 1.01), r: j * .4 }); }
  if (f >= H.slam48 - 9) { const d = pr(f, H.slam48 - 9, H.slam48, E.in), k = squash(f, H.slam48, .2); draw('n48', { x, y: y - (1 - d) * 200, s: s / 300 * mix(2.6, 1, d), sx: 1 + k, sy: 1 - k, r: (1 - d) * -16, o: clamp(d * 4) }); }
}
// the big key drags the yellow field across the frame, then swings back to become the question
function keyFly(f) {
  const a = H.keyWipe, [rx, ry, rs] = SP.ref, t = pr(f, a, 276, E.io), b = pr(f, 276, 298, E.back);
  const X = mix(-W * .55, W * 1.12, t), kx = f < 276 ? X : mix(W * 1.12, rx, b), ky = f < 276 ? HH * .52 : mix(HH * .52, ry, b), ks = f < 276 ? L(1500, 1500) : mix(1500, rs, b);
  if (f < 276) field('orangeF', 0, 0, Math.max(0, X), HH); else full('orangeF');
  return { kx, ky, ks, r: f < 276 ? mix(-14, 16, t) : mix(16, 0, b) };
}
// once solved, the answer steps into the middle and grows, so the frame is never left empty
const selPos = (f) => { const t = pr(f, H.keyLand + 6, H.iris + 6, E.io), a = SP.opt(3), b = L([540, 960, 560], [960, 600, 520]); return a.map((v, i) => mix(v, b[i], t)); };
function spatial(f) {
  const k = keyFly(f), turns = [90, 180, 270, 90], [ox, oy, os] = selPos(f), [rx, ry, rs] = SP.ref;
  if (f >= 276) say('tTurn', f, 280, 462, { x: W / 2, y: HY + L(12, 0) });
  const lift = pr(f, 425, H.keyLand, E.io), K = os * .74;
  for (let i = 0; i < 4; i++) {
    const a = H.opt + i * 6, sp = spring(f, a, 2.4, 12); if (f < a) continue;
    const [x, y, s] = i === 3 ? [ox, oy, os] : SP.opt(i), w = [H.wrong1, H.wrong2, H.wrong3][i], fall = w ? pr(f, w + 6, w + 34, E.in) : 0, sh = w && f >= w && f < w + 8 ? Math.sin((f - w) * 1.9) * 13 : 0, sel = i === 3 && f >= H.keyLand;
    if (fall >= 1) continue; const kq = i === 3 ? squash(f, H.keyLand, .16) : 0;
    const p = { x: x + sh, y: y + (1 - sp) * 200 + fall * HH * .9 + wob(f, i, 3), r: fall * (i % 2 ? 34 : -34) };
    draw(sel ? 'selT' : 'ot' + i, { ...p, s: s / 300 * sp, sx: 1 + kq, sy: 1 - kq });
    if (!sel) draw('ok' + i, { ...p, w: s * .74, h: s * .74, s: sp, r: p.r + turns[i], extra: i < 3 ? 'scaleX(-1)' : '' });
  }
  if (f < 425) { draw('t-key', { x: k.kx, y: k.ky + (f > 298 ? wob(f, 1, 7) : 0), w: k.ks, h: k.ks, r: k.r + (f > 298 ? wob(f, 0, 3, 90) : 0) }); }
  else { const x = mix(rx, ox, lift), y = mix(ry, oy, lift) - Math.sin(lift * Math.PI) * 160, kq = squash(f, H.keyLand, .2); draw('t-key', { x, y, w: mix(rs, K, lift), h: mix(rs, K, lift), r: lift * 90, sx: 1 + kq, sy: 1 - kq }); }
  ringAt('ring', f, H.keyLand, ox, oy, os, undefined, true);
}
function pair(f) {
  const { lx, rx, top, bot, s } = PAIR, drop = pr(f, H.stomp, H.stomp + 18, E.in) * HH * 1.15, shake = f >= H.stomp ? squash(f, H.stomp, 26, 7, 10) : 0;
  if (f >= H.iris + 22) field('greenF', 0, drop, W, HH + 4, 3);
  say('tPair', f, 496, H.stomp - 2, { x: W / 2, y: HY + drop + shake });
  const Y = (y) => y + drop + shake;
  // left: glove finds its hand
  const hs = spring(f, 496, 2.6, 8), gl = pr(f, 520, H.gloveLand, E.in), gk = squash(f, H.gloveLand, .22), gin = spring(f, 504, 2.6, 8);
  shade(lx, Y(bot + s * .5), s * .8);
  if (f < H.gloveLand) draw('t-hand', { x: lx, y: Y(bot + (1 - hs) * 300), w: s * .92, h: s * .92, s: 1, r: wob(f, 0, 6, 40) });
  draw('t-glove', { x: lx - (1 - gin) * L(700, 1000), y: Y(mix(top, bot, gl) + (f > 552 ? wob(f, 3, 5) : 0)), w: s, h: s, sx: 1 + gk, sy: 1 - gk, r: mix(-10, 0, gl) + (f > 552 ? wob(f, 2, 4, 60) : 0) });
  ringAt('ring', f, H.gloveLand, lx, bot, s * 1.12, '#fff');
  // right: the sock needs one too. The carried tile arrives from the key puzzle and turns over.
  const [ox, oy, os] = selPos(1e4), go = pr(f, 492, 518, E.io), flip = pr(f, H.footIn - 14, H.footIn, E.io), tk = squash(f, H.footIn, .16), tl = f < H.footIn ? Math.sin(f * 1.2) * 5 * pr(f, 556, 570) * (1 - pr(f, 570, 576)) : 0;
  const tx = mix(ox, rx, go), ty = mix(oy, bot, go), ts = mix(os, s * .98, go) / 300;
  shade(rx, Y(bot + s * .55), s * .8, go);
  const turnQ = pr(f, 496, 518, E.io);
  const gone = pr(f, H.sockLand - 2, H.sockLand + 8, E.out);
  if (turnQ < .5) { draw('selT', { x: tx, y: Y(ty), s: ts, ry: turnQ * 180 }); draw('t-key', { x: tx, y: Y(ty), w: os * .74, h: os * .74, s: ts * 300 / os, ry: turnQ * 180, r: 90 }); }
  else if (flip < .5) draw('q', { x: tx + tl, y: Y(ty), s: ts, ry: flip * 180 + (turnQ < 1 ? turnQ * 180 - 180 : 0), r: tl * .4 });
  else { draw('selT', { x: tx, y: Y(ty), s: ts * (1 - gone), ry: flip * 180 - 180, sx: 1 + tk, sy: 1 - tk }); if (f < H.sockLand) draw('t-foot', { x: tx, y: Y(ty), w: s * .76, h: s * .76, ry: flip * 180 - 180, sx: 1 + tk, sy: 1 - tk, r: wob(f, 0, 5, 30) }); }
  const sin = spring(f, 512, 2.6, 8), sd = pr(f, 592, H.sockLand, E.in), sk = squash(f, H.sockLand, .24), up = pr(f, 628, 646, E.out), dn = pr(f, 646, H.stomp, E.in), jump = up * (1 - dn), st = squash(f, H.stomp, .4);
  const antsy = f > 550 && f < 592 ? hop(f, 552 + Math.floor((f - 552) / 18) * 18, 18, 34) : 0, crouch = .16 * pr(f, 618, 626) * (1 - pr(f, 626, 632));
  draw('t-sock', { x: rx + (1 - sin) * L(700, 1000), y: Y(mix(top, bot, sd) + antsy - jump * L(300, 210)), w: s, h: s, s: 1 + jump * .25, sx: 1 + sk + st + crouch, sy: 1 - sk - st - crouch, r: mix(8, 0, sd) - jump * 14 });
  ringAt('ring2', f, H.sockLand, rx, bot, s * 1.12, '#fff');
}
function memory(f) {
  full('white'); const { s } = MEM, hide = f >= H.hide;
  say('tRem', f, 680, H.hide - 4, { x: W / 2, y: HY }); say('tDuck', f, H.hide + 8, S.recap[0] - 4, { x: W / 2, y: HY + L(16, 0) }, 2);
  if (f < H.hide - 1 && f > 684) { const w = L(760, 900); draw('timer', { x: W / 2 - w / 2, y: L(1400, 860), w, ax: '0px', s: 1, sx: Math.max(.003, 1 - (f - 705 < 0 ? 0 : (f - 705) / (H.hide - 705))), o: pr(f, 684, 696) }); }
  MEM.order.forEach((n, i) => {
    const [x, y] = MEM.pos(i), land = H.toysLand + i * 7, up = pr(f, land - 26, land - 9, E.out), d = pr(f, land - 9, land, E.in), k = squash(f, land, .26), tap = f > 724 && f < H.hide ? hop(f, 726 + i * 5, 16, 26) : 0;
    const go = pr(f, H.hide + i * 2, H.hide + 12 + i * 2, E.inBack), duck = n === 'duck', can = n === 'can';
    const end = pr(f, S.recap[0], S.recap[0] + 12, E.in);
    const sc = duck ? 1 - end : 1 - go;
    if (f >= land - 26 && sc > .01) { const fw = duck ? pr(f, H.hide + 6, H.hide + 30, E.io) : 0, dX = mix(x, L(290, 690), fw), dY = mix(y, L(1010, 640), fw), dS = mix(s, L(440, 500), fw); shade(dX, dY + dS * .48, dS * .8 * d * sc, d); const h2 = duck && hide ? hop(f, H.hide + 32, 24, 70) + hop(f, H.hide + 70, 24, 50) : 0, look = duck && hide ? squash(f, H.hide + 56, .14) + squash(f, H.hide + 94, .1) : 0; draw('t-' + n, { x: dX, y: mix(HH + 260, dY - 70, up) + 70 * d + tap + h2 + wob(f, i, 4), w: dS, h: dS, s: sc, sx: 1 + k + look, sy: 1 - k - look, r: go * (duck ? 0 : 40) + wob(f, i, 2.4) }); }
    if (can && hide) {
      const a = H.hide + 14, sp = spring(f, a, 2.8, 9), open = pr(f, H.canIn - 12, H.canIn, E.io), j = Math.sin(f * 1.3) * 6 * pr(f, H.canIn - 39, H.canIn - 15), kc = squash(f, H.canIn, .2), go2 = pr(f, S.recap[0], H.recap5, E.io), [ex, ey] = REC.pos(4), es = REC.s;
      const fw = pr(f, H.hide + 6, H.hide + 30, E.io), X = mix(x, L(778, 1230), fw), Y0 = mix(y, L(1010, 640), fw), s1 = mix(s, L(440, 500), fw);
      const p = { x: mix(X, ex, go2) + (open < 1 ? j : 0), y: mix(Y0, ey, go2) - Math.sin(go2 * Math.PI) * 60, s: mix(s1, es, go2) / 300 * sp, sx: 1 + kc, sy: 1 - kc };
      if (f < a || f >= H.recap5) return;
      if (open < .5) draw('q', { ...p, ry: open * 180, r: j * .4 }); else draw('rt4', { ...p, ry: open * 180 - 180 });
      ringAt('ring', f, H.canIn, X, Y0, s1, undefined, true);
    }
  });
}
function recap(f) {
  const hits = [H.recap1, H.recap2, H.recap3, H.recap4, H.recap5], { s } = REC;
  say('t25', f, 902, 1e4, { x: L(540, W / 2), y: L(480, 230) }, 4); say('t10', f, 936, 1e4, { x: W / 2, y: L(682, 370) }, 4);
  RECAP.forEach((_, i) => {
    const [x, y] = REC.pos(i), a = hits[i], d = i === 4 ? 1 : pr(f, a - 16, a, E.in), k = squash(f, a, .2), wave = hop(f, 985 + i * 7, 22, 30), kw = squash(f, 1007 + i * 7, .08);
    if (f < (i === 4 ? a : a - 16)) return; const fl = pr(f, H.flip + i * 3 - 6, H.flip + i * 3 + 6, E.in);
    draw('rt' + i, { x: L(mix(-220, x, d), x), y: L(y, mix(HH + 200, y, d)) + wave + wob(f, i, 2.5), s: s / 300, sx: 1 + k + kw, sy: 1 - k - kw, ry: 0, rx: fl * 80 });
    const lt = pr(f, a + 2, a + 20, E.expo); draw('rl' + i, { x: L(380 + (1 - lt) * 60, x), y: L(y, y + 190 + (1 - lt) * 40), ax: L('0%', '-50%'), o: lt });
  });
  // night opens inside each tile, one after another, then spreads until the frame is dark
  let edge = -1e4; // far edge of the panel before: when the next one comes close, it tucks under, so no slit shows
  if (f >= H.flip) RECAP.forEach((_, i) => {
    const [x, y] = REC.pos(i), a0 = H.flip + i * 3, g = pr(f, a0, a0 + 8, E.out), t = pr(f, a0 + 4, a0 + 18, E.io), t2 = pr(f, a0 + 5, a0 + 18, E.io), c = s * g; if (f <= a0) return;
    const [x0, y0, x1, y1] = tall ? [-90, i === 0 ? -90 : y - 260, W + 90, i === 4 ? HH + 90 : y + 104] : [i === 0 ? -90 : x - 500, -90, i === 4 ? W + 90 : x + 200, HH + 90], tx = tall ? t : t2, ty = tall ? t2 : t;
    let l = mix(x - c / 2, x0, tx), top = mix(y - c / 2, y0, ty); const rt = l + mix(c, x1 - x0, tx), bt = top + mix(c, y1 - y0, ty);
    if (tall && top - edge < 26) top = Math.min(top, edge - 50); if (!tall && l - edge < 26) l = Math.min(l, edge - 50); edge = tall ? bt : rt;
    field('band' + i, l, top, rt - l, bt - top, 450).style.borderRadius = (1 - Math.min(t, t2)) * 44 + 'px';
  });
}
function score(f) {
  full('nightF'); draw('glow', { x: DG.pos(1)[0], y: DG.pos(1)[1], w: L(1500, 1700), h: L(1500, 1300), o: .5 + pr(f, H.lock3, H.lock3 + 14) * .5 });
  const locks = [H.lock1, H.lock2, H.lock3], out = 0;
  draw('sampleL', { x: DG.pos(1)[0], y: L(530, 350), o: pr(f, 1092, 1106) });
  // Quo sits on the windows with the padlock, then jumps when the last digit lands
  const qx = L(200, 930), qy0 = L(1150, 845), qs = L(255, 205), inn = Math.min(1.01, spring(f, 1098, 2.4, 8)), J = hop(f, H.lock3 + 2, 26, L(44, 12)), J2 = hop(f, H.lock3 + 44, 24, L(30, 8)), qk = squash(f, H.lock3 + 28, .16) + squash(f, H.lock3 + 68, .1) + .12 * pr(f, H.lock3 - 14, H.lock3) * (f < H.lock3 + 2 ? 1 : 0);
  for (let i = 0; i < 3; i++) {
    const [x, y] = DG.pos(i), a = locks[i], sp = spring(f, S.score[0] - 6 + i * 4, 2.6, 8), k = squash(f, a, .16), t = clamp((f - S.score[0]) / (a - S.score[0]));
    const n = draw('dg' + i, { x, y: y + (1 - Math.min(sp, 1.05)) * 200, s: DG.s * Math.min(sp, 1.02), sx: 1 + k, sy: 1 - k }), pos = 11 * (1 - (1 - t) ** 2.2);
    n.firstChild.style.transform = `translateY(${-366 * (pos + (f >= a ? squash(f, a, .05) : 0))}px)`; n.style.borderColor = f >= a ? '#58cc02' : '#2f3b38';
  }
  const cs = pr(f, 1090, 1122, E.io), c = draw('curve', { x: CV[0], y: CV[1], o: pr(f, 1088, 1096) }); c.querySelector('#cl').setAttribute('stroke-dashoffset', 1 - cs);
  const sweep = f < 1122 ? 85 : f < H.lock2 ? mix(85, 134, pr(f, 1122, H.lock2, E.io)) : mix(134, 120, pr(f, H.lock2, H.lock3, E.io)), fill = pr(f, H.lock3 - 4, H.lock3 + 26, E.out);
  c.querySelector('#you').setAttribute('transform', `translate(${sX(sweep)} 0)`); c.querySelector('#you').style.opacity = pr(f, 1114, 1124);
  const yk = squash(f, H.lock3, .3); c.querySelector('#youT').setAttribute('transform', `translate(0 ${sY(sweep) - 14}) scale(${1 + yk} ${1 - yk})`); c.querySelector('#you path').setAttribute('d', `M0 ${sY(sweep) - 14} V${CH}`);
  c.querySelector('#cpr').setAttribute('width', sX(120) * fill);
  draw(f < H.lock3 ? 'quo-lock' : 'quo-celebrate', { x: qx, y: qy0 + (1 - inn) * 900 + J + J2 + wob(f, 0, 4), w: qs, h: qs, sx: 1 + qk, sy: 1 - qk, r: wob(f, 1, 2.5), z: 900 });
  say('tComp', f, 1192, 1e4, { x: W / 2, y: L(400, 180) }); draw('fineS', { x: W / 2, y: L(1510, 992), o: pr(f, 1110, 1120) });
  // green rises out of the curve and fills the frame
  if (f >= H.flood - 14) { const t = pr(f, H.flood - 14, S.end[0], E.in); const h = mix(0, HH * 1.02, t); field('greenF', 0, HH - h, W, h + 4); els.get('greenF').style.zIndex = 950; }
}
function end(f) {
  full('white'); const [bx, by, bw, bh] = BTN, t = pr(f, S.end[0], H.button, (t) => E.out(t)), press = pr(f, H.tap - 6, H.tap, E.in) * (1 - pr(f, H.tap + 2, H.tap + 14, E.back)), bk = squash(f, H.button, .07);
  const Q = L([540, 625, 430], [1470, 540, 640]), qi = spring(f, H.quoIn - 6, 2.4, 7), J = hop(f, H.tap + 4, 28, 40), qk = squash(f, H.tap + 32, .14) + .1 * press;
  [['gem', L([170, 560], [1160, 250]), -8], ['sun', L([905, 500], [1780, 230]), 6], ['key', L([190, 770], [1262, 935]), -14], ['cube', L([900, 750], [1790, 840]), 10]].forEach(([n, [x, y], r], i) => {
    const sp = spring(f, H.quoIn + 6 + i * 6, 2.6, 7); if (f < H.quoIn + 6 + i * 6) return; draw('t-' + n, { x, y: y + wob(f, i, 12, 170) + hop(f, H.tap + 6 + i * 4, 30, 70), w: L(150, 170), h: L(150, 170), s: sp, r: r + wob(f, i + 2, 5, 190) });
  });
  if (f >= H.quoIn - 6) { shade(Q[0], Q[1] + Q[2] * .46, Q[2] * .62, clamp(qi) * (1 + J / 200)); draw(f < H.tap + 2 ? 'quo-wave' : 'quo-celebrate', { x: Q[0], y: Q[1] + (1 - qi) * 240 + J + wob(f, 0, 5, 120), w: Q[2], h: Q[2], s: clamp(qi, 0, 1.15), sx: 1 + qk, sy: 1 - qk + wob(f, 0, .008, 120), r: wob(f, 0, 2.2, 160) }); }
  
  const TX = L(540, 640), TY = L(985, 440); if (f >= 1350) {
    const n = L('tSharp', 'tSharp'); say(n, f, 1350, 1e4, { x: L(540, 240), y: TY, ax: L('-50%', '0%') }, 5);
    // the carried "?" lands as the last character of the headline
    const [x, y, s] = [SLOT.x, SLOT.y, L(158, 146)], a = H.qLand, d = pr(f, a - 14, a, E.in), k = squash(f, a, .24); if (f >= a - 14) draw('q', { z: f < a ? 19 : undefined, x: mix(L(W + 200, 1450), x, d), y: y + (1 - d) * 30 + hop(f, H.tap + 8, 20, 8), s: s / 300, sx: 1 + k, sy: 1 - k, r: mix(98, 8, d) + wob(f, 1, 3, 130) });
  }
  draw('btn', { x: mix(W / 2, bx, t), y: mix(HH / 2, by, t) + press * 12, w: mix(W + 100, bw, t), h: mix(HH + 100, bh, t), sx: 1 + bk, sy: 1 - bk });
  const b = els.get('btn'); b.style.color = `rgba(11,17,16,${pr(f, H.button - 8, H.button + 4)})`; b.style.boxShadow = `0 ${14 - press * 12}px 0 #58a700`; b.style.borderRadius = mix(10, 44, t) + 'px';
  if (f >= H.tap && f < H.tap + 30) { const g = pr(f, H.tap, H.tap + 30, E.out); const p = draw('pulse', { x: bx, y: by, w: bw + g * 24, h: bh + g * 24, o: 1 - pr(f, H.tap + 8, H.tap + 30, E.in) }); p.style.borderRadius = 44 + g * 12 + 'px'; p.style.borderWidth = mix(14, 4, g) + 'px'; }
  draw('fineE', { x: L(540, 240), y: L(1432, 885), ax: L('-50%', '0%'), o: pr(f, H.button + 2, H.button + 16) });
}

window.seek = (f) => {
  used = new Set(); z = 20; shI = 0;
  full(f < H.num1 + 8 ? 'yellowF' : 'white');
  if (f < H.num1 + 8) pattern(f); // hands over when the tile has turned into "3"
  else if (f < S.spatial[0] + 6) { full('blueF'); numbers(f); }
  if (f < S.spatial[0] + 4) say('tNext', f + 60, 0, 1e4, { x: W / 2, y: HY }); // finished on frame one; same pixels through the change
  if (f >= H.keyWipe && f < S.spatial[0] + 6) { const k = keyFly(f); els.get('orangeF').style.zIndex = 500; draw('t-key', { x: k.kx, y: k.ky, w: k.ks, h: k.ks, r: k.r, z: 501 }); }
  if (f >= S.spatial[0] + 6 && f < S.pair[0]) { full('orangeF'); spatial(f); if (f >= H.iris) { const [x, y] = selPos(f); draw('discGreen', { x, y, s: pr(f, H.iris, S.pair[0], E.in) * L(18, 22), z: 600 }); els.get('selT').style.zIndex = 601; els.get('t-key').style.zIndex = 602; } }
  if (f >= H.stomp && f < H.recap5) memory(f);
  if (f >= S.pair[0] && f < H.stomp + 20) pair(f);
  if (f >= S.recap[0] && f < S.score[0]) recap(f);
  if (f >= S.score[0] && f < S.end[0]) score(f);
  if (f >= S.end[0]) end(f);
  const g = pr(f, S.end[0] + 14, H.quoIn + 10, E.io), dark = f >= S.score[0] - 18 && f < H.flood + 13;
  draw(dark ? 'logoR' : 'logo', { x: mix(L(540, 210), L(540, 460), g), y: mix(L(262, 82), L(322, 150), g), w: mix(L(300, 270), L(540, 440), g), h: mix(L(64, 57), L(113, 92), g), z: 980 });
  for (const [id, n] of els) if (!used.has(id)) n.style.display = 'none';
};
await document.fonts.load('900 100px Nunito'); await document.fonts.ready;
await Promise.all([...document.images].map((i) => i.decode()));
// where the last "?" lands is measured once from the headline itself
const SLOT = {}; { used = new Set(); const n = draw('tSharp', { x: L(540, 240), y: L(985, 440), ax: L('-50%', '0%') }); const b = n.querySelector('.slot').getBoundingClientRect(), l = n.querySelectorAll('.ln')[1].getBoundingClientRect(); SLOT.x = b.x + b.width / 2 + 16; SLOT.y = l.y + l.height / 2 + 2; }
seek(+(params.get('f') ?? 0)); window.ready = { W, H: HH, frames: T.frames };
