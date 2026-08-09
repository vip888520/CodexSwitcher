'use strict';
// 生成应用图标 build/icon.png（256x256，纯 Node 实现，无第三方依赖）
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const W = 256, H = 256;
const px = new Uint8Array(W * H * 4);

function blend(x, y, r, g, b, a) {
  if (x < 0 || y < 0 || x >= W || y >= H || a <= 0) return;
  const i = (y * W + x) * 4;
  const sa = a / 255;
  const da = px[i + 3] / 255;
  const oa = sa + da * (1 - sa);
  if (oa <= 0) return;
  px[i] = Math.round((r * sa + px[i] * da * (1 - sa)) / oa);
  px[i + 1] = Math.round((g * sa + px[i + 1] * da * (1 - sa)) / oa);
  px[i + 2] = Math.round((b * sa + px[i + 2] * da * (1 - sa)) / oa);
  px[i + 3] = Math.round(oa * 255);
}

function fillCircle(cx, cy, r, color) {
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d <= r) blend(x, y, color[0], color[1], color[2], d > r - 1.5 ? 255 * (r - d) / 1.5 : 255);
    }
  }
}

function fillRect(x0, y0, x1, y1, color, a = 255) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) blend(x, y, color[0], color[1], color[2], a);
}

function roundedRect(x0, y0, x1, y1, rad, color) {
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      let inside = true;
      if (x < x0 + rad && y < y0 + rad) inside = Math.hypot(x - (x0 + rad), y - (y0 + rad)) <= rad;
      else if (x > x1 - rad && y < y0 + rad) inside = Math.hypot(x - (x1 - rad), y - (y0 + rad)) <= rad;
      else if (x < x0 + rad && y > y1 - rad) inside = Math.hypot(x - (x0 + rad), y - (y1 - rad)) <= rad;
      else if (x > x1 - rad && y > y1 - rad) inside = Math.hypot(x - (x1 - rad), y - (y1 - rad)) <= rad;
      else inside = !(x < x0 || x > x1 || y < y0 || y > y1);
      if (inside) blend(x, y, color[0], color[1], color[2], 255);
    }
  }
}

// 背景：深色圆角方块 + 渐变叠加
roundedRect(8, 8, W - 9, H - 9, 56, [19, 23, 34]);
for (let y = 8; y < H - 8; y++) {
  const t = (y - 8) / (H - 16);
  const r = Math.round(38 + t * 10), g = Math.round(44 + t * 6), b = Math.round(64 + t * 20);
  for (let x = 8; x < W - 8; x++) blend(x, y, r, g, b, 40);
}
// 描边
roundedRect(12, 12, W - 13, H - 13, 52, [91, 140, 255]);

// 龙虾主体
fillCircle(128, 138, 52, [255, 122, 61]);
fillCircle(128, 152, 40, [255, 102, 40]);
// 钳子
fillCircle(78, 128, 20, [255, 92, 31]);
fillCircle(178, 128, 20, [255, 92, 31]);
fillCircle(70, 138, 12, [255, 140, 60]);
fillCircle(186, 138, 12, [255, 140, 60]);
// 眼睛
fillCircle(112, 122, 10, [255, 255, 255]);
fillCircle(144, 122, 10, [255, 255, 255]);
fillCircle(113, 123, 5, [20, 24, 34]);
fillCircle(145, 123, 5, [20, 24, 34]);
// 嘴巴
fillRect(118, 146, 138, 150, [150, 45, 20]);
// 触须
for (let i = 0; i < 6; i++) {
  const a = -0.5 + i * 0.2;
  const cx0 = 128 + Math.cos(a) * 0, cy0 = 88;
  const cx1 = 128 + Math.cos(a) * 34, cy1 = 62 + Math.sin(a) * 10;
  const steps = 12;
  for (let s = 0; s < steps; s++) {
    const t0 = s / steps, t1 = (s + 1) / steps;
    const x = cx0 + (cx1 - cx0) * t0, y = cy0 + (cy1 - cy0) * t0;
    fillCircle(Math.round(x), Math.round(y), 2.2, [255, 190, 120]);
  }
}

// PNG 编码
function crc32(buf) {
  let c, table = crc32.table;
  if (!table) {
    table = crc32.table = new Int32Array(256);
    for (let n = 0; n < 256; n++) {
      c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c;
    }
  }
  c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = table[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([t, data])));
  return Buffer.concat([len, t, data, crc]);
}
function encodePNG(w, h, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8bit RGBA
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    Buffer.from(rgba.buffer, y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

const out = path.join(__dirname, '..', 'build', 'icon.png');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, encodePNG(W, H, Buffer.from(px.buffer)));
console.log('icon written:', out, fs.statSync(out).size, 'bytes');
