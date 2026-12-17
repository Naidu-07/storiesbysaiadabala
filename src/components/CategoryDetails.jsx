import React, { useState, useEffect, useMemo, useCallback, useRef, Suspense } from 'react';
import { X, MessageCircle, MapPin, Calendar, Sparkles, Maximize2, ArrowUpRight, Clock } from 'lucide-react';
import { ProjectGallery } from './ProjectGallery';
import { ResponsiveImage } from './ResponsiveImage';
import { sendCategoryEnquiry, sendPackageEnquiry } from '../utils/whatsapp';

const Lightbox = React.lazy(() =>
  import('./Lightbox').then((m) => ({ default: m.Lightbox }))
);

export const CategoryDetails = ({ category, onClose }) => {
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [mobileActivePhotoIdx, setMobileActivePhotoIdx] = useState(0);
  const [selectedMobilePkgIdx, setSelectedMobilePkgIdx] = useState(null);
  const modalOverlayRef = useRef(null);
  const modalContentRef = useRef(null);
  const filmstripTrackRef = useRef(null);
  const mobileTouchStartXRef = useRef(null);
  const pkgDetailRef = useRef(null);

  // Combine all images from projects within this category
  const allImages = useMemo(
    () => (category?.projects ? category.projects.flatMap((p) => p.images || []) : []),
    [category]
  );

  useEffect(() => {
    document.body.classList.add('modal-open');

    const handleEsc = (e) => {
      if (e.key === 'Escape' && !lightboxOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);

    return () => {
      document.body.classList.remove('modal-open');
      window.removeEventListener('keydown', handleEsc);
    };
  }, [onClose, lightboxOpen]);

  useEffect(() => {
    setMobileActivePhotoIdx(0);
    setSelectedMobilePkgIdx(null);
    if (filmstripTrackRef.current) {
      filmstripTrackRef.current.scrollTo({ left: 0, behavior: 'auto' });
    }
  }, [category]);

  useEffect(() => {
    if (selectedMobilePkgIdx === null) return undefined;
    const timer = window.setTimeout(() => {
      const detailEl = pkgDetailRef.current;
      const cardEl = modalContentRef.current;
      if (!detailEl) return;
      if (cardEl && cardEl.scrollHeight > cardEl.clientHeight) {
        const targetTop = detailEl.offsetTop + detailEl.offsetHeight - cardEl.clientHeight + 16;
        cardEl.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
      } else {
        detailEl.scrollIntoView({ behavior: 'smooth', block: 'end' });
      }
    }, 60);
    return () => window.clearTimeout(timer);
  }, [selectedMobilePkgIdx]);

  const selectMobilePhoto = useCallback((idx) => {
    if (allImages.length === 0) return;
    const clamped = Math.max(0, Math.min(idx, allImages.length - 1));
    setMobileActivePhotoIdx(clamped);
    const track = filmstripTrackRef.current;
    const thumb = track?.children?.[clamped];
    if (thumb?.scrollIntoView) {
      thumb.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
    }
  }, [allImages.length]);

  const handleMobileHeroTouchStart = useCallback((e) => {
    mobileTouchStartXRef.current = e.touches?.[0]?.clientX ?? null;
  }, []);

  const handleMobileHeroTouchEnd = useCallback((e) => {
    if (mobileTouchStartXRef.current === null) return;
    const endX = e.changedTouches?.[0]?.clientX;
    if (typeof endX !== 'number') return;
    const deltaX = endX - mobileTouchStartXRef.current;
    mobileTouchStartXRef.current = null;
    if (Math.abs(deltaX) > 40 && allImages.length > 1) {
      if (deltaX < 0) {
        selectMobilePhoto((mobileActivePhotoIdx + 1) % allImages.length);
      } else {
        selectMobilePhoto((mobileActivePhotoIdx - 1 + allImages.length) % allImages.length);
      }
    }
  }, [allImages.length, mobileActivePhotoIdx, selectMobilePhoto]);

  const handlePhotoClick = useCallback((index) => {
    setLightboxIndex(index);
    setLightboxOpen(true);
  }, []);

  const handleNextPhoto = useCallback(() => {
    setLightboxIndex((prev) => (prev + 1) % allImages.length);
  }, [allImages.length]);

  const handlePrevPhoto = useCallback(() => {
    setLightboxIndex((prev) => (prev - 1 + allImages.length) % allImages.length);
  }, [allImages.length]);

  const handleCloseLightbox = useCallback(() => {
    setLightboxOpen(false);
  }, []);

  if (!category) return null;

  return (
    <>
      <div
        ref={modalOverlayRef}
        className="category-modal-overlay"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        role="dialog"
        aria-modal="true"
        aria-label={`${category.title} Details`}
      >
        <div ref={modalContentRef} className="category-modal-content">
          {/* Category Banner Hero (Desktop: full banner; Mobile: clean title + separate close button) */}
          <div className="category-modal-hero">
            <ResponsiveImage
              src={category.coverImage}
              alt={category.title}
              className="category-modal-cover-img"
              sizes="(max-width: 1100px) 100vw, 1100px"
              maxWidth={1920}
              defaultWidth={1280}
              loading="eager"
              decoding="async"
              fetchPriority="high"
            />
            <div className="category-modal-hero-overlay">
              <span className="section-tag category-modal-hero-tag" style={{ marginBottom: '8px' }}>
                <Sparkles size={14} />
                <span>Featured Collection</span>
              </span>
              <h2 className="category-modal-title">
                {category.title}
              </h2>
              <p className="category-modal-hero-tagline" style={{ color: 'var(--text-light)', fontSize: '1.1rem', maxWidth: '640px' }}>
                {category.tagline}
              </p>
            </div>

            {/* Close Button (absolute on Desktop, flex item on Mobile so it never mixes with title) */}
            <button
              type="button"
              className="category-modal-close-btn"
              onClick={onClose}
              aria-label="Close Details Modal"
            >
              <X size={24} />
            </button>
          </div>

          <div className="category-modal-body">
            {/* Mobile Filmstrip Showcase & Packages Grid (Visible only <= 768px) */}
            <div className="category-mobile-filmstrip-view">
              {allImages.length > 0 && (() => {
                const activeImg = allImages[mobileActivePhotoIdx] || allImages[0];
                return (
                  <div className="category-mobile-filmstrip">
                    <div
                      className="category-mobile-featured-frame"
                      onClick={() => handlePhotoClick(mobileActivePhotoIdx)}
                      onTouchStart={handleMobileHeroTouchStart}
                      onTouchEnd={handleMobileHeroTouchEnd}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handlePhotoClick(mobileActivePhotoIdx);
                        }
                      }}
                      aria-label={`Inspect photo ${mobileActivePhotoIdx + 1} of ${allImages.length} in full screen`}
                    >
                      <ResponsiveImage
                        key={activeImg.id || activeImg.url}
                        src={activeImg.url}
                        alt={activeImg.alt || category.title}
                        className="category-mobile-featured-img"
                        sizes="(max-width: 768px) 92vw, 600px"
                        maxWidth={1280}
                        defaultWidth={768}
                        loading="eager"
                        decoding="async"
                      />
                      <span className="category-mobile-featured-pill" aria-hidden="true">
                        <Maximize2 size={14} />
                      </span>
                    </div>

                    {allImages.length > 1 && (
                      <div
                        ref={filmstripTrackRef}
                        className="category-mobile-thumbs-strip"
                        role="tablist"
                        aria-label="Gallery Thumbnails"
                      >
                        {allImages.map((img, idx) => {
                          const isActive = idx === mobileActivePhotoIdx;
                          return (
                            <button
                              key={img.id || idx}
                              type="button"
                              role="tab"
                              aria-selected={isActive}
                              className={`category-mobile-thumb-btn ${isActive ? 'is-active' : ''}`}
                              onClick={() => selectMobilePhoto(idx)}
                              aria-label={`View photo ${idx + 1} of ${allImages.length}`}
                            >
                              <ResponsiveImage
                                src={img.url}
                                alt={img.alt || `${category.title} ${idx + 1}`}
                                className="category-mobile-thumb-img"
                                sizes="96px"
                                maxWidth={480}
                                defaultWidth={480}
                                loading={idx < 6 ? 'eager' : 'lazy'}
                                decoding="async"
                              />
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })()}

              {category.samplePackages && category.samplePackages.length > 0 && (
                <div className="category-mobile-packages-section">
                  <div className="category-mobile-packages-head">
                    <span>The Packages</span>
                    <span>
                      {String(category.samplePackages.length).padStart(2, '0')}{' '}
                      {category.samplePackages.length === 1 ? 'Option' : 'Options'}
                    </span>
                  </div>

                  <div
                    className={`category-mobile-packages-grid ${
                      category.samplePackages.length === 1 ? 'is-single' : ''
                    }`}
                  >
                    {category.samplePackages.map((pkg, idx) => {
                      const isSelected = selectedMobilePkgIdx === idx;
                      return (
                        <button
                          key={idx}
                          type="button"
                          className={`category-mobile-pkg-card ${isSelected ? 'is-selected' : ''}`}
                          onClick={() =>
                            setSelectedMobilePkgIdx((prev) => (prev === idx ? null : idx))
                          }
                          aria-expanded={isSelected}
                        >
                          <div className="category-mobile-pkg-card-top">
                            <span className="category-mobile-pkg-card-name">{pkg.name}</span>
                            <span className="category-mobile-pkg-card-price">{pkg.price}</span>
                          </div>
                          <div className="category-mobile-pkg-card-foot">
                            <span>Details</span>
                            <ArrowUpRight size={13} />
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {selectedMobilePkgIdx !== null && category.samplePackages[selectedMobilePkgIdx] && (() => {
                    const activePkg = category.samplePackages[selectedMobilePkgIdx];
                    return (
                      <div ref={pkgDetailRef} className="category-mobile-pkg-detail-box">
                        <div className="category-mobile-pkg-detail-head">
                          <div>
                            <div className="category-mobile-pkg-detail-name">{activePkg.name}</div>
                            <div className="category-mobile-pkg-detail-duration">
                              <Clock size={13} />
                              <span>{activePkg.duration}</span>
                            </div>
                          </div>
                          <button
                            type="button"
                            className="category-mobile-pkg-detail-close"
                            onClick={() => setSelectedMobilePkgIdx(null)}
                            aria-label="Close package details"
                          >
                            <X size={15} />
                          </button>
                        </div>

                        <p className="category-mobile-pkg-detail-desc">{activePkg.deliverables}</p>

                        <button
                          type="button"
                          className="btn btn-outline-gold btn-sm category-package-cta"
                          onClick={() =>
                            sendPackageEnquiry(activePkg.name, category.title, activePkg.price)
                          }
                        >
                          <MessageCircle size={15} />
                          <span>Enquire About {activePkg.name}</span>
                        </button>
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>

            {/* Description & WhatsApp Quick CTA (Desktop only; hidden on mobile <= 768px) */}
            <div
              className="category-modal-about"
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '20px',
                paddingBottom: '28px',
                borderBottom: '1px solid var(--border-subtle)',
                marginBottom: '36px'
              }}
            >
              <div style={{ maxWidth: '680px' }}>
                <h3 style={{ fontSize: '1.4rem', marginBottom: '8px' }}>About This Service</h3>
                <p style={{ fontSize: '1.02rem', lineHeight: '1.7' }}>{category.shortDesc}</p>
                <div style={{ marginTop: '10px', fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                  Indicative Starting Investment:{' '}
                  <strong style={{ color: 'var(--gold-primary)', fontSize: '1.1rem' }}>
                    {category.startingPrice}
                  </strong>
                </div>
              </div>

              <button
                type="button"
                className="btn btn-primary"
                onClick={() => sendCategoryEnquiry(category.title, category.startingPrice)}
              >
                <MessageCircle size={18} />
                <span>Discuss {category.title} on WhatsApp</span>
              </button>
            </div>

            {/* Sample Pricing Packages */}
            {category.samplePackages && category.samplePackages.length > 0 && (
              <div className="category-packages-section" style={{ marginBottom: '48px' }}>
                <div className="category-modal-packages-header" style={{ marginBottom: '20px' }}>
                  <span className="section-tag">Sample Packages</span>
                  <h3 style={{ fontSize: '1.6rem' }}>Available Service Tiers</h3>
                  <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                    *These are demonstration estimates. Final quotes are tailored to your destination, hours, and custom deliverables.
                  </p>
                </div>

                {/* Desktop Packages Grid (Unchanged) */}
                <div className="category-modal-packages-grid">
                  {category.samplePackages.map((pkg, i) => (
                    <div key={i} className="category-package-card">
                      <div>
                        <div className="category-package-name">{pkg.name}</div>
                        <div className="category-package-price">{pkg.price}</div>
                        <div className="category-package-duration">⏱ {pkg.duration}</div>
                        <p className="category-package-deliverables">{pkg.deliverables}</p>
                      </div>

                      <button
                        type="button"
                        className="btn btn-outline-gold btn-sm"
                        style={{ width: '100%', marginTop: '16px' }}
                        onClick={() => sendPackageEnquiry(pkg.name, category.title, pkg.price)}
                      >
                        <MessageCircle size={16} />
                        <span>Enquire About {pkg.name}</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Previous Work Gallery (Desktop only; mobile uses filmstrip above) */}
            <div className="category-modal-desktop-gallery">
              <div className="category-modal-gallery-header" style={{ marginBottom: '24px' }}>
                <span className="section-tag">Curated Portfolio</span>
                <h3 style={{ fontSize: '1.6rem' }}>Previous Projects & Captured Moments</h3>
                <p style={{ fontSize: '0.92rem', color: 'var(--text-muted)' }}>
                  Click any frame to inspect high-resolution details in full-screen view.
                </p>
              </div>

              {category.projects && category.projects.map((proj) => (
                <div key={proj.id} className="category-project-block" style={{ marginBottom: '40px' }}>
                  <div
                    className="category-project-meta"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '16px',
                      flexWrap: 'wrap',
                      marginBottom: '16px'
                    }}
                  >
                    {proj.title && (
                      <h4 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.35rem' }}>
                        {proj.title}
                      </h4>
                    )}
                    {proj.location && (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          fontSize: '0.82rem',
                          color: 'var(--text-muted)'
                        }}
                      >
                        <MapPin size={14} color="var(--gold-primary)" />
                        {proj.location}
                      </span>
                    )}
                    {proj.date && (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          fontSize: '0.82rem',
                          color: 'var(--text-muted)'
                        }}
                      >
                        <Calendar size={14} color="var(--gold-primary)" />
                        {proj.date}
                      </span>
                    )}
                  </div>
                  {proj.summary && (
                    <p className="category-project-summary" style={{ fontSize: '0.92rem', marginBottom: '18px', maxWidth: '780px' }}>
                      {proj.summary}
                    </p>
                  )}

                  <ProjectGallery
                    images={proj.images}
                    scrollRootRef={modalOverlayRef}
                    onPhotoClick={(idx) => {
                      const img = proj.images[idx];
                      const overallIdx = allImages.findIndex((item) => item.id === img.id);
                      handlePhotoClick(overallIdx !== -1 ? overallIdx : 0);
                    }}
                  />
                </div>
              ))}
            </div>

            {/* Bottom Modal Action (Desktop only; hidden on mobile <= 768px) */}
            <div
              className="category-modal-bottom-cta"
              style={{
                marginTop: '40px',
                paddingTop: '30px',
                borderTop: '1px solid var(--border-subtle)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '20px'
              }}
            >
              <div>
                <h4 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.25rem' }}>
                  Ready to craft your visual story?
                </h4>
                <p style={{ fontSize: '0.88rem' }}>
                  Send us your preferred dates and we will confirm availability right on WhatsApp.
                </p>
              </div>

              <button
                type="button"
                className="btn btn-primary"
                onClick={() => sendCategoryEnquiry(category.title, category.startingPrice)}
              >
                <MessageCircle size={18} />
                <span>Connect with SAI on WhatsApp</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Lightbox for full screen inspection (Lazy-loaded) */}
      {lightboxOpen && (
        <Suspense fallback={null}>
          <Lightbox
            isOpen={lightboxOpen}
            images={allImages}
            currentIndex={lightboxIndex}
            onClose={handleCloseLightbox}
            onNext={handleNextPhoto}
            onPrev={handlePrevPhoto}
          />
        </Suspense>
      )}
    </>
  );
};
