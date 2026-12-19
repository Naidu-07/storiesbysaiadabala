import React, { useState, useEffect, useRef } from 'react';
import { Maximize2 } from 'lucide-react';
import { ResponsiveImage } from './ResponsiveImage';
import { prefetchImage } from '../utils/imageHelper';

const EAGER_INITIAL_COUNT = 4;

const GalleryTile = React.memo(({ img, idx, total, forceLoad, scrollRootRef, onPhotoClick }) => {
  const tileRef = useRef(null);
  const [shouldLoad, setShouldLoad] = useState(idx < EAGER_INITIAL_COUNT || forceLoad);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    if (forceLoad && !shouldLoad) {
      setShouldLoad(true);
    }
  }, [forceLoad, shouldLoad]);

  useEffect(() => {
    if (shouldLoad) return undefined;
    const node = tileRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setShouldLoad(true);
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setShouldLoad(true);
          observer.disconnect();
        }
      },
      {
        root: scrollRootRef?.current || null,
        rootMargin: '280px 280px',
        threshold: 0.01,
      }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [shouldLoad, scrollRootRef]);

  const aspectClass = img.aspect ? `aspect-${img.aspect}` : '';

  const handlePrefetchFull = () => {
    if (img?.url) {
      const targetW = typeof window !== 'undefined' && window.innerWidth <= 768 ? 1280 : 1920;
      prefetchImage(img.url, targetW);
    }
  };

  return (
    <div
      ref={tileRef}
      className={`gallery-photo-item ${aspectClass}`}
      onClick={() => onPhotoClick && onPhotoClick(idx)}
      onMouseEnter={handlePrefetchFull}
      onFocus={handlePrefetchFull}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onPhotoClick && onPhotoClick(idx);
        }
      }}
      aria-label={`View photo ${idx + 1} of ${total}: ${img.caption || img.alt || 'Photography detail'}`}
    >
      {shouldLoad ? (
        <ResponsiveImage
          src={img.url}
          alt={img.alt || 'Photography showcase'}
          className={`gallery-photo-img ${isLoaded ? 'is-loaded' : 'is-loading'}`}
          sizes="(max-width: 768px) 92vw, (max-width: 1024px) 50vw, 380px"
          maxWidth={1280}
          defaultWidth={480}
          loading={idx < EAGER_INITIAL_COUNT ? 'eager' : 'lazy'}
          decoding="async"
          fetchPriority={idx < 2 ? 'high' : 'auto'}
          onLoad={() => setIsLoaded(true)}
        />
      ) : (
        <div className="gallery-photo-placeholder" aria-hidden="true" />
      )}

      <div className="gallery-photo-overlay">
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            color: 'var(--gold-primary)',
            fontSize: '0.8rem',
            textTransform: 'uppercase',
            letterSpacing: '0.1em',
            marginBottom: '6px'
          }}
        >
          <Maximize2 size={14} />
          <span>Enlarge</span>
        </span>
        {img.caption && (
          <span className="gallery-photo-caption">{img.caption}</span>
        )}
      </div>
    </div>
  );
});

GalleryTile.displayName = 'GalleryTile';

export const ProjectGallery = React.memo(({ images = [], scrollRootRef, onPhotoClick }) => {
  if (!images || images.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
        No photos currently uploaded for this collection.
      </div>
    );
  }

  return (
    <div className="project-gallery-wrap">
      <div
        className="gallery-masonry"
        role="region"
        aria-label="Photo Gallery"
      >
        {images.map((img, idx) => (
          <GalleryTile
            key={img.id || idx}
            img={img}
            idx={idx}
            total={images.length}
            forceLoad={false}
            scrollRootRef={scrollRootRef}
            onPhotoClick={onPhotoClick}
          />
        ))}
      </div>
    </div>
  );
});

ProjectGallery.displayName = 'ProjectGallery';
