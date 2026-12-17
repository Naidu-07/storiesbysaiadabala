import React, { useEffect } from 'react';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';
import { ResponsiveImage } from './ResponsiveImage';
import { prefetchImage } from '../utils/imageHelper';

export const Lightbox = React.memo(({
  isOpen,
  images = [],
  currentIndex = 0,
  onClose,
  onPrev,
  onNext
}) => {
  useEffect(() => {
    if (!isOpen) return undefined;

    document.body.classList.add('modal-open');

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft') {
        onPrev();
      } else if (e.key === 'ArrowRight') {
        onNext();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.classList.remove('modal-open');
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose, onPrev, onNext]);

  // Smartly prefetch adjacent high-resolution photographs while viewing in Lightbox
  useEffect(() => {
    if (!isOpen || images.length <= 1) return;
    const targetW = typeof window !== 'undefined' && window.innerWidth <= 768 ? 1280 : 1920;
    const nextIdx = (currentIndex + 1) % images.length;
    const prevIdx = (currentIndex - 1 + images.length) % images.length;
    if (images[nextIdx]?.url) prefetchImage(images[nextIdx].url, targetW);
    if (images[prevIdx]?.url) prefetchImage(images[prevIdx].url, targetW);
  }, [isOpen, currentIndex, images]);

  if (!isOpen || images.length === 0) return null;

  const currentImage = images[currentIndex] || images[0];

  return (
    <div
      className="lightbox-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Photo Lightbox"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Close Button */}
      <button
        type="button"
        className="lightbox-close-btn"
        onClick={onClose}
        aria-label="Close Lightbox (Esc)"
      >
        <X size={26} />
      </button>

      {/* Prev Button */}
      {images.length > 1 && (
        <button
          type="button"
          className="lightbox-nav-btn lightbox-prev-btn"
          onClick={(e) => {
            e.stopPropagation();
            onPrev();
          }}
          aria-label="Previous Image (Left Arrow)"
        >
          <ChevronLeft size={28} />
        </button>
      )}

      {/* Main Image Stage (Full-Resolution View) */}
      <div className="lightbox-content-wrapper">
        <ResponsiveImage
          key={currentImage.id || currentImage.url}
          src={currentImage.url}
          alt={currentImage.alt || 'Photography showcase'}
          className="lightbox-image"
          sizes="(max-width: 768px) 95vw, 90vw"
          maxWidth={2560}
          defaultWidth={1920}
          loading="eager"
          decoding="async"
          fetchPriority="high"
        />

        <div className="lightbox-meta">
          <div className="lightbox-counter">
            {currentIndex + 1} / {images.length}
          </div>
          {currentImage.caption && (
            <p className="lightbox-caption">{currentImage.caption}</p>
          )}
        </div>
      </div>

      {/* Next Button */}
      {images.length > 1 && (
        <button
          type="button"
          className="lightbox-nav-btn lightbox-next-btn"
          onClick={(e) => {
            e.stopPropagation();
            onNext();
          }}
          aria-label="Next Image (Right Arrow)"
        >
          <ChevronRight size={28} />
        </button>
      )}
    </div>
  );
});

Lightbox.displayName = 'Lightbox';
