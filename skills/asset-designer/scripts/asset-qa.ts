#!/usr/bin/env bun
/**
 * Zero-dependency, provider-agnostic deterministic RGBA cleanup, alpha bounds
 * inspection, and WCAG 2.1 pixel-contrast auditing for PNG assets.
 *
 * Adapted algorithms (`boxSum2d` despeckling, RGB bleed fill, border-anchor
 * bounds, and multi-metric WCAG 2.1 pixel-contrast auditing) derive from:
 *   google-gemini/demolab
 *   skills/nano-banana-parallax/scripts/layer_pipeline.mjs
 *   Commit: 19edd061dae1c4d792928177b7b8a16f0de8e7b6
 *   Copyright 2026 Google LLC
 *   Licensed under the Apache License, Version 2.0 (see ../THIRD-PARTY-NOTICES).
 *
 * Mahiro-local modifications:
 *   - Rewritten in strict TypeScript using only Bun/Node built-in modules.
 *   - Replaced `@google/genai` and `sharp` with a pure-TS PNG codec and optional
 *     `cwebp -exact` export; no image generation or provider coupling.
 *   - Preserves native source dimensions (no forced 4K resize) and refuses
 *     in-place overwrites of `--src`.
 *   - Defaults `--bleed` to auto median RGB of visible pixels.
 *   - Adds corner alpha, alpha extrema, trimmed bounds, CSS Color 4 space
 *     syntax, and `--json` output.
 *
 * Subcommands: inspect-alpha, clean-rgba, check-contrast
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { deflateSync, inflateSync } from 'node:zlib';

const PNG_SIGNATURE = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const WEIGHT_MAP: Record<string, number> = {
  normal: 400,
  bold: 700,
  bolder: 700,
  lighter: 300,
};
const HEX_RE = /^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const RGB_COMMA_RE =
  /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+%?))?\s*\)$/i;
const RGB_SPACE_RE =
  /^rgba?\(\s*([\d.]+%?)\s+([\d.]+%?)\s+([\d.]+%?)(?:\s*\/\s*([\d.]+%?))?\s*\)$/i;

const LIN_LUT = Float64Array.from({ length: 256 }, (_, i) => {
  const c = i / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  return c >>> 0;
});

export interface DecodedPng {
  width: number;
  height: number;
  /** 8-bit RGBA pixels in row-major order (`width * height * 4` bytes). */
  data: Uint8Array;
}

export interface AlphaBoundsReport {
  path: string;
  width: number;
  height: number;
  transparentPct: number;
  opaquePct: number;
  semiTransparentPct: number;
  alphaMin: number;
  alphaMax: number;
  cornerAlphas: {
    topLeft: number;
    topRight: number;
    bottomLeft: number;
    bottomRight: number;
  };
  trimmedBounds: {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
    width: number;
    height: number;
  } | null;
  anchoredBorders: Array<'left' | 'right' | 'top' | 'bottom'>;
  visibleXSpan: [number, number] | null;
  visibleYSpan: [number, number] | null;
  solidXBand: [number, number] | null;
  solidYBand: [number, number] | null;
}

export interface CleanRgbaOptions {
  bleedRgb?: [number, number, number] | null;
  flipX?: boolean;
  minNeighbors?: number;
  windowRadius?: number;
  splitFlanksOut?: [string, string] | null;
  webpOutPath?: string | null;
  webpQuality?: number;
}

export interface CleanRgbaReport {
  outPath: string;
  width: number;
  height: number;
  bleedRgb: [number, number, number];
  transparentPct: number;
  upperHalfOpenPct: number;
  removedSpecks: number;
  flippedX: boolean;
  splitFlanksOut: [string, string] | null;
  webpOutPath: string | null;
}

export interface ContrastRegion {
  label?: string;
  color: string;
  fontSize?: number | string;
  fontWeight?: number | string;
  minRatio?: number | string;
  allowBusyBg?: boolean;
  x0?: number | string;
  y0?: number | string;
  x1?: number | string;
  y1?: number | string;
  x?: number | string;
  y?: number | string;
  w?: number | string;
  h?: number | string;
}

export interface ContrastRegionResult {
  label: string;
  passed: boolean;
  fontSize: number;
  fontWeight: number;
  box: [number, number, number, number];
  reqRatio: number;
  medRatio: number;
  worstCellMed: number;
  worstP15: number;
  lastLineMed: number;
  lastLineP20: number;
  bgStd: number;
  medBgRgb: [number, number, number];
  reasons: string[];
}

export interface ContrastAuditReport {
  image: string;
  width: number;
  height: number;
  passed: boolean;
  results: ContrastRegionResult[];
}

const rgbLuma = (r: number, g: number, b: number): number =>
  0.2126 * LIN_LUT[r]! + 0.7152 * LIN_LUT[g]! + 0.0722 * LIN_LUT[b]!;

const wcagRatio = (l1: number, l2: number): number =>
  (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);

export function parseNum(
  raw: unknown,
  label: string,
  lo = -Infinity,
  hi = Infinity,
  gt = false,
): number {
  const s = String(raw ?? '').trim();
  const n = s ? Number(s) : Number.NaN;
  if (!Number.isFinite(n) || (gt ? n <= lo : n < lo) || n > hi) {
    throw new Error(`Invalid ${label}: "${String(raw)}".`);
  }
  return n;
}

function parseRgbChannel(raw: string, context: string): number {
  const trimmed = raw.trim();
  if (trimmed.endsWith('%')) {
    const pct = parseNum(trimmed.slice(0, -1), `RGB percentage in "${context}"`, 0, 100);
    return Math.round((pct / 100) * 255);
  }
  return Math.round(parseNum(trimmed, `RGB channel in "${context}"`, 0, 255));
}

function parseAlpha(raw: string | undefined, context: string): number {
  if (raw === undefined) return 1;
  const trimmed = raw.trim();
  if (trimmed.endsWith('%')) {
    return parseNum(trimmed.slice(0, -1), `alpha percentage in "${context}"`, 0, 100) / 100;
  }
  return parseNum(trimmed, `alpha in "${context}"`, 0, 1);
}

/** Parse `#hex`, comma-separated `rgb()/rgba()`, or CSS Color 4 space-separated `rgb()`. */
export function parseCssColor(raw: unknown): [number, number, number, number] {
  const text = String(raw ?? '').trim();
  const hexM = HEX_RE.exec(text);
  if (hexM) {
    let h = hexM[1]!;
    if (h.length <= 4) h = h.replace(/(.)/g, '$1$1');
    return [
      Number.parseInt(h.slice(0, 2), 16),
      Number.parseInt(h.slice(2, 4), 16),
      Number.parseInt(h.slice(4, 6), 16),
      h.length === 8 ? Number.parseInt(h.slice(6, 8), 16) / 255 : 1,
    ];
  }
  const commaM = RGB_COMMA_RE.exec(text);
  if (commaM) {
    return [
      parseRgbChannel(commaM[1]!, text),
      parseRgbChannel(commaM[2]!, text),
      parseRgbChannel(commaM[3]!, text),
      parseAlpha(commaM[4], text),
    ];
  }
  const spaceM = RGB_SPACE_RE.exec(text);
  if (spaceM) {
    return [
      parseRgbChannel(spaceM[1]!, text),
      parseRgbChannel(spaceM[2]!, text),
      parseRgbChannel(spaceM[3]!, text),
      parseAlpha(spaceM[4], text),
    ];
  }
  throw new Error(`Unsupported color format: ${JSON.stringify(raw)}`);
}

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type: string, payload: Uint8Array): Buffer {
  const out = Buffer.allocUnsafe(12 + payload.length);
  out.writeUInt32BE(payload.length, 0);
  out.write(type, 4, 4, 'ascii');
  out.set(payload, 8);
  const crc = crc32(out.subarray(4, 8 + payload.length));
  out.writeUInt32BE(crc, 8 + payload.length);
  return out;
}

function paethPredictor(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function unfilterScanlines(
  raw: Uint8Array,
  width: number,
  height: number,
  bpp: number,
  rowBytes: number,
): Uint8Array {
  const stride = rowBytes + 1;
  if (raw.length < stride * height) {
    throw new Error(`Truncated PNG image data: expected ${stride * height} bytes, got ${raw.length}.`);
  }
  const out = new Uint8Array(rowBytes * height);
  for (let y = 0; y < height; y++) {
    const srcOff = y * stride;
    const filter = raw[srcOff]!;
    const dstOff = y * rowBytes;
    const prevOff = dstOff - rowBytes;

    for (let x = 0; x < rowBytes; x++) {
      const byte = raw[srcOff + 1 + x]!;
      const left = x >= bpp ? out[dstOff + x - bpp]! : 0;
      const up = y > 0 ? out[prevOff + x]! : 0;
      const upLeft = y > 0 && x >= bpp ? out[prevOff + x - bpp]! : 0;

      let value: number;
      if (filter === 0) {
        value = byte;
      } else if (filter === 1) {
        value = byte + left;
      } else if (filter === 2) {
        value = byte + up;
      } else if (filter === 3) {
        value = byte + ((left + up) >> 1);
      } else if (filter === 4) {
        value = byte + paethPredictor(left, up, upLeft);
      } else {
        throw new Error(`Unsupported PNG filter type: ${filter} at row ${y}.`);
      }
      out[dstOff + x] = value & 0xff;
    }
  }
  return out;
}

function readPackedSample(row: Uint8Array, x: number, bitDepth: number): number {
  if (bitDepth === 8) return row[x]!;
  if (bitDepth === 16) return row[x * 2]!;
  const pixelsPerByte = 8 / bitDepth;
  const byteIndex = Math.floor(x / pixelsPerByte);
  const shift = (pixelsPerByte - 1 - (x % pixelsPerByte)) * bitDepth;
  const mask = (1 << bitDepth) - 1;
  return (row[byteIndex]! >> shift) & mask;
}

function scaleGrayToByte(sample: number, bitDepth: number): number {
  if (bitDepth === 8 || bitDepth === 16) return sample;
  const maxVal = (1 << bitDepth) - 1;
  return Math.round((sample * 255) / maxVal);
}

/** Decode a standard non-interlaced PNG buffer into 8-bit RGBA pixels. */
export function decodePng(bytes: Uint8Array): DecodedPng {
  if (bytes.length < 8) {
    throw new Error('Invalid PNG: file is shorter than the 8-byte PNG signature.');
  }
  for (let i = 0; i < 8; i++) {
    if (bytes[i] !== PNG_SIGNATURE[i]) {
      throw new Error('Invalid PNG: signature mismatch (only PNG inputs are supported without external codecs).');
    }
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let sawIhdr = false;
  let sawIend = false;
  let plte: Uint8Array | null = null;
  let trns: Uint8Array | null = null;
  const idatChunks: Uint8Array[] = [];

  while (offset < bytes.length) {
    if (offset + 12 > bytes.length) {
      throw new Error('Invalid PNG: truncated chunk header.');
    }
    const length = view.getUint32(offset, false);
    const type = String.fromCharCode(
      bytes[offset + 4]!,
      bytes[offset + 5]!,
      bytes[offset + 6]!,
      bytes[offset + 7]!,
    );
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (dataEnd + 4 > bytes.length) {
      throw new Error(`Invalid PNG: truncated "${type}" chunk.`);
    }
    const chunk = bytes.subarray(dataStart, dataEnd);
    offset = dataEnd + 4;

    if (type === 'IHDR') {
      if (sawIhdr || length !== 13) {
        throw new Error('Invalid PNG: malformed or duplicate IHDR chunk.');
      }
      width = view.getUint32(dataStart, false);
      height = view.getUint32(dataStart + 4, false);
      bitDepth = bytes[dataStart + 8]!;
      colorType = bytes[dataStart + 9]!;
      const compression = bytes[dataStart + 10]!;
      const filter = bytes[dataStart + 11]!;
      const interlace = bytes[dataStart + 12]!;

      if (width <= 0 || height <= 0) {
        throw new Error(`Invalid PNG dimensions: ${width}x${height}.`);
      }
      if (compression !== 0) {
        throw new Error(`Unsupported PNG compression method: ${compression}.`);
      }
      if (filter !== 0) {
        throw new Error(`Unsupported PNG filter method: ${filter}.`);
      }
      if (interlace !== 0) {
        throw new Error('Interlaced PNGs (Adam7) are not supported; re-export as non-interlaced PNG.');
      }
      sawIhdr = true;
    } else if (!sawIhdr) {
      throw new Error(`Invalid PNG: "${type}" appeared before IHDR.`);
    } else if (type === 'PLTE') {
      if (length === 0 || length % 3 !== 0) {
        throw new Error('Invalid PNG: malformed PLTE chunk length.');
      }
      plte = chunk;
    } else if (type === 'tRNS') {
      trns = chunk;
    } else if (type === 'IDAT') {
      idatChunks.push(chunk);
    } else if (type === 'IEND') {
      sawIend = true;
      break;
    }
  }

  if (!sawIhdr || !sawIend || idatChunks.length === 0) {
    throw new Error('Invalid PNG: missing required IHDR, IDAT, or IEND chunk.');
  }

  const validDepths: Record<number, number[]> = {
    0: [1, 2, 4, 8, 16],
    2: [8, 16],
    3: [1, 2, 4, 8],
    4: [8, 16],
    6: [8, 16],
  };
  const allowed = validDepths[colorType];
  if (!allowed || !allowed.includes(bitDepth)) {
    throw new Error(`Unsupported PNG colorType=${colorType} with bitDepth=${bitDepth}.`);
  }
  if (colorType === 3 && !plte) {
    throw new Error('Invalid PNG: indexed colorType=3 is missing a PLTE chunk.');
  }

  const channelsByType: Record<number, number> = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
  const bitsPerPixel = channelsByType[colorType]! * bitDepth;
  const bpp = Math.max(1, Math.ceil(bitsPerPixel / 8));
  const rowBytes = Math.ceil((width * bitsPerPixel) / 8);

  const totalIdat = idatChunks.reduce((sum, c) => sum + c.length, 0);
  const compressed = new Uint8Array(totalIdat);
  let pos = 0;
  for (const chunk of idatChunks) {
    compressed.set(chunk, pos);
    pos += chunk.length;
  }

  const inflated = inflateSync(compressed);
  const raw = unfilterScanlines(inflated, width, height, bpp, rowBytes);
  const rgba = new Uint8Array(width * height * 4);

  const hasGrayTrns = colorType === 0 && trns !== null && trns.length >= 2;
  const trnsGray = hasGrayTrns ? (trns![0]! << 8) | trns![1]! : -1;

  const hasRgbTrns = colorType === 2 && trns !== null && trns.length >= 6;
  const trnsR = hasRgbTrns ? (trns![0]! << 8) | trns![1]! : -1;
  const trnsG = hasRgbTrns ? (trns![2]! << 8) | trns![3]! : -1;
  const trnsB = hasRgbTrns ? (trns![4]! << 8) | trns![5]! : -1;

  for (let y = 0; y < height; y++) {
    const row = raw.subarray(y * rowBytes, (y + 1) * rowBytes);
    for (let x = 0; x < width; x++) {
      const dst = (y * width + x) * 4;
      if (colorType === 6) {
        if (bitDepth === 8) {
          const i = x * 4;
          rgba[dst] = row[i]!;
          rgba[dst + 1] = row[i + 1]!;
          rgba[dst + 2] = row[i + 2]!;
          rgba[dst + 3] = row[i + 3]!;
        } else {
          const i = x * 8;
          rgba[dst] = row[i]!;
          rgba[dst + 1] = row[i + 2]!;
          rgba[dst + 2] = row[i + 4]!;
          rgba[dst + 3] = row[i + 6]!;
        }
      } else if (colorType === 2) {
        if (bitDepth === 8) {
          const i = x * 3;
          const r = row[i]!;
          const g = row[i + 1]!;
          const b = row[i + 2]!;
          rgba[dst] = r;
          rgba[dst + 1] = g;
          rgba[dst + 2] = b;
          rgba[dst + 3] = hasRgbTrns && r === trnsR && g === trnsG && b === trnsB ? 0 : 255;
        } else {
          const i = x * 6;
          const r16 = (row[i]! << 8) | row[i + 1]!;
          const g16 = (row[i + 2]! << 8) | row[i + 3]!;
          const b16 = (row[i + 4]! << 8) | row[i + 5]!;
          rgba[dst] = row[i]!;
          rgba[dst + 1] = row[i + 2]!;
          rgba[dst + 2] = row[i + 4]!;
          rgba[dst + 3] = hasRgbTrns && r16 === trnsR && g16 === trnsG && b16 === trnsB ? 0 : 255;
        }
      } else if (colorType === 4) {
        if (bitDepth === 8) {
          const i = x * 2;
          const g = row[i]!;
          rgba[dst] = g;
          rgba[dst + 1] = g;
          rgba[dst + 2] = g;
          rgba[dst + 3] = row[i + 1]!;
        } else {
          const i = x * 4;
          const g = row[i]!;
          rgba[dst] = g;
          rgba[dst + 1] = g;
          rgba[dst + 2] = g;
          rgba[dst + 3] = row[i + 2]!;
        }
      } else if (colorType === 0) {
        const sampleRaw = bitDepth === 16 ? (row[x * 2]! << 8) | row[x * 2 + 1]! : readPackedSample(row, x, bitDepth);
        const gray = scaleGrayToByte(readPackedSample(row, x, bitDepth), bitDepth);
        rgba[dst] = gray;
        rgba[dst + 1] = gray;
        rgba[dst + 2] = gray;
        rgba[dst + 3] = hasGrayTrns && sampleRaw === trnsGray ? 0 : 255;
      } else {
        const idx = readPackedSample(row, x, bitDepth);
        if (idx * 3 + 2 >= plte!.length) {
          throw new Error(`Invalid PNG: palette index ${idx} exceeds PLTE length.`);
        }
        rgba[dst] = plte![idx * 3]!;
        rgba[dst + 1] = plte![idx * 3 + 1]!;
        rgba[dst + 2] = plte![idx * 3 + 2]!;
        rgba[dst + 3] = trns && idx < trns.length ? trns[idx]! : 255;
      }
    }
  }

  return { width, height, data: rgba };
}

/** Encode an 8-bit RGBA buffer as a PNG preserving exact RGB channels where alpha is 0. */
export function encodePngRgba(rgba: Uint8Array, width: number, height: number): Buffer {
  if (width <= 0 || height <= 0) {
    throw new Error(`Invalid PNG dimensions for encoding: ${width}x${height}.`);
  }
  const expected = width * height * 4;
  if (rgba.length !== expected) {
    throw new Error(`RGBA buffer size mismatch: expected ${expected}, got ${rgba.length}.`);
  }

  const rowBytes = width * 4;
  const raw = Buffer.allocUnsafe((rowBytes + 1) * height);
  for (let y = 0; y < height; y++) {
    const dst = y * (rowBytes + 1);
    raw[dst] = 0;
    raw.set(rgba.subarray(y * rowBytes, (y + 1) * rowBytes), dst + 1);
  }

  const ihdr = Buffer.allocUnsafe(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const idat = deflateSync(raw);
  return Buffer.concat([
    PNG_SIGNATURE,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', idat),
    makeChunk('IEND', new Uint8Array(0)),
  ]);
}

/** O(W*H) 2D summed-area box count over a binary mask (`(2*radius + 1)^2` window). */
export function boxSum2d(
  mask: Uint8Array,
  width: number,
  height: number,
  radius: number,
): Int32Array {
  const pad = radius + 1;
  const pw = width + 2 * radius + 1;
  const csum = new Int32Array(pw * (height + 2 * radius + 1));

  for (let y = 0; y < height; y++) {
    let rowSum = 0;
    const dst = (y + pad) * pw;
    const prev = dst - pw;
    for (let x = 0; x < width; x++) {
      rowSum += mask[y * width + x]!;
      csum[dst + x + pad] = csum[prev + x + pad]! + rowSum;
    }
    for (let x = width; x < width + radius; x++) {
      csum[dst + x + pad] = csum[prev + x + pad]! + rowSum;
    }
  }
  for (let y = height; y < height + radius; y++) {
    const dst = (y + pad) * pw;
    csum.copyWithin(dst, dst - pw, dst);
  }

  const win = 2 * radius + 1;
  const out = new Int32Array(width * height);
  for (let y = 0; y < height; y++) {
    const r1 = (y + win) * pw;
    const r0 = y * pw;
    for (let x = 0; x < width; x++) {
      out[y * width + x] =
        csum[r1 + x + win]! - csum[r0 + x + win]! - csum[r1 + x]! + csum[r0 + x]!;
    }
  }
  return out;
}

function realpathSafe(p: string): string {
  const abs = path.resolve(p);
  try {
    return fs.realpathSync(abs);
  } catch {
    const parent = path.dirname(abs);
    if (parent !== abs) {
      try {
        return path.join(fs.realpathSync(parent), path.basename(abs));
      } catch {
        return abs;
      }
    }
    return abs;
  }
}

function roundPct(value: number): number {
  return Number(value.toFixed(2));
}

function percentileSorted(arr: Float64Array | Uint8Array, q: number): number {
  if (arr.length === 0) return 0;
  if (arr.length === 1) return arr[0]!;
  const idx = (q / 100) * (arr.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  return lo === hi ? arr[lo]! : arr[lo]! + (idx - lo) * (arr[hi]! - arr[lo]!);
}

function computeMedianRgb(rgba: Uint8Array, totalPixels: number): [number, number, number] {
  let visibleCount = 0;
  for (let i = 0; i < totalPixels; i++) {
    if (rgba[i * 4 + 3]! > 10) visibleCount++;
  }
  if (visibleCount === 0) return [0, 0, 0];

  const maxSamples = 65_536;
  const step = Math.max(1, Math.floor(visibleCount / maxSamples));
  const rs: number[] = [];
  const gs: number[] = [];
  const bs: number[] = [];
  let seen = 0;

  for (let i = 0; i < totalPixels; i++) {
    const idx = i * 4;
    if (rgba[idx + 3]! <= 10) continue;
    if (seen % step === 0) {
      rs.push(rgba[idx]!);
      gs.push(rgba[idx + 1]!);
      bs.push(rgba[idx + 2]!);
    }
    seen++;
  }

  const mid = rs.length >> 1;
  rs.sort((a, b) => a - b);
  gs.sort((a, b) => a - b);
  bs.sort((a, b) => a - b);
  return [rs[mid]!, gs[mid]!, bs[mid]!];
}

function flipRgbaHorizontal(rgba: Uint8Array, width: number, height: number): Uint8Array {
  const out = new Uint8Array(rgba.length);
  for (let y = 0; y < height; y++) {
    const rowOff = y * width * 4;
    for (let x = 0; x < width; x++) {
      const src = rowOff + (width - 1 - x) * 4;
      const dst = rowOff + x * 4;
      out[dst] = rgba[src]!;
      out[dst + 1] = rgba[src + 1]!;
      out[dst + 2] = rgba[src + 2]!;
      out[dst + 3] = rgba[src + 3]!;
    }
  }
  return out;
}

/** Read-only alpha statistics, corner values, trim bounds, and border-anchor analysis. */
export async function inspectAlphaBounds(srcPath: string): Promise<AlphaBoundsReport> {
  const bytes = await fsp.readFile(srcPath);
  const { width, height, data } = decodePng(bytes);
  const total = width * height;

  const colSolid = new Int32Array(width);
  const rowSolid = new Int32Array(height);
  const colVis = new Int32Array(width);
  const rowVis = new Int32Array(height);

  let zeros = 0;
  let opaque = 0;
  let semi = 0;
  let alphaMin = 255;
  let alphaMax = 0;
  let bL = 0;
  let bR = 0;
  let bT = 0;
  let bB = 0;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const a = data[(y * width + x) * 4 + 3]!;
      if (a < alphaMin) alphaMin = a;
      if (a > alphaMax) alphaMax = a;
      if (a === 0) {
        zeros++;
      } else {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        if (a > 240) {
          opaque++;
          colSolid[x] = colSolid[x]! + 1;
          rowSolid[y] = rowSolid[y]! + 1;
        } else {
          semi++;
        }
      }
      if (a > 20) {
        colVis[x] = colVis[x]! + 1;
        rowVis[y] = rowVis[y]! + 1;
      }
      if (a > 200) {
        if (x < 4) bL++;
        if (x >= width - 4) bR++;
        if (y < 4) bT++;
        if (y >= height - 4) bB++;
      }
    }
  }

  const span = (arr: Int32Array, denom: number, thresh: number): [number, number] | null => {
    let first = -1;
    let last = -1;
    for (let i = 0; i < arr.length; i++) {
      if (arr[i]! / denom > thresh) {
        if (first === -1) first = i;
        last = i;
      }
    }
    if (first === -1) return null;
    return [roundPct((first / arr.length) * 100), roundPct((last / arr.length) * 100)];
  };

  const bw = height * Math.min(4, width);
  const bh = width * Math.min(4, height);
  const anchoredBorders: Array<'left' | 'right' | 'top' | 'bottom'> = [];
  if (bL / bw > 0.06) anchoredBorders.push('left');
  if (bR / bw > 0.06) anchoredBorders.push('right');
  if (bT / bh > 0.06) anchoredBorders.push('top');
  if (bB / bh > 0.06) anchoredBorders.push('bottom');

  const corner = (x: number, y: number): number => data[(y * width + x) * 4 + 3]!;
  return {
    path: srcPath,
    width,
    height,
    transparentPct: roundPct((100 * zeros) / total),
    opaquePct: roundPct((100 * opaque) / total),
    semiTransparentPct: roundPct((100 * semi) / total),
    alphaMin,
    alphaMax,
    cornerAlphas: {
      topLeft: corner(0, 0),
      topRight: corner(width - 1, 0),
      bottomLeft: corner(0, height - 1),
      bottomRight: corner(width - 1, height - 1),
    },
    trimmedBounds:
      maxX >= 0
        ? {
            x0: minX,
            y0: minY,
            x1: maxX + 1,
            y1: maxY + 1,
            width: maxX - minX + 1,
            height: maxY - minY + 1,
          }
        : null,
    anchoredBorders,
    visibleXSpan: span(colVis, height, 0.05),
    visibleYSpan: span(rowVis, width, 0.05),
    solidXBand: span(colSolid, height, 0.85),
    solidYBand: span(rowSolid, width, 0.85),
  };
}

/**
 * Despeckle isolated alpha residue, fill transparent RGB channels with a bleed
 * color, and optionally mirror, split flanks, or export `-exact` WebP via `cwebp`.
 * Preserves native source dimensions and never overwrites `srcPath`.
 */
export async function cleanRgbaLayer(
  srcPath: string,
  outPath: string,
  opts: CleanRgbaOptions = {},
): Promise<CleanRgbaReport> {
  const {
    bleedRgb = null,
    flipX = false,
    minNeighbors = 80,
    windowRadius = 12,
    splitFlanksOut = null,
    webpOutPath = null,
    webpQuality = 88,
  } = opts;

  if (minNeighbors < 0 || !Number.isInteger(minNeighbors)) {
    throw new Error(`Invalid --min-neighbors "${minNeighbors}". Expected a non-negative integer.`);
  }
  if (windowRadius < 0 || !Number.isInteger(windowRadius)) {
    throw new Error(`Invalid --window-radius "${windowRadius}". Expected a non-negative integer.`);
  }
  if (webpQuality < 1 || webpQuality > 100 || !Number.isFinite(webpQuality)) {
    throw new Error(`Invalid --webp-quality "${webpQuality}". Expected a number in 1..100.`);
  }

  const resolvedSrc = realpathSafe(srcPath);
  const targets = [outPath, ...(splitFlanksOut ?? []), ...(webpOutPath ? [webpOutPath] : [])];
  for (const target of targets) {
    if (realpathSafe(target) === resolvedSrc) {
      throw new Error(`Refusing to overwrite source file "${srcPath}". Choose a different output path.`);
    }
  }

  const bytes = await fsp.readFile(srcPath);
  const decoded = decodePng(bytes);
  const { width, height } = decoded;
  const total = width * height;
  const buf = flipX ? flipRgbaHorizontal(decoded.data, width, height) : new Uint8Array(decoded.data);

  let removedSpecks = 0;
  if (minNeighbors > 0) {
    const mask = new Uint8Array(total);
    for (let i = 0; i < total; i++) {
      mask[i] = buf[i * 4 + 3]! > 10 ? 1 : 0;
    }
    const neighbors = boxSum2d(mask, width, height, windowRadius);
    for (let i = 0; i < total; i++) {
      const idx = i * 4;
      if (buf[idx + 3]! > 0 && neighbors[i]! < minNeighbors) {
        buf[idx + 3] = 0;
        removedSpecks++;
      }
    }
  }

  const resolvedBleed: [number, number, number] = bleedRgb ?? computeMedianRgb(buf, total);
  const [br, bg, bb] = resolvedBleed;
  const upperPixels = Math.floor(height / 2) * width;
  let zeroCount = 0;
  let upperZeroCount = 0;

  for (let i = 0; i < total; i++) {
    const idx = i * 4;
    if (buf[idx + 3] === 0) {
      buf[idx] = br;
      buf[idx + 1] = bg;
      buf[idx + 2] = bb;
      zeroCount++;
      if (i < upperPixels) upperZeroCount++;
    }
  }

  const outPng = encodePngRgba(buf, width, height);
  await fsp.mkdir(path.dirname(path.resolve(outPath)), { recursive: true });
  await fsp.writeFile(outPath, outPng);

  if (splitFlanksOut) {
    const mid = Math.floor(width / 2);
    const leftBuf = new Uint8Array(buf);
    const rightBuf = new Uint8Array(buf);
    for (let y = 0; y < height; y++) {
      for (let x = mid; x < width; x++) {
        const i = (y * width + x) * 4;
        leftBuf[i] = br;
        leftBuf[i + 1] = bg;
        leftBuf[i + 2] = bb;
        leftBuf[i + 3] = 0;
      }
      for (let x = 0; x < mid; x++) {
        const i = (y * width + x) * 4;
        rightBuf[i] = br;
        rightBuf[i + 1] = bg;
        rightBuf[i + 2] = bb;
        rightBuf[i + 3] = 0;
      }
    }
    await fsp.mkdir(path.dirname(path.resolve(splitFlanksOut[0])), { recursive: true });
    await fsp.mkdir(path.dirname(path.resolve(splitFlanksOut[1])), { recursive: true });
    await fsp.writeFile(splitFlanksOut[0], encodePngRgba(leftBuf, width, height));
    await fsp.writeFile(splitFlanksOut[1], encodePngRgba(rightBuf, width, height));
  }

  if (webpOutPath) {
    await fsp.mkdir(path.dirname(path.resolve(webpOutPath)), { recursive: true });
    const res = spawnSync(
      'cwebp',
      ['-exact', '-q', String(Math.round(webpQuality)), '-alpha_q', '100', outPath, '-o', webpOutPath],
      { shell: false, timeout: 15_000, encoding: 'utf8' },
    );
    if (res.error) {
      throw new Error(
        `Failed to run "cwebp" for --webp-out (${res.error.message}). Install libwebp or omit --webp-out.`,
      );
    }
    if (res.status !== 0) {
      const detail = (res.stderr || res.stdout || '').trim();
      throw new Error(`cwebp exited with code ${res.status}${detail ? `: ${detail}` : '.'}`);
    }
  }

  return {
    outPath,
    width,
    height,
    bleedRgb: resolvedBleed,
    transparentPct: roundPct((100 * zeroCount) / total),
    upperHalfOpenPct: upperPixels > 0 ? roundPct((100 * upperZeroCount) / upperPixels) : 0,
    removedSpecks,
    flippedX: flipX,
    splitFlanksOut,
    webpOutPath,
  };
}

function resolveBoxPixels(
  region: ContrastRegion,
  imgW: number,
  imgH: number,
): [number, number, number, number] {
  const isNorm = (vals: number[]): boolean => Math.max(...vals.map(Math.abs)) <= 1.05;
  let x0: number;
  let y0: number;
  let x1: number;
  let y1: number;

  if (
    region.x0 !== undefined &&
    region.y0 !== undefined &&
    region.x1 !== undefined &&
    region.y1 !== undefined
  ) {
    x0 = parseNum(region.x0, 'x0');
    y0 = parseNum(region.y0, 'y0');
    x1 = parseNum(region.x1, 'x1');
    y1 = parseNum(region.y1, 'y1');
    if (isNorm([x0, y0, x1, y1])) {
      x0 *= imgW;
      x1 *= imgW;
      y0 *= imgH;
      y1 *= imgH;
    }
  } else {
    let x = parseNum(region.x, 'x');
    let y = parseNum(region.y, 'y');
    let w = parseNum(region.w, 'w');
    let h = parseNum(region.h, 'h');
    if (isNorm([x, y, w, h])) {
      x *= imgW;
      w *= imgW;
      y *= imgH;
      h *= imgH;
    }
    x0 = x;
    y0 = y;
    x1 = x + w;
    y1 = y + h;
  }

  const ix0 = Math.max(0, Math.min(imgW - 2, Math.round(x0)));
  const iy0 = Math.max(0, Math.min(imgH - 2, Math.round(y0)));
  return [
    ix0,
    iy0,
    Math.max(ix0 + 2, Math.min(imgW, Math.round(x1))),
    Math.max(iy0 + 2, Math.min(imgH, Math.round(y1))),
  ];
}

function patchBgStats(
  rgba: Uint8Array,
  imgW: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  fgRgb: [number, number, number],
  fgAlpha: number,
  fgLuma: number,
): { ratios: Float64Array; std: number; medBgRgb: [number, number, number] } {
  const [fr, fg, fb] = fgRgb;
  const threshSq = 38 * 38;
  const w = x1 - x0;
  const total = (y1 - y0) * w;
  const translucent = fgAlpha < 0.999;

  // Estimate rendered glyph RGB over median background so translucent text strokes are masked.
  let mr = fr;
  let mg = fg;
  let mb = fb;
  if (translucent && total > 0) {
    const step = Math.max(1, Math.floor(total / 256));
    const sr: number[] = [];
    const sg: number[] = [];
    const sb: number[] = [];
    for (let p = 0; p < total; p += step) {
      const i = ((y0 + Math.floor(p / w)) * imgW + x0 + (p % w)) * 4;
      sr.push(rgba[i]!);
      sg.push(rgba[i + 1]!);
      sb.push(rgba[i + 2]!);
    }
    const med = (a: number[]): number => {
      a.sort((x, y) => x - y);
      return a[a.length >> 1]!;
    };
    mr = fgAlpha * fr + (1 - fgAlpha) * med(sr);
    mg = fgAlpha * fg + (1 - fgAlpha) * med(sg);
    mb = fgAlpha * fb + (1 - fgAlpha) * med(sb);
  }

  let bgCount = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * imgW + x) * 4;
      const dr = rgba[i]! - mr;
      const dg = rgba[i + 1]! - mg;
      const db = rgba[i + 2]! - mb;
      if (dr * dr + dg * dg + db * db > threshSq) bgCount++;
    }
  }

  const useAll = bgCount < Math.max(20, Math.floor(0.45 * total));
  const count = useAll ? total : bgCount;
  const ratios = new Float64Array(count);
  const lumas = new Float64Array(count);
  const rs = new Uint8Array(count);
  const gs = new Uint8Array(count);
  const bs = new Uint8Array(count);

  let k = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * imgW + x) * 4;
      const r = rgba[i]!;
      const g = rgba[i + 1]!;
      const b = rgba[i + 2]!;
      const dr = r - mr;
      const dg = g - mg;
      const db = b - mb;
      if (!useAll && dr * dr + dg * dg + db * db <= threshSq) continue;
      const bgLuma = rgbLuma(r, g, b);
      const effFgLuma = translucent
        ? rgbLuma(
            Math.round(fgAlpha * fr + (1 - fgAlpha) * r),
            Math.round(fgAlpha * fg + (1 - fgAlpha) * g),
            Math.round(fgAlpha * fb + (1 - fgAlpha) * b),
          )
        : fgLuma;
      lumas[k] = bgLuma;
      ratios[k] = wcagRatio(effFgLuma, bgLuma);
      rs[k] = r;
      gs[k] = g;
      bs[k] = b;
      k++;
    }
  }

  ratios.sort();
  rs.sort();
  gs.sort();
  bs.sort();

  let sum = 0;
  for (let i = 0; i < count; i++) sum += lumas[i]!;
  const mean = count > 0 ? sum / count : 0;
  let sq = 0;
  for (let i = 0; i < count; i++) sq += (lumas[i]! - mean) ** 2;

  return {
    ratios,
    std: count > 0 ? Math.sqrt(sq / count) : 0,
    medBgRgb: [
      Math.round(percentileSorted(rs, 50)),
      Math.round(percentileSorted(gs, 50)),
      Math.round(percentileSorted(bs, 50)),
    ],
  };
}

/** Audit WCAG 2.1 pixel contrast behind text bounding boxes on a rendered PNG. */
export async function checkPixelContrast(
  imagePath: string,
  regions: ContrastRegion[],
  opts: {
    minRatioOverride?: number | string | null;
    worstFactor?: number;
    maxLumaStd?: number | string;
    allowBusyBg?: boolean;
  } = {},
): Promise<ContrastAuditReport> {
  const minRatioOverride =
    opts.minRatioOverride !== null && opts.minRatioOverride !== undefined
      ? parseNum(opts.minRatioOverride, '--min-ratio', 0, Infinity, true)
      : null;
  const worstFactor = opts.worstFactor ?? 0.85;
  const maxLumaStd = parseNum(opts.maxLumaStd ?? 0.2, '--max-luma-std', 0, 1);
  const allowBusyBg = Boolean(opts.allowBusyBg);

  const bytes = await fsp.readFile(imagePath);
  const { width: imgW, height: imgH, data } = decodePng(bytes);

  let allPassed = true;
  const results: ContrastRegionResult[] = [];

  for (const region of regions) {
    const label = String(region.label || 'text');
    const [fr, fg, fb, fgAlpha] = parseCssColor(region.color);
    const fgRgb: [number, number, number] = [fr, fg, fb];
    const fontSize =
      region.fontSize !== null && region.fontSize !== undefined && region.fontSize !== ''
        ? parseNum(String(region.fontSize).trim().replace(/px$/i, ''), 'fontSize', 0, Infinity, true)
        : 16;
    const rawW = String(region.fontWeight ?? 400).trim().toLowerCase();
    const fontWeight = Object.hasOwn(WEIGHT_MAP, rawW)
      ? WEIGHT_MAP[rawW]!
      : Math.round(parseNum(rawW, 'fontWeight', 1, 1000));
    const isLarge = fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700);
    const reqRatio =
      minRatioOverride ??
      (region.minRatio !== null && region.minRatio !== undefined
        ? parseNum(region.minRatio, `${label}.minRatio`, 0, Infinity, true)
        : isLarge
          ? 3.0
          : 4.5);
    const reqWorst = reqRatio * worstFactor;

    const [x0, y0, x1, y1] = resolveBoxPixels(region, imgW, imgH);
    const fgLuma = rgbLuma(fr, fg, fb);
    const main = patchBgStats(data, imgW, x0, y0, x1, y1, fgRgb, fgAlpha, fgLuma);
    const medRatio = percentileSorted(main.ratios, 50);
    const worstP15 = percentileSorted(main.ratios, 15);
    const bgStd = main.std;

    const boxW = x1 - x0;
    const boxH = y1 - y0;
    const botY0 = Math.max(y0, Math.min(y1 - 2, y0 + Math.round(boxH * 0.7)));
    const bot = patchBgStats(data, imgW, x0, botY0, x1, y1, fgRgb, fgAlpha, fgLuma);
    const lastLineMed = percentileSorted(bot.ratios, 50);
    const lastLineP20 = percentileSorted(bot.ratios, 20);

    let worstCellMed = medRatio;
    if (boxW >= 30 && boxH >= 16) {
      const cols = boxW >= 90 ? 3 : 2;
      for (let r = 0; r < 2; r++) {
        const cy0 = y0 + Math.round((boxH * r) / 2);
        const cy1 = y0 + Math.round((boxH * (r + 1)) / 2);
        for (let c = 0; c < cols; c++) {
          const cx0 = x0 + Math.round((boxW * c) / cols);
          const cx1 = x0 + Math.round((boxW * (c + 1)) / cols);
          if (cx1 > cx0 && cy1 > cy0) {
            const cell = patchBgStats(data, imgW, cx0, cy0, cx1, cy1, fgRgb, fgAlpha, fgLuma);
            worstCellMed = Math.min(worstCellMed, percentileSorted(cell.ratios, 50));
          }
        }
      }
    }

    const reasons: string[] = [];
    if (medRatio < reqRatio) {
      reasons.push(`median ${medRatio.toFixed(2)}:1 < ${reqRatio.toFixed(2)}:1`);
    }
    if (worstP15 < reqWorst) {
      reasons.push(`worst-15% ${worstP15.toFixed(2)}:1 < ${reqWorst.toFixed(2)}:1`);
    }
    if (worstCellMed < reqWorst) {
      reasons.push(`worst-subcell ${worstCellMed.toFixed(2)}:1 < ${reqWorst.toFixed(2)}:1`);
    }
    if (lastLineP20 < reqWorst) {
      reasons.push(`last-line(bot-30%) ${lastLineP20.toFixed(2)}:1 < ${reqWorst.toFixed(2)}:1`);
    }
    if (!(allowBusyBg || Boolean(region.allowBusyBg)) && bgStd > maxLumaStd) {
      reasons.push(`crosses horizon/busy edge (bg_std=${bgStd.toFixed(2)} > ${maxLumaStd.toFixed(2)})`);
    }

    const passed = reasons.length === 0;
    if (!passed) allPassed = false;
    results.push({
      label,
      passed,
      fontSize,
      fontWeight,
      box: [x0, y0, x1, y1],
      reqRatio,
      medRatio,
      worstCellMed,
      worstP15,
      lastLineMed,
      lastLineP20,
      bgStd,
      medBgRgb: main.medBgRgb,
      reasons,
    });
  }

  return {
    image: imagePath,
    width: imgW,
    height: imgH,
    passed: allPassed,
    results,
  };
}

function formatAlphaReport(report: AlphaBoundsReport): string {
  const lines = [
    `${path.basename(report.path)}: ${report.width}x${report.height}, transparent=${report.transparentPct.toFixed(1)}%, opaque=${report.opaquePct.toFixed(1)}%, semi=${report.semiTransparentPct.toFixed(1)}%`,
    `  alpha range: ${report.alphaMin}..${report.alphaMax}`,
    `  corner alphas: tl=${report.cornerAlphas.topLeft}, tr=${report.cornerAlphas.topRight}, bl=${report.cornerAlphas.bottomLeft}, br=${report.cornerAlphas.bottomRight}`,
    `  anchored outer borders: ${report.anchoredBorders.length > 0 ? report.anchoredBorders.join(', ') : 'none (isolated cutout / unanchored)'}`,
  ];
  if (report.trimmedBounds) {
    const b = report.trimmedBounds;
    lines.push(`  trimmed bounds: x=${b.x0}..${b.x1}, y=${b.y0}..${b.y1} (${b.width}x${b.height})`);
  }
  if (report.visibleXSpan) lines.push(`  visible X span (>5%): ${report.visibleXSpan[0].toFixed(2)}% .. ${report.visibleXSpan[1].toFixed(2)}%`);
  if (report.visibleYSpan) lines.push(`  visible Y span (>5%): ${report.visibleYSpan[0].toFixed(2)}% .. ${report.visibleYSpan[1].toFixed(2)}%`);
  if (report.solidXBand) lines.push(`  solid X band (>85%): ${report.solidXBand[0].toFixed(2)}% .. ${report.solidXBand[1].toFixed(2)}%`);
  if (report.solidYBand) lines.push(`  solid Y band (>85%): ${report.solidYBand[0].toFixed(2)}% .. ${report.solidYBand[1].toFixed(2)}%`);
  return lines.join('\n');
}

function formatContrastReport(report: ContrastAuditReport): string {
  const lines = [`Pixel-contrast audit on ${path.basename(report.image)} (${report.width}x${report.height}):`];
  for (const r of report.results) {
    const metrics =
      `med=${r.medRatio.toFixed(2)}:1 cell_min=${r.worstCellMed.toFixed(2)}:1 ` +
      `p15=${r.worstP15.toFixed(2)}:1 last_line=${r.lastLineMed.toFixed(2)}:1` +
      `(p20=${r.lastLineP20.toFixed(2)}:1) std=${r.bgStd.toFixed(2)}`;
    const box = `${r.box[0]},${r.box[1]}..${r.box[2]},${r.box[3]}`;
    if (r.passed) {
      lines.push(`  [PASS] ${r.label} (${Math.round(r.fontSize)}px, box=${box}): ${metrics}`);
    } else {
      lines.push(
        `  [FAIL] ${r.label} (${Math.round(r.fontSize)}px, box=${box}): ` +
          `bg_med=(${r.medBgRgb.join(', ')}) | ${metrics} -> ${r.reasons.join('; ')}`,
      );
    }
  }
  lines.push(report.passed ? 'PIXEL-CONTRAST AUDIT PASSED.' : 'PIXEL-CONTRAST AUDIT FAILED.');
  return lines.join('\n');
}

const ALL_CLI_OPTS = {
  help: { type: 'boolean', short: 'h' },
  json: { type: 'boolean' },
  src: { type: 'string' },
  out: { type: 'string' },
  bleed: { type: 'string' },
  'flip-x': { type: 'boolean' },
  'min-neighbors': { type: 'string' },
  'window-radius': { type: 'string' },
  'split-left': { type: 'string' },
  'split-right': { type: 'string' },
  'webp-out': { type: 'string' },
  'webp-quality': { type: 'string' },
  image: { type: 'string' },
  boxes: { type: 'string', multiple: true },
  region: { type: 'string', multiple: true },
  'min-ratio': { type: 'string' },
  'max-luma-std': { type: 'string' },
  'allow-busy-bg': { type: 'boolean' },
} as const;

type CliOptionName = keyof typeof ALL_CLI_OPTS;

const CMD_FLAGS: Record<string, CliOptionName[]> = {
  'inspect-alpha': ['help', 'json', 'src'],
  'clean-rgba': [
    'help',
    'json',
    'src',
    'out',
    'bleed',
    'flip-x',
    'min-neighbors',
    'window-radius',
    'split-left',
    'split-right',
    'webp-out',
    'webp-quality',
  ],
  'check-contrast': [
    'help',
    'json',
    'image',
    'boxes',
    'region',
    'min-ratio',
    'max-luma-std',
    'allow-busy-bg',
  ],
};

function printHelp(): void {
  console.log(`Usage: bun "$SKILL_DIR/scripts/asset-qa.ts" <subcommand> [options]

Subcommands:
  inspect-alpha   Inspect PNG alpha extrema, corners, trim bounds, and anchored borders
                  --src <path.png> [--json]

  clean-rgba      Despeckle alpha residue and bleed-fill transparent RGB (native size, non-destructive)
                  --src <path.png> --out <path.png> [--bleed R,G,B] [--flip-x]
                  [--min-neighbors <int>] [--window-radius <int>]
                  [--split-left <l.png> --split-right <r.png>]
                  [--webp-out <path.webp> [--webp-quality <1..100>]] [--json]

  check-contrast  Audit WCAG 2.1 pixel contrast behind text boxes on a PNG screenshot
                  --image <path.png> [--boxes <json>]... [--region spec]...
                  [--min-ratio <num>] [--max-luma-std <num>] [--allow-busy-bg] [--json]`);
}

function requireVal(values: Record<string, unknown>, name: string): string {
  const val = values[name];
  if (typeof val !== 'string' || !val.trim()) {
    throw new Error(`Missing required argument: --${name}`);
  }
  return val;
}

async function main(): Promise<void> {
  const [cmd, ...rest] = process.argv.slice(2);
  if (!cmd || cmd === '-h' || cmd === '--help') {
    printHelp();
    return;
  }
  const allowedFlags = CMD_FLAGS[cmd];
  if (!allowedFlags) {
    throw new Error(`Unknown subcommand: ${cmd}`);
  }

  const options = Object.fromEntries(allowedFlags.map((k) => [k, ALL_CLI_OPTS[k]]));
  const { values } = parseArgs({ args: rest, options, strict: true });
  if (values.help) {
    printHelp();
    return;
  }
  const asJson = Boolean(values.json);

  if (cmd === 'inspect-alpha') {
    const report = await inspectAlphaBounds(requireVal(values, 'src'));
    console.log(asJson ? JSON.stringify(report, null, 2) : formatAlphaReport(report));
    return;
  }

  if (cmd === 'clean-rgba') {
    let bleedRgb: [number, number, number] | null = null;
    if (typeof values.bleed === 'string') {
      const parts = values.bleed.split(',');
      if (parts.length !== 3 || parts.some((p) => !/^\d+$/.test(p.trim()))) {
        throw new Error(`Invalid --bleed "${values.bleed}". Expected R,G,B integers in 0..255.`);
      }
      bleedRgb = [
        parseNum(parts[0], '--bleed', 0, 255),
        parseNum(parts[1], '--bleed', 0, 255),
        parseNum(parts[2], '--bleed', 0, 255),
      ];
    }

    const hasL = values['split-left'] !== undefined;
    const hasR = values['split-right'] !== undefined;
    if (hasL !== hasR) {
      throw new Error('Both --split-left and --split-right must be provided together.');
    }

    const report = await cleanRgbaLayer(requireVal(values, 'src'), requireVal(values, 'out'), {
      bleedRgb,
      flipX: Boolean(values['flip-x']),
      minNeighbors:
        typeof values['min-neighbors'] === 'string'
          ? parseNum(values['min-neighbors'], '--min-neighbors', 0, Infinity)
          : 80,
      windowRadius:
        typeof values['window-radius'] === 'string'
          ? parseNum(values['window-radius'], '--window-radius', 0, Infinity)
          : 12,
      splitFlanksOut: hasL
        ? [requireVal(values, 'split-left'), requireVal(values, 'split-right')]
        : null,
      webpOutPath: typeof values['webp-out'] === 'string' ? values['webp-out'] : null,
      webpQuality:
        typeof values['webp-quality'] === 'string'
          ? parseNum(values['webp-quality'], '--webp-quality', 1, 100)
          : 88,
    });

    if (asJson) {
      console.log(JSON.stringify(report, null, 2));
    } else {
      console.log(
        `Cleaned RGBA PNG -> ${report.outPath} (${report.width}x${report.height}, ` +
          `transparent=${report.transparentPct.toFixed(1)}%, upper_half_open=${report.upperHalfOpenPct.toFixed(1)}%, ` +
          `removed_specks=${report.removedSpecks}, bleed=${report.bleedRgb.join(',')}` +
          `${report.flippedX ? ', flipped_x=true' : ''})`,
      );
      if (report.splitFlanksOut) {
        console.log(`Split paired flanks -> ${report.splitFlanksOut[0]} & ${report.splitFlanksOut[1]}`);
      }
      if (report.webpOutPath) {
        console.log(`Exported exact WebP -> ${report.webpOutPath}`);
      }
    }
    return;
  }

  if (cmd === 'check-contrast') {
    const regions: ContrastRegion[] = [];
    const boxPaths = Array.isArray(values.boxes) ? values.boxes : [];
    for (const boxPath of boxPaths) {
      if (typeof boxPath !== 'string') continue;
      const payload: unknown = JSON.parse(await fsp.readFile(boxPath, 'utf8'));
      const list = Array.isArray(payload)
        ? payload
        : payload && typeof payload === 'object' && Array.isArray((payload as { boxes?: unknown }).boxes)
          ? (payload as { boxes: unknown[] }).boxes
          : null;
      if (!list) {
        throw new Error(`Unsupported JSON structure in ${boxPath}`);
      }
      for (const item of list) {
        regions.push(item as ContrastRegion);
      }
    }

    const regionSpecs = Array.isArray(values.region) ? values.region : [];
    for (const spec of regionSpecs) {
      if (typeof spec !== 'string') continue;
      const parts = spec.split('|').map((p) => p.trim());
      if (parts.length < 3) {
        throw new Error("Region format: 'label|color|x0,y0,x1,y1[|fontSize[|fontWeight]]'");
      }
      const coords = parts[2]!.split(',').map((v) => parseNum(v, 'region coordinate'));
      if (coords.length !== 4) {
        throw new Error(`Expected 4 coordinates in ${JSON.stringify(parts[2])}`);
      }
      regions.push({
        label: parts[0],
        color: parts[1]!,
        x0: coords[0],
        y0: coords[1],
        x1: coords[2],
        y1: coords[3],
        ...(parts[3] ? { fontSize: parts[3] } : {}),
        ...(parts[4] ? { fontWeight: parts[4] } : {}),
      });
    }

    if (regions.length === 0) {
      throw new Error('Provide at least one --boxes JSON file or --region spec.');
    }

    const report = await checkPixelContrast(requireVal(values, 'image'), regions, {
      minRatioOverride: typeof values['min-ratio'] === 'string' ? values['min-ratio'] : null,
      maxLumaStd: typeof values['max-luma-std'] === 'string' ? values['max-luma-std'] : 0.2,
      allowBusyBg: Boolean(values['allow-busy-bg']),
    });
    console.log(asJson ? JSON.stringify(report, null, 2) : formatContrastReport(report));
    if (!report.passed) process.exit(1);
  }
}

if (
  process.argv[1] &&
  realpathSafe(process.argv[1]) === realpathSafe(fileURLToPath(import.meta.url))
) {
  main().catch((err: unknown) => {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`Error: ${message}`);
    process.exit(1);
  });
}
