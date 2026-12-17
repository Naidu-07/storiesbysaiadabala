#!/usr/bin/env node
/**
 * Automated Responsive Image Optimization Pipeline
 * =========================================================================
 * Scans `public/images/` and generates responsive WebP & AVIF variants
 * in `public/optimized/` while preserving all original photographs untouched.
 *
 * Features:
 * - Preserves EXIF visual orientation (auto-rotates pixels upright)
 * - Preserves embedded ICC color profiles for accurate skin tones & grading
 * - Never upscales images beyond their native resolution
 * - Incremental by default (skips up-to-date outputs); pass --force to rebuild
 * - Generates `src/data/imageManifest.json` with exact dimensions & widths
 *
 * Usage:
 *   npm run optimize:images
 *   npm run optimize:images -- --force
 * =========================================================================
 */

import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT_DIR = process.cwd();
const SOURCE_DIR = path.join(ROOT_DIR, 'public', 'images');
const OUTPUT_DIR = path.join(ROOT_DIR, 'public', 'optimized');
const MANIFEST_PATH = path.join(ROOT_DIR, 'src', 'data', 'imageManifest.json');

const TARGET_WIDTHS = [480, 768, 1280, 1920, 2560];
const SUPPORTED_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif']);
const FORCE_REBUILD = process.argv.includes('--force');

function walkImages(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkImages(fullPath));
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (SUPPORTED_EXTS.has(ext)) {
        results.push(fullPath);
      }
    }
  }
  return results.sort();
}

function computeTargetWidths(nativeWidth) {
  const widths = TARGET_WIDTHS.filter((w) => w <= nativeWidth);
  // If native width is smaller than 2560 and not already represented closely, include native width
  if (nativeWidth < 2560 && !widths.includes(nativeWidth)) {
    const largest = widths[widths.length - 1] || 0;
    if (nativeWidth - largest >= 100 || widths.length === 0) {
      widths.push(nativeWidth);
    }
  }
  return [...new Set(widths)].sort((a, b) => a - b);
}

function isUpToDate(srcMtimeMs, outPaths) {
  if (FORCE_REBUILD) return false;
  return outPaths.every((p) => {
    if (!fs.existsSync(p)) return false;
    return fs.statSync(p).mtimeMs >= srcMtimeMs;
  });
}

async function processImage(srcPath) {
  const relFromImages = path.relative(SOURCE_DIR, srcPath).replace(/\\/g, '/');
  const parsed = path.parse(relFromImages);
  const relDir = parsed.dir;
  const baseName = parsed.name;
  const outSubDir = path.join(OUTPUT_DIR, relDir);
  fs.mkdirSync(outSubDir, { recursive: true });

  const srcStat = fs.statSync(srcPath);
  const meta = await sharp(srcPath).metadata();
  const isRotated90 = meta.orientation && meta.orientation >= 5 && meta.orientation <= 8;
  const orientedWidth = isRotated90 ? meta.height : meta.width;
  const orientedHeight = isRotated90 ? meta.width : meta.height;

  const widths = computeTargetWidths(orientedWidth);
  const expectedOutputs = [];
  for (const w of widths) {
    expectedOutputs.push(path.join(outSubDir, `${baseName}-${w}w.webp`));
    expectedOutputs.push(path.join(outSubDir, `${baseName}-${w}w.avif`));
  }

  let totalOutBytes = 0;
  let skipped = false;

  if (isUpToDate(srcStat.mtimeMs, expectedOutputs)) {
    skipped = true;
    for (const p of expectedOutputs) {
      totalOutBytes += fs.statSync(p).size;
    }
  } else {
    // Load and auto-orient once into an uncompressed pipeline source
    const basePipeline = sharp(srcPath)
      .rotate() // Apply EXIF orientation upright
      .keepIccProfile(); // Preserve embedded ICC color profile

    const orientedBuffer = await basePipeline.toBuffer();

    for (const w of widths) {
      const webpPath = path.join(outSubDir, `${baseName}-${w}w.webp`);
      const avifPath = path.join(outSubDir, `${baseName}-${w}w.avif`);

      const resized = sharp(orientedBuffer)
        .keepIccProfile()
        .resize({
          width: w,
          withoutEnlargement: true,
          kernel: sharp.kernel.lanczos3,
        });

      await resized
        .clone()
        .webp({
          quality: w <= 768 ? 84 : 88,
          alphaQuality: 100,
          smartSubsample: true,
          effort: 5,
        })
        .toFile(webpPath);

      await resized
        .clone()
        .avif({
          quality: w <= 768 ? 68 : 74,
          effort: 4,
          chromaSubsampling: '4:2:0',
        })
        .toFile(avifPath);

      totalOutBytes += fs.statSync(webpPath).size + fs.statSync(avifPath).size;
    }
  }

  const manifestKey = `/images/${relFromImages}`;
  const outPrefix = `/optimized/${relDir ? `${relDir}/` : ''}${baseName}`;

  return {
    manifestKey,
    entry: {
      w: orientedWidth,
      h: orientedHeight,
      widths,
      prefix: outPrefix,
    },
    origBytes: srcStat.size,
    outBytes: totalOutBytes,
    skipped,
  };
}

async function main() {
  const start = Date.now();
  const files = walkImages(SOURCE_DIR);
  console.log(`Found ${files.length} original images in public/images/`);

  const manifest = {};
  let totalOrig = 0;
  let totalWebp = 0;
  let totalAvif = 0;
  let processedCount = 0;
  let skippedCount = 0;

  // Process in small batches to avoid excessive memory spikes on 60MP images
  const CONCURRENCY = 2;
  for (let i = 0; i < files.length; i += CONCURRENCY) {
    const batch = files.slice(i, i + CONCURRENCY);
    const results = await Promise.all(batch.map((f) => processImage(f)));
    for (const res of results) {
      manifest[res.manifestKey] = res.entry;
      totalOrig += res.origBytes;
      if (res.skipped) skippedCount++;
      else processedCount++;

      // Sum webp and avif sizes for reporting
      for (const w of res.entry.widths) {
        const webpFile = path.join(ROOT_DIR, 'public', `${res.entry.prefix}-${w}w.webp`);
        const avifFile = path.join(ROOT_DIR, 'public', `${res.entry.prefix}-${w}w.avif`);
        if (fs.existsSync(webpFile)) totalWebp += fs.statSync(webpFile).size;
        if (fs.existsSync(avifFile)) totalAvif += fs.statSync(avifFile).size;
      }

      const maxW = res.entry.widths[res.entry.widths.length - 1];
      const largestWebp = path.join(ROOT_DIR, 'public', `${res.entry.prefix}-${maxW}w.webp`);
      const largestAvif = path.join(ROOT_DIR, 'public', `${res.entry.prefix}-${maxW}w.avif`);
      const wSize = fs.existsSync(largestWebp) ? fs.statSync(largestWebp).size : 0;
      const aSize = fs.existsSync(largestAvif) ? fs.statSync(largestAvif).size : 0;
      console.log(
        `[${res.skipped ? 'SKIP' : 'OPT '}] ${res.manifestKey} (${res.entry.w}x${res.entry.h}, ${(res.origBytes / 1024 / 1024).toFixed(2)} MB) -> ${maxW}w: WebP ${(wSize / 1024).toFixed(0)} KB, AVIF ${(aSize / 1024).toFixed(0)} KB`
      );
    }
  }

  fs.mkdirSync(path.dirname(MANIFEST_PATH), { recursive: true });
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2));

  const elapsed = ((Date.now() - start) / 1000).toFixed(1);
  console.log('\n--- Optimization Summary ---');
  console.log(`Processed: ${processedCount}, Skipped (cached): ${skippedCount}, Total: ${files.length}`);
  console.log(`Originals total: ${(totalOrig / 1024 / 1024).toFixed(2)} MB`);
  console.log(`All WebP variants total: ${(totalWebp / 1024 / 1024).toFixed(2)} MB`);
  console.log(`All AVIF variants total: ${(totalAvif / 1024 / 1024).toFixed(2)} MB`);
  console.log(`Manifest written: src/data/imageManifest.json (${(fs.statSync(MANIFEST_PATH).size / 1024).toFixed(1)} KB)`);
  console.log(`Completed in ${elapsed}s`);
}

main().catch((err) => {
  console.error('Image optimization failed:', err);
  process.exit(1);
});
