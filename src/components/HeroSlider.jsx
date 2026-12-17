import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ChevronLeft, ChevronRight, MessageCircle, ArrowRight, ArrowDown } from 'lucide-react';
import { siteConfig } from '../data/siteConfig';
import { sendGeneralBooking } from '../utils/whatsapp';
import { ResponsiveImage } from './ResponsiveImage';
import { canPrefetch } from '../utils/imageHelper';

function renderHeroTitle(title) {
  const words = title.trim().split(/\s+/);
  if (words.length <= 2) {
    return title;
  }
  const splitIndex = words.length - 2;
  const leadText = words.slice(0, splitIndex).join(' ');
  const accentText = words.slice(splitIndex).join(' ');
  return (
    <>
      {leadText}{' '}
      <span className="hero-title-accent">{accentText}</span>
    </>
  );
}

export const HeroSlider = ({ onSelectCategory }) => {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [videoErrors, setVideoErrors] = useState({});
  // Track slides that have been activated or queued for background load so hidden slides don't block LCP
  const [loadedSlides, setLoadedSlides] = useState(() => new Set([0]));
  const timerRef = useRef(null);
  const touchStartXRef = useRef(null);
  const totalSlides = siteConfig.heroSlides.length;

  const markSlideLoaded = useCallback((idx) => {
    setLoadedSlides((prev) => {
      if (prev.has(idx)) return prev;
      const next = new Set(prev);
      next.add(idx);
      return next;
    });
  }, []);

  // Ensure active slide is always marked loaded
  useEffect(() => {
    markSlideLoaded(currentSlide);
  }, [currentSlide, markSlideLoaded]);

  // Mount the next upcoming slide shortly before 3s transition (respecting Save-Data) without duplicate prefetch
  useEffect(() => {
    if (!canPrefetch()) return undefined;
    const nextIdx = (currentSlide + 1) % totalSlides;
    if (loadedSlides.has(nextIdx)) return undefined;

    const timer = window.setTimeout(() => {
      markSlideLoaded(nextIdx);
    }, 1800);

    return () => window.clearTimeout(timer);
  }, [currentSlide, totalSlides, loadedSlides, markSlideLoaded]);

  // Auto transition every 3 seconds reliably across desktop and mobile
  useEffect(() => {
    if (totalSlides <= 1) return undefined;

    timerRef.current = window.setTimeout(() => {
      setCurrentSlide((prev) => (prev + 1) % totalSlides);
    }, 3000);

    return () => window.clearTimeout(timerRef.current);
  }, [currentSlide, totalSlides]);

  const goToNext = useCallback(() => {
    setCurrentSlide((prev) => (prev + 1) % totalSlides);
  }, [totalSlides]);

  const goToPrev = useCallback(() => {
    setCurrentSlide((prev) => (prev - 1 + totalSlides) % totalSlides);
  }, [totalSlides]);

  const handleVideoError = useCallback((slideId) => {
    setVideoErrors((prev) => ({ ...prev, [slideId]: true }));
  }, []);

  const handleExploreClick = useCallback((categoryTarget) => {
    if (categoryTarget && onSelectCategory) {
      onSelectCategory(categoryTarget);
    }
    const portfolioElem = document.getElementById('portfolio');
    if (portfolioElem) {
      portfolioElem.scrollIntoView({ behavior: 'smooth' });
    }
  }, [onSelectCategory]);

  const handleScrollDown = useCallback(() => {
    const nextSection = document.getElementById('about') || document.getElementById('portfolio');
    if (nextSection) {
      nextSection.scrollIntoView({ behavior: 'smooth' });
    }
  }, []);

  const handleTouchStart = useCallback((e) => {
    touchStartXRef.current = e.touches?.[0]?.clientX ?? null;
  }, []);

  const handleTouchEnd = useCallback((e) => {
    if (touchStartXRef.current === null) return;
    const endX = e.changedTouches?.[0]?.clientX;
    if (typeof endX !== 'number') return;
    const deltaX = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(deltaX) > 45) {
      if (deltaX < 0) goToNext();
      else goToPrev();
    }
  }, [goToNext, goToPrev]);

  return (
    <section
      id="home"
      className="hero-slider"
      aria-label="Cinematic Photography Portfolio Showcase"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {siteConfig.heroSlides.map((slide, index) => {
        const isActive = index === currentSlide;
        const hasVideoError = videoErrors[slide.id];
        const shouldMountMedia = loadedSlides.has(index);
        const showFallbackImg = hasVideoError || !slide.videoUrl;

        return (
          <div
            key={slide.id}
            className={`hero-slide hero-slide-${slide.id} ${isActive ? 'active' : ''}`}
            aria-hidden={!isActive}
          >
            {/* Background Media: Video with Fallback Image */}
            <div className="hero-media-wrapper">
              {shouldMountMedia && !hasVideoError && slide.videoUrl ? (
                <video
                  className="hero-video"
                  src={slide.videoUrl}
                  autoPlay={isActive}
                  loop
                  muted
                  playsInline
                  preload={isActive ? 'auto' : 'metadata'}
                  onError={() => handleVideoError(slide.id)}
                  poster={slide.fallbackImage}
                />
              ) : null}

              {shouldMountMedia && (
                <ResponsiveImage
                  src={slide.fallbackImage}
                  alt={slide.title}
                  className="hero-fallback-img"
                  sizes="(max-width: 768px) 200vh, 100vw"
                  maxWidth={2560}
                  defaultWidth={2048}
                  loading="eager"
                  decoding={index === 0 ? 'sync' : 'async'}
                  fetchPriority={index === 0 ? 'high' : 'low'}
                  style={{
                    display: showFallbackImg ? 'block' : 'none'
                  }}
                />
              )}
            </div>

            {/* Dark Cinematic Vignette & Gradient Overlay */}
            <div className="hero-overlay" />

            {/* Slide Content */}
            <div className="container hero-content-container">
              <div className="hero-text-block">
                <span className="hero-tag-badge">
                  <span>{slide.tag}</span>
                </span>

                <h1 className="hero-title">{renderHeroTitle(slide.title)}</h1>

                <p className="hero-subtitle">{slide.subtitle}</p>

                <div className="hero-buttons">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => handleExploreClick(slide.categoryTarget)}
                  >
                    <span>{slide.primaryCta}</span>
                    <ArrowRight size={18} />
                  </button>

                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => sendGeneralBooking(`Hero Slide: ${slide.tag}`)}
                  >
                    <MessageCircle size={18} />
                    <span>Book Your Shoot</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })}

      {/* Slider Controls Bar */}
      <div className="hero-controls">
        <div className="container hero-controls-inner">
          {/* Slide Counter (e.g. 01 / 04) */}
          <div className="hero-slide-counter">
            <span className="current-num">0{currentSlide + 1}</span>
            <span className="total-num">
              <span className="counter-sep-desktop">/</span>
              <span className="counter-sep-mobile">—</span> 0{totalSlides}
            </span>
          </div>

          {/* Pagination Bars */}
          <div className="hero-pagination-bars" role="tablist" aria-label="Hero Slide indicators">
            {siteConfig.heroSlides.map((slide, idx) => (
              <button
                key={slide.id}
                type="button"
                className={`hero-pag-bar ${idx === currentSlide ? 'active' : ''}`}
                onClick={() => setCurrentSlide(idx)}
                aria-label={`Go to slide ${idx + 1}: ${slide.tag}`}
                role="tab"
                aria-selected={idx === currentSlide}
              >
                <div className="hero-pag-bar-fill" />
              </button>
            ))}
          </div>

          {/* Previous / Next Arrow Controls (Desktop) & Scroll Down (Mobile) */}
          <div className="hero-arrows">
            <button
              type="button"
              className="hero-arrow-btn"
              onClick={goToPrev}
              aria-label="Previous Slide"
            >
              <ChevronLeft size={22} />
            </button>
            <button
              type="button"
              className="hero-arrow-btn"
              onClick={goToNext}
              aria-label="Next Slide"
            >
              <ChevronRight size={22} />
            </button>
          </div>
          <button
            type="button"
            className="hero-mobile-scroll-btn"
            onClick={handleScrollDown}
            aria-label="Scroll to next section"
          >
            <ArrowDown size={20} strokeWidth={1.6} />
          </button>
        </div>
      </div>
    </section>
  );
};
