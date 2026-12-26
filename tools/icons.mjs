// Custom minimalist oven-dial & dual heat-wave icon generator (pure Node, zero deps).
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const input = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(input));
  return Buffer.concat([len, input, crc]);
}

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function lerpColor(bg, fg, t) {
  const a = clamp(t, 0, 1);
  return [
    Math.round(bg[0] + (fg[0] - bg[0]) * a),
    Math.round(bg[1] + (fg[1] - bg[1]) * a),
    Math.round(bg[2] + (fg[2] - bg[2]) * a)
  ];
}

function sdRoundedBox(px, py, bx, by, r) {
  const qx = Math.abs(px) - bx + r;
  const qy = Math.abs(py) - by + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

function sdSegment(px, py, ax, ay, bx, by) {
  const pax = px - ax, pay = py - ay;
  const bax = bx - ax, bay = by - ay;
  const h = clamp((pax * bax + pay * bay) / (bax * bax + bay * bay), 0, 1);
  return Math.hypot(pax - bax * h, pay - bay * h);
}

const bg = [0xb8, 0x4d, 0x27];      // toasted terracotta
const fg = [0xf6, 0xf3, 0xed];      // warm ceramic
const accent = [0xee, 0xc3, 0xa8];  // soft highlight

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const stride = n * 3 + 1;
  const raw = Buffer.alloc(stride * n);
  const aa = 1.4 / n;

  for (let y = 0; y < n; y++) {
    raw[y * stride] = 0;
    const ny = (y + 0.5) / n - 0.5;
    for (let x = 0; x < n; x++) {
      const nx = (x + 0.5) / n - 0.5;

      // Outer oven frame (clean rounded rectangle stroke)
      const frameDist = Math.abs(sdRoundedBox(nx, ny, 0.29, 0.24, 0.065)) - 0.032;
      // Top control bar line
      const barDist = sdSegment(nx, ny, -0.26, -0.105, 0.26, -0.105) - 0.022;
      // Two subtle dial dots on control bar
      const dot1 = Math.hypot(nx + 0.145, ny + 0.175) - 0.024;
      const dot2 = Math.hypot(nx - 0.145, ny + 0.175) - 0.024;
      // Center dial knob pill on control bar
      const knob = sdRoundedBox(nx, ny + 0.175, 0.055, 0.019, 0.019);

      // Inside chamber: crisp temperature ring + heat wave arc
      const cy = 0.065;
      const r = Math.hypot(nx, ny - cy);
      const ring = Math.abs(r - 0.102) - 0.024;
      // Cut small gap at bottom of ring for open thermostat feel
      const inGap = ny > cy + 0.06 && Math.abs(nx) < 0.055;
      const dialRing = inGap ? 1 : ring;
      // Rising heat wave center tick (needle)
      const needle = sdSegment(nx, ny, 0, cy + 0.01, 0.052, cy - 0.058) - 0.019;
      const centerDot = Math.hypot(nx, ny - cy - 0.004) - 0.022;

      const mainSd = Math.min(frameDist, barDist, dot1, dot2, knob, dialRing, needle, centerDot);
      const mainAlpha = clamp(0.5 - mainSd / aa, 0, 1);

      // Subtle ceramic glow band along bottom heat element
      const glowSd = sdSegment(nx, ny, -0.16, 0.2, 0.16, 0.2) - 0.012;
      const glowAlpha = clamp(0.5 - glowSd / aa, 0, 1) * 0.65;

      let color = lerpColor(bg, accent, glowAlpha);
      color = lerpColor(color, fg, mainAlpha);

      const off = y * stride + 1 + x * 3;
      raw[off] = color[0];
      raw[off + 1] = color[1];
      raw[off + 2] = color[2];
    }
  }

  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([
      (() => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b; })(),
      (() => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b; })(),
      Buffer.from([8, 2, 0, 0, 0])
    ])),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync(`icons/app-${n}.png`, png);
}
