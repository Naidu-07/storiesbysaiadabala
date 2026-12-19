import React, { useState, useMemo, useCallback, useRef, useEffect, useLayoutEffect, Suspense } from 'react';
import {
  Camera,
  ArrowRight,
  ArrowUpRight,
  Layers,
  ChevronDown,
} from 'lucide-react';
import { portfolioCategories } from '../data/portfolioData';
import { ResponsiveImage } from './ResponsiveImage';
import { canPrefetch, prefetchImage } from '../utils/imageHelper';

const loadCategoryDetails = () =>
  import('./CategoryDetails').then((m) => ({ default: m.CategoryDetails }));

const CategoryDetails = React.lazy(loadCategoryDetails);

const FILTER_TABS = [
  { id: 'all', label: 'All Collections' },
  { id: 'wedding-photography', label: 'Weddings' },
  { id: 'bride-groom-portraits', label: 'Bridal Portraits' },
  { id: 'pre-wedding-photography', label: 'Pre-Wedding' },
  { id: 'engagement-photography', label: 'Engagements' },
  { id: 'maternity-photography', label: 'Maternity' },
  { id: 'baby-family-photography', label: 'Family' },
  { id: 'portrait-lifestyle', label: 'Portraits' },
  { id: 'event-photography', label: 'Events' },
  { id: 'photo-editing', label: 'Retouching' },
];

function getCircularOffset(index, activeIndex, total) {
  if (total <= 1) return index - activeIndex;
  const half = total / 2;
  let diff = (((index - activeIndex) % total) + total) % total;
  if (diff > half) diff -= total;
  return diff;
}

export const PortfolioSection = ({ selectedCategoryFromHero, onResetCategoryTarget }) => {
  const [activeFilter, setActiveFilter] = useState('all');
  const [selectedCategoryModal, setSelectedCategoryModal] = useState(null);

  // Desktop curved arc state (continuous real-time mouse/trackpad sliding)
  const [desktopIndex, setDesktopIndex] = useState(0);
  const [dragPx, setDragPx] = useState(0);
  const [isDraggingDesktop, setIsDraggingDesktop] = useState(false);
  const [stageWidth, setStageWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1440
  );

  const stageRef = useRef(null);
  const cardRefs = useRef([]);
  const scrollRevealRef = useRef(1);
  const scrollTargetRef = useRef(1);
  const scrollAnimRafRef = useRef(null);
  const animParamsRef = useRef({
    virtualDesktopIndex: 0,
    totalDesktop: 0,
    stepPx: 300,
    isDraggingDesktop: false,
  });
  const dragSessionRef = useRef({
    active: false,
    startX: 0,
    lastX: 0,
    lastTime: 0,
    velocity: 0,
    currentPx: 0,
  });
  const didDragRef = useRef(false);
  const wheelSnapTimerRef = useRef(null);
  const dragPxRef = useRef(0);

  // Mobile horizontal slider index
  const [mobileSlideIndex, setMobileSlideIndex] = useState(0);
  const sliderRef = useRef(null);
  const scrollRafRef = useRef(null);

  // Track full-bleed stage width so 5 cards span edge-to-edge on any desktop size
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const updateWidth = () => {
      const w = el.clientWidth || window.innerWidth;
      if (w > 0) setStageWidth(w);
    };
    updateWidth();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateWidth);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, []);

  const cardWidth = useMemo(
    () => Math.round(Math.max(245, Math.min(340, stageWidth * 0.208))),
    [stageWidth]
  );
  const cardHeight = useMemo(() => Math.round(cardWidth * 1.24), [cardWidth]);
  const stepPx = useMemo(() => Math.round(cardWidth * 1.12), [cardWidth]);

  // If passed from hero slide click, open modal
  useEffect(() => {
    if (selectedCategoryFromHero) {
      const match = portfolioCategories.find((cat) => cat.slug === selectedCategoryFromHero);
      if (match) {
        setSelectedCategoryModal(match);
      }
      if (onResetCategoryTarget) onResetCategoryTarget();
    }
  }, [selectedCategoryFromHero, onResetCategoryTarget]);

  const filteredCategories = useMemo(
    () =>
      activeFilter === 'all'
        ? portfolioCategories
        : portfolioCategories.filter((cat) => cat.slug === activeFilter),
    [activeFilter]
  );

  // Reset desktop & mobile indices when filter changes
  useEffect(() => {
    setDesktopIndex(0);
    setDragPx(0);
    dragPxRef.current = 0;
    setIsDraggingDesktop(false);
    setMobileSlideIndex(0);
    if (sliderRef.current) {
      sliderRef.current.scrollTo({ left: 0, behavior: 'auto' });
    }
  }, [activeFilter]);

  const totalDesktop = filteredCategories.length;
  const virtualDesktopIndex =
    totalDesktop > 1 ? desktopIndex - dragPx / stepPx : 0;
  const highlightedDesktopIndex =
    totalDesktop > 1
      ? ((Math.round(virtualDesktopIndex) % totalDesktop) + totalDesktop) % totalDesktop
      : 0;
  const activeDesktopCategory =
    filteredCategories[highlightedDesktopIndex] || filteredCategories[0];

  const applyScrollTransforms = useCallback((reveal) => {
    const stageEl = stageRef.current;
    const {
      virtualDesktopIndex: vIdx,
      totalDesktop: total,
      stepPx: step,
    } = animParamsRef.current;
    if (!stageEl || total === 0) return;

    const isMobileOrDisabled = typeof window !== 'undefined' && window.innerWidth <= 768;
    const effectiveReveal = isMobileOrDisabled ? 1 : reveal;
    const isScrollAnimating = effectiveReveal < 0.996;
    stageEl.classList.toggle('is-scroll-animating', isScrollAnimating);

    // Smooth cubic ease-out for fluid unfold from fanned stack to full curved arc
    const eased = isScrollAnimating ? 1 - Math.pow(1 - effectiveReveal, 3) : 1;
    const spreadFactor = isScrollAnimating ? 0.14 + 0.86 * eased : 1;
    const sinPhase = isScrollAnimating ? Math.sin(eased * Math.PI) : 0;

    for (let idx = 0; idx < total; idx++) {
      const cardEl = cardRefs.current[idx];
      if (!cardEl) continue;
      const offset = getCircularOffset(idx, vIdx, total);
      const absOffset = Math.abs(offset);
      const isCenter = absOffset < 0.08;

      const rotY = offset * -12 * eased;
      const tz = Math.pow(absOffset, 1.5) * 48 * eased;
      const tx = offset * step * (1 - 0.025 * absOffset) * spreadFactor;
      const foldTiltZ = isScrollAnimating ? offset * -4.2 * sinPhase : 0;
      const cardScale = isScrollAnimating
        ? (isCenter ? 1 + 0.05 * (1 - eased) : 0.9 + 0.1 * eased)
        : 1;

      cardEl.style.transform = `translate3d(${tx}px, 0px, ${tz}px) rotateY(${rotY}deg) rotateZ(${foldTiltZ}deg) scale(${cardScale})`;
    }
  }, []);

  animParamsRef.current = {
    virtualDesktopIndex,
    totalDesktop,
    stepPx,
    isDraggingDesktop,
  };

  // Re-apply transforms whenever carousel index, drag, card sizing, or filter changes
  useLayoutEffect(() => {
    applyScrollTransforms(scrollRevealRef.current);
  }, [virtualDesktopIndex, totalDesktop, stepPx, cardWidth, cardHeight, isDraggingDesktop, applyScrollTransforms]);

  // GPU-direct desktop scroll-linked unfold/gather animation (zero React re-renders during scroll)
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) {
      scrollRevealRef.current = 1;
      applyScrollTransforms(1);
      return undefined;
    }

    let lastTime = performance.now();

    const computeTargetReveal = () => {
      const el = stageRef.current;
      if (!el || window.innerWidth <= 768) return 1;
      const vh = window.innerHeight || 900;
      const rect = el.getBoundingClientRect();
      const stageCenterY = rect.top + rect.height / 2;

      const enterStart = vh * 1.04;
      const enterEnd = vh * 0.54;
      const exitStart = vh * 0.36;
      const exitEnd = 30;

      if (stageCenterY > enterEnd) {
        const raw = (enterStart - stageCenterY) / Math.max(1, enterStart - enterEnd);
        return Math.max(0, Math.min(1, raw));
      }
      if (rect.bottom < exitStart) {
        const raw = (rect.bottom - exitEnd) / Math.max(1, exitStart - exitEnd);
        return Math.max(0, Math.min(1, raw));
      }
      return 1;
    };

    const tick = (now) => {
      const dt = Math.min(0.05, Math.max(0.004, (now - lastTime) / 1000));
      lastTime = now;

      const nextTarget = computeTargetReveal();
      scrollTargetRef.current = nextTarget;
      const curr = scrollRevealRef.current;
      const diff = nextTarget - curr;

      if (Math.abs(diff) <= 0.0015) {
        scrollAnimRafRef.current = null;
        if (curr !== nextTarget) {
          scrollRevealRef.current = nextTarget;
          applyScrollTransforms(nextTarget);
        }
        return;
      }

      // Frame-rate-independent exponential smoothing for silky wheel & trackpad motion
      const alpha = 1 - Math.exp(-15 * dt);
      const nextVal = curr + diff * alpha;
      scrollRevealRef.current = nextVal;
      applyScrollTransforms(nextVal);
      scrollAnimRafRef.current = window.requestAnimationFrame(tick);
    };

    const scheduleTick = () => {
      const target = computeTargetReveal();
      scrollTargetRef.current = target;
      if (Math.abs(target - scrollRevealRef.current) > 0.0015 && scrollAnimRafRef.current === null) {
        lastTime = performance.now();
        scrollAnimRafRef.current = window.requestAnimationFrame(tick);
      }
    };

    const initial = computeTargetReveal();
    scrollRevealRef.current = initial;
    scrollTargetRef.current = initial;
    applyScrollTransforms(initial);

    window.addEventListener('scroll', scheduleTick, { passive: true });
    window.addEventListener('resize', scheduleTick, { passive: true });
    return () => {
      window.removeEventListener('scroll', scheduleTick);
      window.removeEventListener('resize', scheduleTick);
      if (scrollAnimRafRef.current !== null) {
        window.cancelAnimationFrame(scrollAnimRafRef.current);
        scrollAnimRafRef.current = null;
      }
    };
  }, [applyScrollTransforms]);

  const goToDesktopSlide = useCallback((idx) => {
    if (totalDesktop <= 1) return;
    setDragPx(0);
    dragPxRef.current = 0;
    setDesktopIndex(idx);
  }, [totalDesktop]);

  // Real-time window-tracked mouse/pointer drag for desktop curved stage
  const handleStagePointerDown = useCallback((e) => {
    if (e.button !== 0 || totalDesktop <= 1) return;
    if (e.target.closest('button')) return;
    if (wheelSnapTimerRef.current) {
      clearTimeout(wheelSnapTimerRef.current);
      wheelSnapTimerRef.current = null;
    }
    didDragRef.current = false;
    dragSessionRef.current = {
      active: true,
      startX: e.clientX - dragPxRef.current,
      lastX: e.clientX,
      lastTime: performance.now(),
      velocity: 0,
      currentPx: dragPxRef.current,
    };
    setIsDraggingDesktop(true);
  }, [totalDesktop]);

  useEffect(() => {
    if (!isDraggingDesktop) return;

    const handleWindowPointerMove = (e) => {
      const session = dragSessionRef.current;
      if (!session.active) return;
      const now = performance.now();
      const dt = Math.max(8, now - session.lastTime);
      const instantVel = (e.clientX - session.lastX) / dt;
      session.velocity = session.velocity * 0.65 + instantVel * 0.35;
      session.lastX = e.clientX;
      session.lastTime = now;

      const nextPx = e.clientX - session.startX;
      if (Math.abs(nextPx - session.currentPx) > 4) {
        didDragRef.current = true;
      }
      session.currentPx = nextPx;
      dragPxRef.current = nextPx;
      setDragPx(nextPx);
    };

    const finishDrag = () => {
      const session = dragSessionRef.current;
      if (!session.active) return;
      session.active = false;
      const px = session.currentPx;
      const flickSteps = Math.abs(session.velocity) > 0.35 ? Math.sign(-session.velocity) : 0;
      let stepDelta = Math.round(-px / stepPx);
      if (stepDelta === 0 && Math.abs(px) > 28) {
        stepDelta = px < 0 ? 1 : -1;
      } else if (stepDelta === 0 && flickSteps !== 0 && Math.abs(px) > 10) {
        stepDelta = flickSteps;
      }

      if (totalDesktop > 1 && stepDelta !== 0) {
        setDesktopIndex((prev) => (((prev + stepDelta) % totalDesktop) + totalDesktop) % totalDesktop);
      }
      dragPxRef.current = 0;
      setDragPx(0);
      setIsDraggingDesktop(false);

      // Keep didDragRef set through the immediate post-pointerup click event
      window.setTimeout(() => {
        didDragRef.current = false;
      }, 60);
    };

    window.addEventListener('pointermove', handleWindowPointerMove);
    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', finishDrag);
    return () => {
      window.removeEventListener('pointermove', handleWindowPointerMove);
      window.removeEventListener('pointerup', finishDrag);
      window.removeEventListener('pointercancel', finishDrag);
    };
  }, [isDraggingDesktop, stepPx, totalDesktop]);

  // Smooth horizontal trackpad / shift-wheel sliding over the curved stage
  useEffect(() => {
    const el = stageRef.current;
    if (!el || totalDesktop <= 1) return;

    const handleWheel = (e) => {
      const absX = Math.abs(e.deltaX);
      const absY = Math.abs(e.deltaY);
      const isHorizontal = (absX > absY && absX > 2) || (e.shiftKey && absY > 2);
      if (!isHorizontal) return;

      e.preventDefault();
      const delta = absX > absY ? e.deltaX : e.deltaY;
      setIsDraggingDesktop(true);
      const nextPx = dragPxRef.current - delta;
      dragPxRef.current = nextPx;
      setDragPx(nextPx);

      if (wheelSnapTimerRef.current) {
        clearTimeout(wheelSnapTimerRef.current);
      }
      wheelSnapTimerRef.current = window.setTimeout(() => {
        wheelSnapTimerRef.current = null;
        const stepDelta = Math.round(-dragPxRef.current / stepPx);
        if (stepDelta !== 0) {
          setDesktopIndex((prev) => (((prev + stepDelta) % totalDesktop) + totalDesktop) % totalDesktop);
        }
        dragPxRef.current = 0;
        setDragPx(0);
        setIsDraggingDesktop(false);
      }, 130);
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', handleWheel);
      if (wheelSnapTimerRef.current) {
        clearTimeout(wheelSnapTimerRef.current);
      }
    };
  }, [stepPx, totalDesktop]);

  // Mobile scroll-snap helpers
  const scrollToSlide = useCallback((targetIndex) => {
    const container = sliderRef.current;
    if (!container) return;
    const cards = container.children;
    const clamped = Math.max(0, Math.min(targetIndex, cards.length - 1));
    const targetCard = cards[clamped];
    if (targetCard) {
      const left = targetCard.offsetLeft - (container.clientWidth - targetCard.clientWidth) / 2;
      container.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
      setMobileSlideIndex(clamped);
    }
  }, []);

  const handleSliderScroll = useCallback(() => {
    if (scrollRafRef.current !== null) return;
    scrollRafRef.current = window.requestAnimationFrame(() => {
      scrollRafRef.current = null;
      const container = sliderRef.current;
      if (!container) return;
      const cards = container.children;
      if (!cards.length) return;
      const center = container.scrollLeft + container.clientWidth / 2;
      let closestIdx = 0;
      let minDist = Infinity;
      for (let i = 0; i < cards.length; i++) {
        const cardCenter = cards[i].offsetLeft + cards[i].clientWidth / 2;
        const dist = Math.abs(cardCenter - center);
        if (dist < minDist) {
          minDist = dist;
          closestIdx = i;
        }
      }
      setMobileSlideIndex((prev) => (prev !== closestIdx ? closestIdx : prev));
    });
  }, []);

  useEffect(() => {
    return () => {
      if (scrollRafRef.current !== null) {
        window.cancelAnimationFrame(scrollRafRef.current);
      }
    };
  }, []);

  // Intelligently prefetch modal chunk + banner & first 2 thumbnails on hover/focus
  const handlePrefetchCategory = useCallback((category) => {
    loadCategoryDetails();
    if (!canPrefetch() || !category) return;
    if (category.coverImage) {
      prefetchImage(category.coverImage, 1280);
    }
    const firstImages = category.projects?.[0]?.images?.slice(0, 2) || [];
    for (const img of firstImages) {
      if (img?.url) prefetchImage(img.url, 480);
    }
  }, []);

  const handleCloseModal = useCallback(() => {
    setSelectedCategoryModal(null);
  }, []);

  return (
    <section id="portfolio" className="section section-deep">
      <div className="container">
        {/* Section Header */}
        <div className="section-header">
          <span className="section-tag">
            <Camera size={14} />
            <span>What we Capture</span>
          </span>
          <h2 className="section-title">A Collection of Stories</h2>
          <p className="section-subtitle">
            Explore moments, celebrations, and human stories captured through our lens with artistic depth, genuine emotion, and timeless color science.
          </p>
        </div>
      </div>

      {/* Full-Screen Width Desktop 3D Curved Panoramic Arc Carousel (Visible > 768px only) */}
      <div className="portfolio-curved-wrapper">
        <div className="container">
          <div className="portfolio-curved-topbar">
            <div className="portfolio-desktop-select-box">
              <select
                id="portfolio-desktop-filter"
                className="portfolio-desktop-select"
                value={activeFilter}
                onChange={(e) => setActiveFilter(e.target.value)}
                aria-label="Filter Portfolio Category"
              >
                {FILTER_TABS.map((tab) => (
                  <option key={tab.id} value={tab.id}>
                    {tab.label}
                  </option>
                ))}
              </select>
              <ChevronDown size={15} className="portfolio-desktop-select-icon" aria-hidden="true" />
            </div>
          </div>
        </div>

        <div
          ref={stageRef}
          className={`portfolio-curved-stage ${isDraggingDesktop ? 'is-dragging' : ''}`}
          style={{ height: `${Math.round(cardHeight * 1.18)}px` }}
          onPointerDown={handleStagePointerDown}
          onDragStart={(e) => e.preventDefault()}
          role="region"
          aria-label="Portfolio Curved Showcase"
        >
          {filteredCategories.map((category, idx) => {
            const offset = getCircularOffset(idx, virtualDesktopIndex, totalDesktop);
            const absOffset = Math.abs(offset);
            const isVisible = absOffset <= 3.35;
            const isCenter = Math.abs(offset) < 0.08;

            const rotY = offset * -12;
            const tz = Math.pow(absOffset, 1.5) * 48;
            const tx = offset * stepPx * (1 - 0.025 * absOffset);
            const zIndex = 30 - Math.round(absOffset * 4);
            const opacity = !isVisible
              ? 0
              : absOffset <= 2.35
                ? 1
                : Math.max(0, 1 - (absOffset - 2.35));

            return (
              <article
                key={category.id}
                ref={(el) => {
                  cardRefs.current[idx] = el;
                }}
                className={`portfolio-curved-card ${isCenter ? 'is-center' : ''}`}
                style={{
                  width: `${cardWidth}px`,
                  height: `${cardHeight}px`,
                  transform: `translate3d(${tx}px, 0px, ${tz}px) rotateY(${rotY}deg)`,
                  opacity,
                  zIndex,
                  pointerEvents: absOffset <= 2.6 ? 'auto' : 'none',
                }}
                onClick={() => {
                  if (didDragRef.current) return;
                  if (isCenter) {
                    setSelectedCategoryModal(category);
                  } else {
                    setDesktopIndex(idx);
                  }
                }}
                onMouseEnter={() => handlePrefetchCategory(category)}
                onFocus={() => handlePrefetchCategory(category)}
                tabIndex={absOffset <= 2.2 ? 0 : -1}
                role="button"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    if (isCenter) setSelectedCategoryModal(category);
                    else setDesktopIndex(idx);
                  } else if (e.key === 'ArrowRight') {
                    e.preventDefault();
                    stepDesktop(1);
                  } else if (e.key === 'ArrowLeft') {
                    e.preventDefault();
                    stepDesktop(-1);
                  }
                }}
                aria-label={isCenter ? `Explore ${category.title} collection` : `Focus ${category.title}`}
              >
                <ResponsiveImage
                  src={category.coverImage}
                  alt={category.title}
                  className="portfolio-curved-img"
                  sizes="(min-width: 769px) 768px, 84vw"
                  maxWidth={1280}
                  defaultWidth={768}
                  loading={absOffset <= 2.6 ? 'eager' : 'lazy'}
                  decoding="async"
                />
                <div className="portfolio-curved-vignette" />

                <div className="portfolio-curved-frame-badge">
                  <Layers size={12} />
                  <span>{category.photoCount}+ Frames</span>
                </div>

                <button
                  type="button"
                  className="portfolio-curved-open-pill"
                  onClick={(e) => {
                    e.stopPropagation();
                    setDesktopIndex(idx);
                    setSelectedCategoryModal(category);
                  }}
                  aria-label={`Open ${category.title}`}
                >
                  <ArrowUpRight size={16} />
                </button>
              </article>
            );
          })}
        </div>

        {/* Active Card Metadata & Progress Line Below Curved Arc */}
        {activeDesktopCategory && (
          <div className="container">
            <div className="portfolio-curved-caption">
              <div className="portfolio-curved-meta">
                STARTS FROM {activeDesktopCategory.startingPrice}
              </div>
              <h3 className="portfolio-curved-title">{activeDesktopCategory.title}</h3>
              <p className="portfolio-curved-desc">{activeDesktopCategory.shortDesc}</p>

              <button
                type="button"
                className="btn btn-outline-gold btn-sm portfolio-curved-cta"
                onClick={() => setSelectedCategoryModal(activeDesktopCategory)}
              >
                <span>Explore Collection</span>
                <ArrowRight size={15} />
              </button>

              {totalDesktop > 1 && (
                <div className="portfolio-curved-dots-wrap">
                  <div className="portfolio-curved-dots" role="tablist" aria-label="Portfolio Slide Indicators">
                    {filteredCategories.map((cat, idx) => (
                      <button
                        key={cat.id}
                        type="button"
                        className={`portfolio-curved-dot ${idx === highlightedDesktopIndex ? 'active' : ''}`}
                        onClick={() => goToDesktopSlide(idx)}
                        aria-label={`Go to ${cat.title}`}
                        role="tab"
                        aria-selected={idx === highlightedDesktopIndex}
                      />
                    ))}
                  </div>
                  <p className="portfolio-curved-hint">
                    Slide with mouse, drag, or click a dot to explore
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="container">
        {/* Mobile Category Dropdown (Visible only <= 768px) */}
        <div className="portfolio-mobile-dropdown-wrap">
          <label htmlFor="portfolio-mobile-filter" className="portfolio-mobile-dropdown-label">
            Select Category
          </label>
          <div className="portfolio-mobile-select-box">
            <select
              id="portfolio-mobile-filter"
              className="portfolio-mobile-select"
              value={activeFilter}
              onChange={(e) => setActiveFilter(e.target.value)}
              aria-label="Select Portfolio Category"
            >
              {FILTER_TABS.map((tab) => (
                <option key={tab.id} value={tab.id}>
                  {tab.label}
                </option>
              ))}
            </select>
            <ChevronDown size={18} className="portfolio-mobile-select-icon" aria-hidden="true" />
          </div>
        </div>

        {/* Mobile Horizontal Snap Slider (Visible only <= 768px) */}
        <div
          ref={sliderRef}
          className={`portfolio-grid ${filteredCategories.length === 1 ? 'is-single' : ''}`}
          onScroll={handleSliderScroll}
        >
          {filteredCategories.map((category) => (
            <article
              key={category.id}
              className="portfolio-card"
              onClick={() => setSelectedCategoryModal(category)}
              onMouseEnter={() => handlePrefetchCategory(category)}
              onFocus={() => handlePrefetchCategory(category)}
              tabIndex={0}
              role="button"
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelectedCategoryModal(category);
                }
              }}
              aria-label={`Explore ${category.title} collection`}
            >
              <div className="portfolio-card-media">
                <ResponsiveImage
                  src={category.coverImage}
                  alt={category.title}
                  className="portfolio-card-img"
                  sizes="(max-width: 768px) 100vw, 420px"
                  maxWidth={768}
                  defaultWidth={480}
                  loading="lazy"
                  decoding="async"
                />
                <div className="portfolio-card-overlay-gradient" />

                <div className="portfolio-card-badge">
                  <Layers size={13} />
                  <span>{category.photoCount}+ Frames</span>
                </div>
              </div>

              <div className="portfolio-card-body">
                <div className="portfolio-card-text-group">
                  <h3 className="portfolio-card-title">{category.title}</h3>
                  <p className="portfolio-card-desc">{category.shortDesc}</p>
                </div>

                <div className="portfolio-card-footer">
                  <div className="portfolio-card-price">
                    Starts from <strong>{category.startingPrice}</strong>
                  </div>

                  <span className="portfolio-card-action">
                    <span>Explore Collection</span>
                    <ArrowRight size={15} />
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>

        {/* Minimal Mobile Carousel Pagination Dots (Hidden on Desktop/Tablet) */}
        {filteredCategories.length > 1 && (
          <div className="portfolio-mobile-controls" aria-label="Portfolio Slider Pagination">
            <div className="portfolio-mobile-dots" role="tablist" aria-label="Portfolio Slide Indicators">
              {filteredCategories.map((cat, idx) => (
                <button
                  key={cat.id}
                  type="button"
                  className={`portfolio-mobile-dot ${idx === mobileSlideIndex ? 'active' : ''}`}
                  onClick={() => scrollToSlide(idx)}
                  aria-label={`Go to ${cat.title}`}
                  role="tab"
                  aria-selected={idx === mobileSlideIndex}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Expanded Category Details Modal (Lazy-loaded) */}
      {selectedCategoryModal && (
        <Suspense fallback={null}>
          <CategoryDetails
            category={selectedCategoryModal}
            onClose={handleCloseModal}
          />
        </Suspense>
      )}
    </section>
  );
};
