// One Image: The Cat Is Innocent
// A regal orange cat sits perfectly calm on a robot vacuum, crown crooked,
// paws neatly together, eyes half closed. The vacuum is dragging a red
// table runner behind it, and at the far end of the runner lies the one
// piece of evidence: a tipped blue vase with its flowers spilled.
// No caption, no halo, no pawprints: one clue, readable at thumbnail size.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { deflateSync } from "node:zlib";

const W = 1024;
const SS = 2; // supersample factor for smooth edges
const S = W * SS;
const px = new Uint8Array(S * S * 3);

type RGB = [number, number, number];
const C = {
  wall: [246, 231, 200] as RGB,
  wallShade: [238, 217, 174] as RGB,
  floor: [196, 138, 90] as RGB,
  floorLine: [168, 110, 66] as RGB,
  runner: [196, 48, 49] as RGB,
  runnerDark: [158, 34, 38] as RGB,
  runnerTrim: [250, 220, 160] as RGB,
  vase: [46, 111, 168] as RGB,
  vaseDark: [33, 82, 128] as RGB,
  water: [140, 205, 235] as RGB,
  leaf: [63, 141, 74] as RGB,
  flower: [232, 87, 122] as RGB,
  flowerCore: [255, 209, 102] as RGB,
  roomba: [43, 47, 54] as RGB,
  roombaTop: [72, 80, 92] as RGB,
  roombaRing: [96, 106, 120] as RGB,
  teal: [87, 217, 163] as RGB,
  cat: [244, 162, 89] as RGB,
  catDark: [217, 126, 54] as RGB,
  cream: [255, 227, 194] as RGB,
  pink: [229, 138, 165] as RGB,
  blush: [242, 139, 180] as RGB,
  ink: [34, 30, 28] as RGB,
  white: [255, 252, 245] as RGB,
  gold: [255, 209, 102] as RGB,
  goldDark: [201, 138, 18] as RGB,
  green: [46, 125, 91] as RGB,
  shadow: [120, 78, 44] as RGB,
};

function set(x: number, y: number, c: RGB) {
  if (x < 0 || y < 0 || x >= S || y >= S) return;
  const i = (y * S + x) * 3;
  px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
}
function blend(x: number, y: number, c: RGB, a: number) {
  if (x < 0 || y < 0 || x >= S || y >= S) return;
  const i = (y * S + x) * 3;
  px[i] = px[i] * (1 - a) + c[0] * a;
  px[i + 1] = px[i + 1] * (1 - a) + c[1] * a;
  px[i + 2] = px[i + 2] * (1 - a) + c[2] * a;
}
// all drawing coordinates are in final-image pixels; scaled by SS inside
function rect(x: number, y: number, w: number, h: number, c: RGB) {
  for (let j = Math.round(y * SS); j < Math.round((y + h) * SS); j++)
    for (let i = Math.round(x * SS); i < Math.round((x + w) * SS); i++) set(i, j, c);
}
function ellipse(cx: number, cy: number, rx: number, ry: number, c: RGB, alpha = 1) {
  const x0 = Math.floor((cx - rx) * SS), x1 = Math.ceil((cx + rx) * SS);
  const y0 = Math.floor((cy - ry) * SS), y1 = Math.ceil((cy + ry) * SS);
  for (let j = y0; j <= y1; j++)
    for (let i = x0; i <= x1; i++) {
      const dx = (i / SS - cx) / rx, dy = (j / SS - cy) / ry;
      if (dx * dx + dy * dy <= 1) alpha >= 1 ? set(i, j, c) : blend(i, j, c, alpha);
    }
}
function poly(pts: [number, number][], c: RGB) {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x0 = Math.floor(Math.min(...xs) * SS), x1 = Math.ceil(Math.max(...xs) * SS);
  const y0 = Math.floor(Math.min(...ys) * SS), y1 = Math.ceil(Math.max(...ys) * SS);
  for (let j = y0; j <= y1; j++)
    for (let i = x0; i <= x1; i++) {
      const x = i / SS, y = j / SS;
      let inside = false;
      for (let a = 0, b = pts.length - 1; a < pts.length; b = a++) {
        const [xa, ya] = pts[a], [xb, yb] = pts[b];
        if (ya > y !== yb > y && x < ((xb - xa) * (y - ya)) / (yb - ya) + xa) inside = !inside;
      }
      if (inside) set(i, j, c);
    }
}
function capsule(x1: number, y1: number, x2: number, y2: number, r: number, c: RGB) {
  const x0 = Math.floor((Math.min(x1, x2) - r) * SS), x3 = Math.ceil((Math.max(x1, x2) + r) * SS);
  const y0 = Math.floor((Math.min(y1, y2) - r) * SS), y3 = Math.ceil((Math.max(y1, y2) + r) * SS);
  const dx = x2 - x1, dy = y2 - y1, len2 = dx * dx + dy * dy || 1;
  for (let j = y0; j <= y3; j++)
    for (let i = x0; i <= x3; i++) {
      const x = i / SS, y = j / SS;
      let t = ((x - x1) * dx + (y - y1) * dy) / len2;
      t = Math.max(0, Math.min(1, t));
      const ex = x1 + t * dx - x, ey = y1 + t * dy - y;
      if (ex * ex + ey * ey <= r * r) set(i, j, c);
    }
}
function arc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, r: number, c: RGB) {
  const steps = 90;
  let prev: [number, number] | null = null;
  for (let k = 0; k <= steps; k++) {
    const a = a0 + ((a1 - a0) * k) / steps;
    const p: [number, number] = [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
    if (prev) capsule(prev[0], prev[1], p[0], p[1], r, c);
    prev = p;
  }
}
function rot(pts: [number, number][], cx: number, cy: number, deg: number): [number, number][] {
  const a = (deg * Math.PI) / 180, co = Math.cos(a), si = Math.sin(a);
  return pts.map(([x, y]) => [cx + (x - cx) * co - (y - cy) * si, cy + (x - cx) * si + (y - cy) * co]);
}

// ---------- room ----------
rect(0, 0, W, 640, C.wall);
rect(0, 640, W, 384, C.floor);
rect(0, 628, W, 14, C.wallShade);
for (const y of [730, 830, 935]) rect(0, y, W, 5, C.floorLine);
// one crooked picture frame on the wall: quiet, secondary
poly(rot([[92, 108], [268, 108], [268, 318], [92, 318]], 180, 213, -8), [122, 74, 33]);
poly(rot([[112, 128], [248, 128], [248, 298], [112, 298]], 180, 213, -8), [191, 227, 239]);
ellipse(180, 205, 42, 42, C.cat);
poly(rot([[148, 182], [140, 138], [176, 164]], 180, 213, -8), C.cat);
poly(rot([[212, 182], [220, 138], [184, 164]], 180, 213, -8), C.cat);
ellipse(165, 202, 6, 8, C.ink); ellipse(196, 202, 6, 8, C.ink);
arc(180, 222, 16, 10, 0.15 * Math.PI, 0.85 * Math.PI, 3.5, C.ink);
// plain window, right side, keeps the cat the brightest thing
rect(792, 92, 176, 216, [122, 74, 33]);
rect(808, 108, 144, 184, [191, 227, 239]);
rect(872, 108, 10, 184, [122, 74, 33]);
rect(808, 192, 144, 10, [122, 74, 33]);
ellipse(905, 150, 26, 26, C.gold);

// ---------- the one clue: dragged runner + tipped vase ----------
ellipse(560, 905, 430, 62, C.shadow, 0.35);
// red runner snagged under the vacuum, trailing to the left edge
poly([[0, 788], [500, 748], [590, 852], [150, 968], [0, 972]], C.runner);
poly([[0, 788], [500, 748], [526, 774], [0, 830]], C.runnerTrim);
poly([[0, 928], [190, 928], [150, 968], [0, 972]], C.runnerDark);
capsule(150, 912, 470, 832, 6, C.runnerDark);
capsule(110, 876, 440, 806, 5, C.runnerTrim);
// spilled water + flowers at the runner's end
ellipse(205, 930, 175, 34, C.water, 0.85);
ellipse(130, 912, 82, 22, C.water, 0.9);
capsule(215, 888, 318, 862, 7, C.leaf);
capsule(205, 908, 300, 922, 7, C.leaf);
for (const [fx, fy, fr] of [[330, 858, 30], [308, 926, 25], [258, 894, 20]] as const) {
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    ellipse(fx + fr * 0.72 * Math.cos(a), fy + fr * 0.72 * Math.sin(a), fr * 0.55, fr * 0.55, C.flower);
  }
  ellipse(fx, fy, fr * 0.42, fr * 0.42, C.flowerCore);
}
// tipped vase lying on its side, mouth toward the flowers
poly([[58, 752], [150, 768], [238, 796], [238, 852], [150, 884], [58, 896]], C.vase);
poly([[58, 752], [92, 758], [92, 890], [58, 896]], C.vaseDark);
capsule(104, 786, 214, 818, 10, C.water);
ellipse(244, 824, 22, 40, C.vaseDark);
ellipse(244, 824, 12, 28, C.ink);

// ---------- robot vacuum throne ----------
ellipse(600, 884, 302, 88, C.roomba);
ellipse(600, 862, 302, 88, [58, 64, 74]);
ellipse(600, 838, 302, 88, C.roombaTop);
ellipse(600, 830, 240, 64, C.roombaRing);
ellipse(600, 826, 152, 42, C.roombaTop);
// front bumper strip + sensor eyes: this is a robot vacuum, not a plate
arc(600, 862, 292, 82, 0.12 * Math.PI, 0.88 * Math.PI, 13, C.roomba);
ellipse(478, 918, 17, 12, C.teal);
ellipse(600, 934, 20, 13, C.teal);
ellipse(722, 918, 17, 12, C.teal);
ellipse(392, 858, 15, 10, C.gold);
ellipse(808, 858, 15, 10, C.gold);
// motion arcs: it is still rolling, slowly, majestically
arc(600, 845, 345, 105, -0.32 * Math.PI, 0.18 * Math.PI, 7, C.floorLine);
arc(600, 845, 392, 122, -0.26 * Math.PI, 0.12 * Math.PI, 6, C.floorLine);

// ---------- tail, curled around the throne, tip up ----------
arc(735, 700, 150, 130, -0.55 * Math.PI, 0.75 * Math.PI, 27, C.cat);
arc(735, 700, 150, 130, -0.55 * Math.PI, -0.28 * Math.PI, 27, C.catDark);

// ---------- body: seated like royalty, perfectly composed ----------
ellipse(600, 665, 188, 185, C.cat);
ellipse(600, 705, 114, 132, C.cream);
// front legs straight down, paws neatly together on the vacuum
capsule(548, 690, 548, 812, 34, C.cat);
capsule(652, 690, 652, 812, 34, C.cat);
ellipse(548, 824, 42, 24, C.cream);
ellipse(652, 824, 42, 24, C.cream);
capsule(534, 818, 534, 834, 3.5, C.catDark);
capsule(562, 818, 562, 834, 3.5, C.catDark);
capsule(638, 818, 638, 834, 3.5, C.catDark);
capsule(666, 818, 666, 834, 3.5, C.catDark);
// hind paws peeking out at the sides
ellipse(440, 822, 52, 27, C.cat);
ellipse(760, 822, 52, 27, C.cat);
ellipse(440, 826, 34, 18, C.cream);
ellipse(760, 826, 34, 18, C.cream);
// lidar turret between the front paws, glowing calmly
ellipse(600, 862, 46, 26, C.roomba);
ellipse(600, 854, 46, 24, C.roombaRing);
ellipse(600, 850, 19, 12, C.teal);

// ---------- head ----------
poly([[468, 352], [436, 196], [578, 292]], C.cat);
poly([[732, 352], [764, 196], [622, 292]], C.cat);
poly([[480, 322], [462, 238], [542, 292]], C.pink);
poly([[720, 322], [738, 238], [658, 292]], C.pink);
ellipse(600, 432, 172, 162, C.cat);
ellipse(600, 502, 100, 74, C.cream);
// forehead stripes
capsule(548, 292, 540, 338, 8, C.catDark);
capsule(600, 282, 600, 332, 8, C.catDark);
capsule(652, 292, 660, 338, 8, C.catDark);
// crooked crown: royalty, slightly askew, entirely unbothered
poly(rot([[500, 296], [520, 196], [572, 254], [600, 176], [628, 254], [680, 196], [700, 296]], 600, 250, -7), C.gold);
poly(rot([[500, 296], [700, 296], [700, 322], [500, 322]], 600, 250, -7), C.goldDark);
ellipse(596, 276, 15, 15, C.flower);
ellipse(538, 282, 11, 11, C.vase);
ellipse(656, 270, 11, 11, C.teal);
// huge innocent eyes gazing up: calm, blameless, a little too calm
ellipse(526, 434, 48, 56, C.white);
ellipse(674, 434, 48, 56, C.white);
ellipse(526, 420, 27, 36, C.green);
ellipse(674, 420, 27, 36, C.green);
ellipse(526, 420, 13, 25, C.ink);
ellipse(674, 420, 13, 25, C.ink);
ellipse(516, 404, 9, 9, C.white);
ellipse(664, 404, 9, 9, C.white);
ellipse(538, 438, 5, 5, C.white);
ellipse(686, 438, 5, 5, C.white);
// one clean upper-lid line over each eye
arc(526, 434, 50, 58, 1.08 * Math.PI, 1.92 * Math.PI, 7, C.catDark);
arc(674, 434, 50, 58, 1.08 * Math.PI, 1.92 * Math.PI, 7, C.catDark);
// raised innocent brows
arc(526, 362, 42, 20, 1.15 * Math.PI, 1.85 * Math.PI, 7, C.catDark);
arc(674, 362, 42, 20, 1.15 * Math.PI, 1.85 * Math.PI, 7, C.catDark);
// tiny nose, small smug mouth, one fang
poly([[600, 492], [585, 509], [615, 509]], C.pink);
arc(580, 514, 21, 14, 0.12 * Math.PI, 0.88 * Math.PI, 4.5, C.ink);
arc(620, 514, 21, 14, 0.12 * Math.PI, 0.88 * Math.PI, 4.5, C.ink);
poly([[630, 528], [642, 528], [636, 552]], C.white);
// whiskers + blush
capsule(472, 492, 362, 470, 4, C.white);
capsule(474, 522, 370, 532, 4, C.white);
capsule(728, 492, 838, 470, 4, C.white);
capsule(726, 522, 830, 532, 4, C.white);
ellipse(470, 498, 34, 19, C.blush, 0.6);
ellipse(730, 498, 34, 19, C.blush, 0.6);
// two small sparkles of pure innocence (no halo: that lane is saturated)
for (const [sx, sy, sr] of [[318, 300, 26], [872, 430, 20]] as const)
  poly([[sx, sy - sr], [sx + sr * 0.28, sy - sr * 0.28], [sx + sr, sy], [sx + sr * 0.28, sy + sr * 0.28],
        [sx, sy + sr], [sx - sr * 0.28, sy + sr * 0.28], [sx - sr, sy], [sx - sr * 0.28, sy - sr * 0.28]], C.gold);

// ---------- downscale + PNG encode (stdlib only) ----------
const raw = Buffer.alloc(W * (W * 3 + 1));
for (let y = 0; y < W; y++) {
  raw[y * (W * 3 + 1)] = 0;
  for (let x = 0; x < W; x++) {
    for (let ch = 0; ch < 3; ch++) {
      let sum = 0;
      for (let dy = 0; dy < SS; dy++)
        for (let dx = 0; dx < SS; dx++)
          sum += px[((y * SS + dy) * S + x * SS + dx) * 3 + ch];
      raw[y * (W * 3 + 1) + 1 + x * 3 + ch] = Math.round(sum / (SS * SS));
    }
  }
}
const crcTable = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  let crc = 0xffffffff;
  for (const b of body) crc = crcTable[(crc ^ b) & 0xff] ^ (crc >>> 8);
  const tail = Buffer.alloc(4); tail.writeUInt32BE((crc ^ 0xffffffff) >>> 0);
  return Buffer.concat([len, body, tail]);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(W, 4);
ihdr[8] = 8; ihdr[9] = 2; // 8-bit RGB
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);

const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "entry.png"), png);
console.log(`wrote entry.png ${W}x${W} ${png.length} bytes`);
