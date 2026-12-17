import React from 'react';
import {
  buildSrcSet,
  getImageEntry,
  getPreferredVariantUrl,
  normalizeImagePath,
  resolvePublicUrl,
} from '../utils/imageHelper';

/**
 * ResponsiveImage
 * Renders a semantic <picture> element with AVIF + WebP srcSet variants,
 * explicit width/height attributes to prevent CLS, and GitHub Pages BASE_URL support.
 */
export const ResponsiveImage = React.memo(({
  src,
  alt = '',
  className = '',
  style,
  sizes = '100vw',
  maxWidth = 2560,
  defaultWidth = 1280,
  loading = 'lazy',
  decoding = 'async',
  fetchPriority,
  onLoad,
  onError,
}) => {
  const normalized = normalizeImagePath(src);
  const entry = getImageEntry(normalized);

  // External URLs (e.g. Unsplash) or un-indexed assets fall back cleanly
  if (!entry) {
    const resolvedSrc = resolvePublicUrl(normalized);
    return (
      <img
        src={resolvedSrc}
        alt={alt}
        className={className}
        style={style}
        loading={loading}
        decoding={decoding}
        {...(fetchPriority ? { fetchpriority: fetchPriority } : {})}
        onLoad={onLoad}
        onError={onError}
      />
    );
  }

  const avifSrcSet = buildSrcSet(entry, 'avif', maxWidth);
  const webpSrcSet = buildSrcSet(entry, 'webp', maxWidth);
  const fallbackSrc = getPreferredVariantUrl(normalized, Math.min(defaultWidth, maxWidth), 'webp');

  return (
    <picture className="responsive-picture">
      {avifSrcSet && <source type="image/avif" srcSet={avifSrcSet} sizes={sizes} />}
      {webpSrcSet && <source type="image/webp" srcSet={webpSrcSet} sizes={sizes} />}
      <img
        src={fallbackSrc}
        alt={alt}
        width={entry.w}
        height={entry.h}
        className={className}
        style={style}
        loading={loading}
        decoding={decoding}
        {...(fetchPriority ? { fetchpriority: fetchPriority } : {})}
        onLoad={onLoad}
        onError={onError}
      />
    </picture>
  );
});

ResponsiveImage.displayName = 'ResponsiveImage';
