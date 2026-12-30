import { describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deflateSync } from "node:zlib";

import { install } from "../src/install";
import {
  checkPixelContrast,
  cleanRgbaLayer,
  decodePng,
  encodePngRgba,
  inspectAlphaBounds,
  parseCssColor,
} from "../skills/asset-designer/scripts/asset-qa";
import { makeTempEnv } from "./helpers";

const root = join(import.meta.dir, "..");
const scriptPath = join(root, "skills", "asset-designer", "scripts", "asset-qa.ts");
const PNG_SIG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Uint8Array): Buffer {
  const out = Buffer.allocUnsafe(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 4, "ascii");
  out.set(data, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

function buildCustomPng(opts: {
  width: number;
  height: number;
  bitDepth: number;
  colorType: number;
  interlace?: number;
  plte?: Uint8Array;
  trns?: Uint8Array;
  rawScanlines: Uint8Array;
}): Buffer {
  const ihdr = Buffer.allocUnsafe(13);
  ihdr.writeUInt32BE(opts.width, 0);
  ihdr.writeUInt32BE(opts.height, 4);
  ihdr[8] = opts.bitDepth;
  ihdr[9] = opts.colorType;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = opts.interlace ?? 0;

  const chunks: Buffer[] = [Buffer.from(PNG_SIG), pngChunk("IHDR", ihdr)];
  if (opts.plte) chunks.push(pngChunk("PLTE", opts.plte));
  if (opts.trns) chunks.push(pngChunk("tRNS", opts.trns));
  chunks.push(pngChunk("IDAT", deflateSync(opts.rawScanlines)));
  chunks.push(pngChunk("IEND", new Uint8Array(0)));
  return Buffer.concat(chunks);
}

function paeth(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function encodeRgbaWithFilters(rgba: Uint8Array, width: number, height: number, filters: number[]): Buffer {
  const bpp = 4;
  const rowBytes = width * bpp;
  const raw = new Uint8Array((rowBytes + 1) * height);
  for (let y = 0; y < height; y++) {
    const filter = filters[y % filters.length]!;
    const dst = y * (rowBytes + 1);
    const src = y * rowBytes;
    raw[dst] = filter;
    for (let x = 0; x < rowBytes; x++) {
      const cur = rgba[src + x]!;
      const left = x >= bpp ? rgba[src + x - bpp]! : 0;
      const up = y > 0 ? rgba[src - rowBytes + x]! : 0;
      const upLeft = y > 0 && x >= bpp ? rgba[src - rowBytes + x - bpp]! : 0;
      let val = cur;
      if (filter === 1) val = cur - left;
      else if (filter === 2) val = cur - up;
      else if (filter === 3) val = cur - ((left + up) >> 1);
      else if (filter === 4) val = cur - paeth(left, up, upLeft);
      raw[dst + 1 + x] = val & 0xff;
    }
  }
  return buildCustomPng({ width, height, bitDepth: 8, colorType: 6, rawScanlines: raw });
}

function fillRect(
  rgba: Uint8Array,
  width: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: [number, number, number, number],
): void {
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * width + x) * 4;
      rgba[i] = color[0];
      rgba[i + 1] = color[1];
      rgba[i + 2] = color[2];
      rgba[i + 3] = color[3];
    }
  }
}

function runCli(args: string[]) {
  return Bun.spawnSync(["bun", scriptPath, ...args], {
    cwd: root,
    stdout: "pipe",
    stderr: "pipe",
    timeout: 15_000,
  });
}

function withTempDir<T>(fn: (dir: string) => Promise<T> | T): Promise<T> {
  const dir = mkdtempSync(join(tmpdir(), "asset-qa-test-"));
  return Promise.resolve()
    .then(() => fn(dir))
    .finally(() => rmSync(dir, { recursive: true, force: true }));
}

describe("asset-qa pure PNG codec & color parser", () => {
  test("round-trips RGBA preserving RGB channels under alpha=0", () => {
    const width = 4;
    const height = 2;
    const rgba = new Uint8Array(width * height * 4);
    fillRect(rgba, width, 0, 0, 2, 2, [12, 34, 56, 0]);
    fillRect(rgba, width, 2, 0, 4, 2, [200, 100, 50, 255]);

    const encoded = encodePngRgba(rgba, width, height);
    const decoded = decodePng(encoded);
    expect(decoded.width).toBe(width);
    expect(decoded.height).toBe(height);
    expect(Array.from(decoded.data)).toEqual(Array.from(rgba));
  });

  test("decodes RGB+tRNS, indexed PLTE+tRNS, grayscale+tRNS, and all 5 filter types", () => {
    // RGB (colorType=2) with tRNS key (255, 0, 255)
    const rgbRaw = Uint8Array.from([
      0, 255, 0, 255, 10, 20, 30,
      0, 10, 20, 30, 255, 0, 255,
    ]);
    const rgbPng = buildCustomPng({
      width: 2,
      height: 2,
      bitDepth: 8,
      colorType: 2,
      trns: Uint8Array.from([0, 255, 0, 0, 0, 255]),
      rawScanlines: rgbRaw,
    });
    const decodedRgb = decodePng(rgbPng);
    expect(Array.from(decodedRgb.data.subarray(0, 4))).toEqual([255, 0, 255, 0]);
    expect(Array.from(decodedRgb.data.subarray(4, 8))).toEqual([10, 20, 30, 255]);

    // Indexed palette (colorType=3) with PLTE + tRNS
    const plte = Uint8Array.from([255, 0, 0, 0, 128, 255]);
    const palPng = buildCustomPng({
      width: 2,
      height: 1,
      bitDepth: 8,
      colorType: 3,
      plte,
      trns: Uint8Array.from([0, 200]),
      rawScanlines: Uint8Array.from([0, 0, 1]),
    });
    const decodedPal = decodePng(palPng);
    expect(Array.from(decodedPal.data)).toEqual([255, 0, 0, 0, 0, 128, 255, 200]);

    // Grayscale (colorType=0) with tRNS key 0
    const grayPng = buildCustomPng({
      width: 2,
      height: 1,
      bitDepth: 8,
      colorType: 0,
      trns: Uint8Array.from([0, 0]),
      rawScanlines: Uint8Array.from([0, 0, 180]),
    });
    const decodedGray = decodePng(grayPng);
    expect(Array.from(decodedGray.data)).toEqual([0, 0, 0, 0, 180, 180, 180, 255]);

    // All 5 PNG filter types (0..4)
    const width = 5;
    const height = 5;
    const rgba = new Uint8Array(width * height * 4);
    for (let i = 0; i < width * height; i++) {
      rgba[i * 4] = (i * 37) & 0xff;
      rgba[i * 4 + 1] = (i * 73 + 11) & 0xff;
      rgba[i * 4 + 2] = (i * 19 + 97) & 0xff;
      rgba[i * 4 + 3] = (i * 53) & 0xff;
    }
    const filteredPng = encodeRgbaWithFilters(rgba, width, height, [0, 1, 2, 3, 4]);
    const decodedFiltered = decodePng(filteredPng);
    expect(Array.from(decodedFiltered.data)).toEqual(Array.from(rgba));

    // Reject interlaced PNG
    const interlaced = buildCustomPng({
      width: 1,
      height: 1,
      bitDepth: 8,
      colorType: 6,
      interlace: 1,
      rawScanlines: Uint8Array.from([0, 1, 2, 3, 255]),
    });
    expect(() => decodePng(interlaced)).toThrow(/Interlaced PNG/);
  });

  test("parses hex, comma rgb/rgba, and CSS Color 4 space-separated rgb()", () => {
    expect(parseCssColor("#0f0")).toEqual([0, 255, 0, 1]);
    expect(parseCssColor("#11223380")[3]).toBeCloseTo(128 / 255, 4);
    expect(parseCssColor("rgb(10, 20, 30)")).toEqual([10, 20, 30, 1]);
    expect(parseCssColor("rgba(10, 20, 30, 0.5)")).toEqual([10, 20, 30, 0.5]);
    expect(parseCssColor("rgb(255 255 255 / 0.9)")).toEqual([255, 255, 255, 0.9]);
    expect(parseCssColor("rgb(100% 0% 50% / 50%)")).toEqual([255, 0, 128, 0.5]);
    expect(() => parseCssColor("not-a-color")).toThrow(/Unsupported color format/);
  });
});

describe("asset-qa inspect-alpha", () => {
  test("reports isolated cutout, edge-anchored cutout, and opaque image accurately", () =>
    withTempDir(async (dir) => {
      // Isolated cutout
      const isoBuf = new Uint8Array(60 * 40 * 4);
      fillRect(isoBuf, 60, 15, 10, 45, 30, [200, 50, 50, 255]);
      const isoPath = join(dir, "isolated.png");
      writeFileSync(isoPath, encodePngRgba(isoBuf, 60, 40));

      const iso = await inspectAlphaBounds(isoPath);
      expect(iso.anchoredBorders).toEqual([]);
      expect(iso.cornerAlphas).toEqual({ topLeft: 0, topRight: 0, bottomLeft: 0, bottomRight: 0 });
      expect(iso.trimmedBounds).toEqual({ x0: 15, y0: 10, x1: 45, y1: 30, width: 30, height: 20 });

      const cliRes = runCli(["inspect-alpha", "--src", isoPath, "--json"]);
      expect(cliRes.exitCode).toBe(0);
      expect(JSON.parse(cliRes.stdout.toString())).toEqual(iso);

      const textRes = runCli(["inspect-alpha", "--src", isoPath]);
      expect(textRes.exitCode).toBe(0);
      expect(textRes.stdout.toString()).toContain("isolated cutout");

      // Edge-anchored cutout (left + bottom only, while exceeding 85% solid span on interior bands)
      const ancBuf = new Uint8Array(50 * 40 * 4);
      fillRect(ancBuf, 50, 0, 4, 10, 40, [40, 80, 120, 255]);
      fillRect(ancBuf, 50, 0, 30, 46, 40, [40, 80, 120, 255]);
      const ancPath = join(dir, "anchored.png");
      writeFileSync(ancPath, encodePngRgba(ancBuf, 50, 40));

      const anc = await inspectAlphaBounds(ancPath);
      expect(anc.anchoredBorders).toEqual(["left", "bottom"]);
      expect(anc.solidXBand).not.toBeNull();
      expect(anc.solidYBand).not.toBeNull();

      // Opaque image
      const opqBuf = new Uint8Array(20 * 20 * 4);
      fillRect(opqBuf, 20, 0, 0, 20, 20, [90, 90, 90, 255]);
      const opqPath = join(dir, "opaque.png");
      writeFileSync(opqPath, encodePngRgba(opqBuf, 20, 20));

      const opq = await inspectAlphaBounds(opqPath);
      expect(opq.transparentPct).toBe(0);
      expect(opq.alphaMin).toBe(255);
      expect(opq.alphaMax).toBe(255);
    }));
});

describe("asset-qa clean-rgba", () => {
  test("despeckles, applies explicit and auto bleed, preserves native size, flips, and splits flanks", () =>
    withTempDir(async (dir) => {
      const width = 120;
      const height = 80;
      const rgba = new Uint8Array(width * height * 4);
      // Main visible rectangle on left half (30x30 = 900 px)
      fillRect(rgba, width, 15, 25, 45, 55, [120, 180, 90, 255]);
      // Isolated noise speck on right half
      fillRect(rgba, width, 95, 10, 97, 12, [255, 0, 0, 255]);

      const srcPath = join(dir, "raw.png");
      const outPath = join(dir, "cleaned.png");
      writeFileSync(srcPath, encodePngRgba(rgba, width, height));

      // Explicit bleed + preserve native dimensions
      const res = await cleanRgbaLayer(srcPath, outPath, { bleedRgb: [12, 34, 56] });
      expect(res.width).toBe(width);
      expect(res.height).toBe(height);
      expect(res.removedSpecks).toBe(4);
      expect(res.bleedRgb).toEqual([12, 34, 56]);

      const cleaned = decodePng(readFileSync(outPath));
      // Speck removed and bleed color written at (95, 10)
      const speckIdx = (10 * width + 95) * 4;
      expect(Array.from(cleaned.data.subarray(speckIdx, speckIdx + 4))).toEqual([12, 34, 56, 0]);
      // Subject intact at (20, 30)
      const subjIdx = (30 * width + 20) * 4;
      expect(Array.from(cleaned.data.subarray(subjIdx, subjIdx + 4))).toEqual([120, 180, 90, 255]);

      // Auto-bleed derives median RGB of visible pixels
      const autoOut = join(dir, "auto.png");
      const autoRes = await cleanRgbaLayer(srcPath, autoOut);
      expect(autoRes.bleedRgb).toEqual([120, 180, 90]);
      const autoImg = decodePng(readFileSync(autoOut));
      expect(Array.from(autoImg.data.subarray(0, 4))).toEqual([120, 180, 90, 0]);

      // --flip-x mirrors horizontally
      const flipOut = join(dir, "flipped.png");
      const flipCli = runCli(["clean-rgba", "--src", srcPath, "--out", flipOut, "--flip-x", "--json"]);
      expect(flipCli.exitCode).toBe(0);
      const flipped = decodePng(readFileSync(flipOut));
      expect(flipped.data[(30 * width + 99) * 4 + 3]).toBe(255);
      expect(flipped.data[(30 * width + 20) * 4 + 3]).toBe(0);

      // --split-left / --split-right separates halves
      const bothBuf = new Uint8Array(width * height * 4);
      fillRect(bothBuf, width, 10, 20, 40, 60, [80, 100, 120, 255]);
      fillRect(bothBuf, width, 80, 20, 110, 60, [80, 100, 120, 255]);
      const bothPath = join(dir, "both.png");
      writeFileSync(bothPath, encodePngRgba(bothBuf, width, height));
      const splitOut = join(dir, "both-clean.png");
      const leftPath = join(dir, "left.png");
      const rightPath = join(dir, "right.png");
      const splitCli = runCli([
        "clean-rgba",
        "--src",
        bothPath,
        "--out",
        splitOut,
        "--split-left",
        leftPath,
        "--split-right",
        rightPath,
      ]);
      expect(splitCli.exitCode).toBe(0);
      const leftImg = decodePng(readFileSync(leftPath));
      const rightImg = decodePng(readFileSync(rightPath));
      expect(leftImg.data[(30 * width + 20) * 4 + 3]).toBe(255);
      expect(leftImg.data[(30 * width + 90) * 4 + 3]).toBe(0);
      expect(rightImg.data[(30 * width + 20) * 4 + 3]).toBe(0);
      expect(rightImg.data[(30 * width + 90) * 4 + 3]).toBe(255);

      // Passing only --split-left must fail
      const halfSplit = runCli(["clean-rgba", "--src", bothPath, "--out", splitOut, "--split-left", leftPath]);
      expect(halfSplit.exitCode).toBe(1);
      expect(halfSplit.stderr.toString()).toContain("Both --split-left and --split-right");

      // Non-destructive guard refuses overwriting --src
      const beforeSrc = readFileSync(srcPath);
      const overwriteRes = runCli(["clean-rgba", "--src", srcPath, "--out", srcPath]);
      expect(overwriteRes.exitCode).toBe(1);
      expect(overwriteRes.stderr.toString()).toContain("Refusing to overwrite source");
      expect(readFileSync(srcPath).equals(beforeSrc)).toBe(true);

      // Optional --webp-out works when cwebp is installed
      if (Bun.which("cwebp")) {
        const webpPath = join(dir, "cleaned.webp");
        const webpRes = runCli([
          "clean-rgba",
          "--src",
          srcPath,
          "--out",
          join(dir, "cleaned-for-webp.png"),
          "--webp-out",
          webpPath,
        ]);
        expect(webpRes.exitCode).toBe(0);
        expect(existsSync(webpPath)).toBe(true);
      }
    }));
});

describe("asset-qa check-contrast", () => {
  test("passes high contrast, fails low contrast, detects horizon/last-line, and supports boxes/regions/CSS Color 4", () =>
    withTempDir(async (dir) => {
      const width = 200;
      const height = 100;
      const rgba = new Uint8Array(width * height * 4);
      // Left dark uniform panel (x=0..100, y=0..100)
      fillRect(rgba, width, 0, 0, 100, 100, [16, 20, 24, 255]);
      // Right panel: dark top (y=0..60), bright bottom (y=60..100, distance > 38 from #ffffff so masking keeps it as bg)
      fillRect(rgba, width, 100, 0, 200, 60, [16, 20, 24, 255]);
      fillRect(rgba, width, 100, 60, 200, 100, [200, 200, 200, 255]);

      const imgPath = join(dir, "scene.png");
      writeFileSync(imgPath, encodePngRgba(rgba, width, height));

      // High-contrast white text over dark uniform panel
      const passRes = runCli([
        "check-contrast",
        "--image",
        imgPath,
        "--region",
        "hero|rgb(255 255 255 / 0.9)|10,10,90,40|16|400",
      ]);
      expect(passRes.exitCode).toBe(0);
      expect(passRes.stdout.toString()).toContain("[PASS]");

      // Low-contrast gray-on-dark
      const lowRes = runCli([
        "check-contrast",
        "--image",
        imgPath,
        "--region",
        "muted|#333840|10,10,90,40|14",
      ]);
      expect(lowRes.exitCode).toBe(1);
      expect(lowRes.stdout.toString()).toContain("median");

      // Horizon-crossing split background (dark top, bright bottom)
      const splitAudit = await checkPixelContrast(imgPath, [
        { label: "split", color: "#ffffff", x0: 110, y0: 20, x1: 190, y1: 80, fontSize: 16 },
      ]);
      expect(splitAudit.passed).toBe(false);
      const reasons = splitAudit.results[0]!.reasons.join(" | ");
      expect(reasons).toContain("last-line(bot-30%)");
      expect(reasons).toContain("crosses horizon/busy edge");

      // allowBusyBg suppresses only bg_std, still fails last-line contrast
      const busyAudit = await checkPixelContrast(
        imgPath,
        [{ label: "split", color: "#ffffff", x0: 110, y0: 20, x1: 190, y1: 80, fontSize: 16 }],
        { allowBusyBg: true },
      );
      expect(busyAudit.passed).toBe(false);
      const busyReasons = busyAudit.results[0]!.reasons.join(" | ");
      expect(busyReasons).not.toContain("crosses horizon/busy edge");
      expect(busyReasons).toContain("last-line(bot-30%)");

      // Normalized --boxes JSON (0..1 coords)
      const boxesPath = join(dir, "boxes.json");
      writeFileSync(
        boxesPath,
        JSON.stringify({
          boxes: [{ label: "norm", color: "#f8f9fa", x0: 0.05, y0: 0.1, x1: 0.45, y1: 0.4, fontSize: 16 }],
        }),
      );
      const boxesRes = runCli(["check-contrast", "--image", imgPath, "--boxes", boxesPath, "--json"]);
      expect(boxesRes.exitCode).toBe(0);
      const payload = JSON.parse(boxesRes.stdout.toString());
      expect(payload.passed).toBe(true);
      expect(payload.results[0].box).toEqual([10, 10, 90, 40]);
    }));
});

describe("skill integration, provenance, and packaging", () => {
  test("documents asset-qa helper, Apache-2.0 provenance, and Original-mode guardrails cleanly", () => {
    const assetSkill = readFileSync(join(root, "skills", "asset-designer", "SKILL.md"), "utf8");
    const artSkill = readFileSync(join(root, "skills", "art-direction", "SKILL.md"), "utf8");
    const provenance = readFileSync(
      join(root, "skills", "asset-designer", "references", "provenance.md"),
      "utf8",
    );
    const notices = readFileSync(join(root, "skills", "asset-designer", "THIRD-PARTY-NOTICES"), "utf8");
    const script = readFileSync(scriptPath, "utf8");

    expect(assetSkill).toContain("## Deterministic RGBA & contrast QA helper");
    expect(assetSkill).toContain('bun "$SKILL_DIR/scripts/asset-qa.ts" inspect-alpha');
    expect(assetSkill).toContain('bun "$SKILL_DIR/scripts/asset-qa.ts" clean-rgba');
    expect(assetSkill).toContain('bun "$SKILL_DIR/scripts/asset-qa.ts" check-contrast');
    expect(assetSkill).toContain("references/provenance.md");
    expect(provenance).toContain("google-gemini/demolab");
    expect(provenance).toContain("19edd061dae1c4d792928177b7b8a16f0de8e7b6");
    expect(provenance).toContain("Apache-2.0");
    expect(notices).toContain("Copyright 2026 Google LLC");
    expect(notices).toContain("Apache License");
    expect(notices).toContain("Version 2.0, January 2004");
    expect(script).toContain("Copyright 2026 Google LLC");

    expect(artSkill).toContain("### Guardrails for open Original concepts");
    expect(artSkill).toContain("Never let them override a **Replicate** target");
    expect(artSkill).toContain("Opening format fit");
    expect(artSkill).toContain("Resist template reflexes");
    expect(artSkill).toContain("Typography and viewport hygiene");
    expect(artSkill).toContain("asset-qa.ts check-contrast");
    expect(artSkill).toContain("## Replicate: match first, substitute second");
    expect(artSkill).not.toContain("frontend-design");
    expect(assetSkill).not.toContain("frontend-design");
    expect(provenance).not.toContain("frontend-design");
  });

  test("packages asset-qa.ts, provenance, and THIRD-PARTY-NOTICES during install", () => {
    const temp = makeTempEnv();
    try {
      const result = install("letta-code", "local", ["asset-designer", "art-direction"], false, temp.env);
      const skillsRoot = join(temp.env.MAHIRO_SKILLS_CWD!, ".agents", "skills");
      expect(result.installed).toEqual(["asset-designer", "art-direction"]);
      expect(existsSync(join(skillsRoot, "asset-designer", "scripts", "asset-qa.ts"))).toBe(true);
      expect(existsSync(join(skillsRoot, "asset-designer", "references", "provenance.md"))).toBe(true);
      expect(existsSync(join(skillsRoot, "asset-designer", "THIRD-PARTY-NOTICES"))).toBe(true);
      const installedArt = readFileSync(join(skillsRoot, "art-direction", "SKILL.md"), "utf8");
      expect(installedArt).toContain("### Guardrails for open Original concepts");
    } finally {
      temp.cleanup();
    }
  });
});
