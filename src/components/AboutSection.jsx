import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Sparkles } from 'lucide-react';
import { siteConfig } from '../data/siteConfig';
import { ResponsiveImage } from './ResponsiveImage';

function parseStatValue(rawValue) {
  const str = String(rawValue ?? '');
  const match = str.match(/^(\d+)(.*)$/);
  if (!match) return { target: 0, suffix: str, isNumeric: false };
  return {
    target: Number(match[1]),
    suffix: match[2] || '',
    isNumeric: true,
  };
}

export const AboutSection = () => {
  const parsedStats = useMemo(
    () => siteConfig.stats.map((stat) => ({ ...stat, ...parseStatValue(stat.value) })),
    []
  );

  const [counts, setCounts] = useState(() => parsedStats.map(() => 0));
  const hasAnimatedRef = useRef(false);
  const statsRef = useRef(null);

  useEffect(() => {
    const node = statsRef.current;
    if (!node || hasAnimatedRef.current) return undefined;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion || typeof IntersectionObserver === 'undefined') {
      hasAnimatedRef.current = true;
      setCounts(parsedStats.map((s) => s.target));
      return undefined;
    }

    let rafId = null;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting || hasAnimatedRef.current) return;
        hasAnimatedRef.current = true;
        observer.disconnect();

        const durationMs = 1400;
        const startTime = performance.now();

        const tick = (now) => {
          const elapsed = now - startTime;
          const progress = Math.min(1, elapsed / durationMs);
          // Smooth ease-out cubic
          const eased = 1 - Math.pow(1 - progress, 3);
          setCounts(parsedStats.map((s) => Math.round(s.target * eased)));

          if (progress < 1) {
            rafId = window.requestAnimationFrame(tick);
          } else {
            setCounts(parsedStats.map((s) => s.target));
            rafId = null;
          }
        };

        rafId = window.requestAnimationFrame(tick);
      },
      { threshold: 0.15 }
    );

    observer.observe(node);

    return () => {
      observer.disconnect();
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [parsedStats]);

  return (
    <section id="about" className="section section-deep">
      <div className="container">
        <div className="about-grid">
          {/* Left Column: Portrait Photograph */}
          <div className="about-photo-wrapper">
            <div className="about-photo-card">
              <ResponsiveImage
                src={siteConfig.aboutStory.featuredImage}
                alt={`${siteConfig.studio.photographerName} - Lead Photographer`}
                sizes="(max-width: 992px) 100vw, 520px"
                maxWidth={1280}
                defaultWidth={768}
                loading="lazy"
                decoding="async"
              />
            </div>
          </div>

          {/* Right Column: Biography & Statistics Strip */}
          <div className="about-bio-content">
            <span className="section-tag about-tag">
              <Sparkles size={14} />
              <span>Behind the Lens</span>
            </span>

            <h2 className="section-title about-heading">
              Capturing Timeless Soul &amp; Cinematic Poetry
            </h2>

            <blockquote className="about-quote">
              {siteConfig.aboutStory.quote}
            </blockquote>

            <div className="about-paragraphs">
              {siteConfig.aboutStory.paragraphs.map((p, idx) => (
                <p key={idx}>{p}</p>
              ))}
            </div>

            <div className="about-signature">
              <span className="signature-name">{siteConfig.aboutStory.signatureName}</span>
              <span className="signature-title">{siteConfig.aboutStory.signatureTitle}</span>
            </div>

            {/* Minimal Editorial Statistics Strip in place of CTA buttons */}
            <div ref={statsRef} className="stats-strip-wrap">
              <div className="stats-grid" aria-label="Studio Milestones and Statistics">
                {parsedStats.map((stat, i) => (
                  <div key={i} className="stat-card">
                    <div className="stat-value">
                      {stat.isNumeric ? `${counts[i]}${stat.suffix}` : stat.value}
                    </div>
                    <div className="stat-label">{stat.label}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
