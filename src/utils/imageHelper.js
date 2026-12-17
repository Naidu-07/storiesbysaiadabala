import imageManifest from '../data/imageManifest.json';

const BASE_URL = import.meta.env.BASE_URL || './';

/**
 * Normalizes asset paths (strips accidental /public prefix, fixes Maternity folder case, ensures leading slash)
 */
export function normalizeImagePath(rawPath) {
  if (!rawPath || typeof rawPath !== 'string') return '';
  if (/^(https?:|data:|blob:)/i.test(rawPath)) return rawPath;

  let clean = rawPath.trim();
  if (clean.startsWith('/public/')) {
    clean = clean.slice('/public'.length);
  } else if (clean.startsWith('public/')) {
    clean = '/' + clean.slice('public/'.length);
  }
  if (!clean.startsWith('/')) {
    clean = '/' + clean;
  }
  // Normalize known folder casing on Linux/GitHub Pages
  clean = clean.replace('/images/portfolio/maternity/', '/images/portfolio/Maternity/');
  return clean;
}

/**
 * Resolves a root-relative public path against Vite's BASE_URL (e.g. './')
 * so assets work identically on localhost and GitHub Pages subpaths (/storiesbysaiadabala/).
 */
export function resolvePublicUrl(rootRelativePath) {
  if (!rootRelativePath) return '';
  if (/^(https?:|data:|blob:)/i.test(rootRelativePath)) return rootRelativePath;
  const trimmed = rootRelativePath.replace(/^\/+/, '');
  const base = BASE_URL.endsWith('/') ? BASE_URL : `${BASE_URL}/`;
  return `${base}${trimmed}`;
}

export function getImageEntry(rawPath) {
  const normalized = normalizeImagePath(rawPath);
  return imageManifest[normalized] || null;
}

export function buildSrcSet(entry, format = 'webp', maxWidth = 2560) {
  if (!entry || !entry.widths || entry.widths.length === 0) return '';
  let selected = entry.widths.filter((w) => w <= maxWidth);
  if (selected.length === 0) {
    selected = [entry.widths[0]];
  }
  return selected
    .map((w) => `${resolvePublicUrl(`${entry.prefix}-${w}w.${format}`)} ${w}w`)
    .join(', ');
}

export function getPreferredVariantUrl(rawPath, targetWidth = 1280, format = 'webp') {
  const normalized = normalizeImagePath(rawPath);
  const entry = imageManifest[normalized];
  if (!entry || !entry.widths || entry.widths.length === 0) {
    return resolvePublicUrl(normalized);
  }
  const chosen = entry.widths.find((w) => w >= targetWidth) || entry.widths[entry.widths.length - 1];
  return resolvePublicUrl(`${entry.prefix}-${chosen}w.${format}`);
}

const prefetchedUrls = new Set();

export function canPrefetch() {
  if (typeof navigator === 'undefined') return false;
  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  if (conn?.saveData) return false;
  if (conn?.effectiveType && (conn.effectiveType === 'slow-2g' || conn.effectiveType === '2g')) {
    return false;
  }
  return true;
}

/**
 * Imperatively prefetches a single optimized image variant once (respects Save-Data).
 */
export function prefetchImage(rawPath, targetWidth = 768) {
  if (!rawPath || !canPrefetch() || typeof window === 'undefined') return;
  const url = getPreferredVariantUrl(rawPath, targetWidth, getBestSupportedFormat());
  if (!url || prefetchedUrls.has(url)) return;
  prefetchedUrls.add(url);
  const img = new window.Image();
  img.decoding = 'async';
  img.src = url;
}

let cachedFormat = null;
let formatCheckStarted = false;

export function getBestSupportedFormat() {
  if (cachedFormat) return cachedFormat;
  if (typeof document === 'undefined') return 'webp';
  if (!formatCheckStarted && typeof window !== 'undefined') {
    formatCheckStarted = true;
    const img = new window.Image();
    img.onload = () => {
      cachedFormat = img.width > 0 && img.height > 0 ? 'avif' : 'webp';
    };
    img.onerror = () => {
      cachedFormat = 'webp';
    };
    img.src =
      'data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAADybWV0YQAAAAAAAAAoaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAGxpYmF2aWYAAAAADnBpdG0AAAAAAAEAAAAeaWxvYwAAAABEAAABAAEAAAABAAABGgAAAB0AAAAoaWluZgAAAAAAAQAAABppbmZlAgAAAAABAABhdjAxQ29sb3IAAAAAamlwcnAAAABLaXBjbwAAABRpc3BlAAAAAAAAAAEAAAABAAAAEHBpeGkAAAAAAwgICAAAAAxhdjFDgQ0MAAAAABNjb2xybmNseAABAA0ABoAAAAAXaXBtYQAAAAAAAAABAAEEAQKDBAAAACVtZGF0EgAKCBgANogQEAwgMg8f8D///8Wf2P8=';
  }
  return cachedFormat || 'webp';
}

// Kick off non-blocking AVIF capability detection on module load
if (typeof window !== 'undefined') {
  getBestSupportedFormat();
}
