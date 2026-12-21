import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(__dirname, "..", "public");

const BOLT_POLY = [
  [36 / 64, 12 / 64],
  [19 / 64, 36 / 64],
  [31 / 64, 36 / 64],
  [28 / 64, 52 / 64],
  [45 / 64, 28 / 64],
  [33 / 64, 28 / 64],
];

const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function pointInPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    const intersect =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function samplePixel(u, v) {
  // Rounded square matching rx=14 on 64x64 viewBox
  const half = 29.5 / 64;
  const radius = 14 / 64;
  const dx = Math.max(Math.abs(u - 0.5) - (half - radius), 0);
  const dy = Math.max(Math.abs(v - 0.5) - (half - radius), 0);
  if (Math.hypot(dx, dy) > radius) {
    return [0, 0, 0, 0];
  }
  if (pointInPoly(u, v, BOLT_POLY)) {
    return [255, 255, 255, 255];
  }
  // Linear gradient from #3B82F6 (59,130,246) to #1D4ED8 (29,78,216)
  const t = Math.min(1, Math.max(0, (u + v) / 2));
  const r = Math.round(59 + (29 - 59) * t);
  const g = Math.round(130 + (78 - 130) * t);
  const b = Math.round(246 + (216 - 246) * t);
  return [r, g, b, 255];
}

function renderPng(size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const samples = [0.25, 0.75];

  for (let y = 0; y < size; y++) {
    const rowOffset = y * (size * 4 + 1);
    raw[rowOffset] = 0; // filter: None
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (const sy of samples) {
        for (const sx of samples) {
          const [sr, sg, sb, sa] = samplePixel((x + sx) / size, (y + sy) / size);
          r += sr * (sa / 255);
          g += sg * (sa / 255);
          b += sb * (sa / 255);
          a += sa;
        }
      }
      const alpha = Math.round(a / 4);
      const px = rowOffset + 1 + x * 4;
      if (alpha > 0) {
        const scale = 255 / (a / 4);
        raw[px] = Math.min(255, Math.round((r / 4) * scale));
        raw[px + 1] = Math.min(255, Math.round((g / 4) * scale));
        raw[px + 2] = Math.min(255, Math.round((b / 4) * scale));
      }
      raw[px + 3] = alpha;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA

  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function wrapIco(pngBuf, size) {
  const header = Buffer.alloc(22);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2); // ICO
  header.writeUInt16LE(1, 4); // 1 image
  header[6] = size >= 256 ? 0 : size;
  header[7] = size >= 256 ? 0 : size;
  header[8] = 0;
  header[9] = 0;
  header.writeUInt16LE(1, 10); // color planes
  header.writeUInt16LE(32, 12); // bpp
  header.writeUInt32LE(pngBuf.length, 14);
  header.writeUInt32LE(22, 18); // offset
  return Buffer.concat([header, pngBuf]);
}

fs.mkdirSync(publicDir, { recursive: true });
const png32 = renderPng(32);
const png180 = renderPng(180);

fs.writeFileSync(path.join(publicDir, "favicon-32.png"), png32);
fs.writeFileSync(path.join(publicDir, "apple-touch-icon.png"), png180);
fs.writeFileSync(path.join(publicDir, "favicon.ico"), wrapIco(png32, 32));
console.log("Generated favicon-32.png, apple-touch-icon.png, and favicon.ico");
