import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Maximize2, ChevronLeft, ChevronRight } from 'lucide-react';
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
  const [mobileIdx, setMobileIdx] = useState(0);
  const trackRef = useRef(null);
  const scrollRafRef = useRef(null);

  useEffect(() => {
    setMobileIdx(0);
    if (trackRef.current) {
      trackRef.current.scrollTo({ left: 0, behavior: 'auto' });
    }
    return () => {
      if (scrollRafRef.current !== null) {
        window.cancelAnimationFrame(scrollRafRef.current);
      }
    };
  }, [images]);

  const goToMobileSlide = useCallback((targetIdx) => {
    const track = trackRef.current;
    if (!track || images.length === 0) return;
    const clamped = Math.max(0, Math.min(targetIdx, images.length - 1));
    const slide = track.children[clamped];
    if (slide) {
      track.scrollTo({ left: slide.offsetLeft, behavior: 'smooth' });
      setMobileIdx(clamped);
    }
  }, [images.length]);

  const handleTrackScroll = useCallback(() => {
    if (scrollRafRef.current !== null) return;
    scrollRafRef.current = window.requestAnimationFrame(() => {
      scrollRafRef.current = null;
      const track = trackRef.current;
      if (!track || !track.children.length) return;
      const w = track.clientWidth || 1;
      const idx = Math.round(track.scrollLeft / w);
      const clamped = Math.max(0, Math.min(idx, images.length - 1));
      setMobileIdx((prev) => (prev !== clamped ? clamped : prev));
    });
  }, [images.length]);

  if (!images || images.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
        No photos currently uploaded for this collection.
      </div>
    );
  }

  return (
    <div className="project-gallery-wrap">
      {/* Desktop: Masonry Grid; Mobile <= 768px: Single-Image Horizontal Slider */}
      <div
        ref={trackRef}
        className="gallery-masonry"
        role="region"
        aria-label="Photo Gallery"
        onScroll={handleTrackScroll}
      >
        {images.map((img, idx) => (
          <GalleryTile
            key={img.id || idx}
            img={img}
            idx={idx}
            total={images.length}
            forceLoad={idx <= mobileIdx + 1}
            scrollRootRef={scrollRootRef}
            onPhotoClick={onPhotoClick}
          />
        ))}
      </div>

      {/* Mobile-only "Slide to view more" footer & counter */}
      {images.length > 1 && (
        <div className="gallery-mobile-slider-footer">
          <p className="gallery-mobile-slide-hint">Slide to view more</p>

          <div className="gallery-mobile-slider-nav">
            <button
              type="button"
              className="category-slider-arrow"
              onClick={() => goToMobileSlide(mobileIdx - 1)}
              disabled={mobileIdx === 0}
              aria-label="Previous Gallery Photo"
            >
              <ChevronLeft size={18} />
            </button>

            <span className="gallery-mobile-slide-counter">
              {String(mobileIdx + 1).padStart(2, '0')} / {String(images.length).padStart(2, '0')}
            </span>

            <button
              type="button"
              className="category-slider-arrow"
              onClick={() => goToMobileSlide(mobileIdx + 1)}
              disabled={mobileIdx === images.length - 1}
              aria-label="Next Gallery Photo"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
});

ProjectGallery.displayName = 'ProjectGallery';
