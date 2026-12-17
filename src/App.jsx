import React, { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import { Navbar } from './components/Navbar';
import { HeroSlider } from './components/HeroSlider';
import { PortfolioSection } from './components/PortfolioSection';
import { WhatsAppButton } from './components/WhatsAppButton';

const AboutSection = React.lazy(() =>
  import('./components/AboutSection').then((m) => ({ default: m.AboutSection }))
);
const PricingSection = React.lazy(() =>
  import('./components/PricingSection').then((m) => ({ default: m.PricingSection }))
);
const SocialGallery = React.lazy(() =>
  import('./components/SocialGallery').then((m) => ({ default: m.SocialGallery }))
);
const ContactSection = React.lazy(() =>
  import('./components/ContactSection').then((m) => ({ default: m.ContactSection }))
);
const Footer = React.lazy(() =>
  import('./components/Footer').then((m) => ({ default: m.Footer }))
);

const NAV_SECTION_IDS = ['home', 'portfolio', 'about', 'pricing', 'contact'];

/**
 * Defers hydrating far-below-the-fold lazy sections until the user approaches them
 * (keeping anchor IDs in the DOM so #nav scrolling always works instantaneously).
 */
const DeferredSection = ({ id, className = 'section section-dark', minHeight = 520, children }) => {
  const [shouldRender, setShouldRender] = useState(false);
  const holderRef = useRef(null);

  useEffect(() => {
    if (shouldRender) return undefined;
    const node = holderRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setShouldRender(true);
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setShouldRender(true);
          observer.disconnect();
        }
      },
      { rootMargin: '700px 0px', threshold: 0 }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [shouldRender]);

  if (shouldRender) {
    return (
      <Suspense fallback={<section id={id} className={className} style={{ minHeight }} />}>
        {children}
      </Suspense>
    );
  }

  return <section ref={holderRef} id={id} className={className} style={{ minHeight }} />;
};

export function App() {
  const [activeSection, setActiveSection] = useState('home');
  const [targetCategory, setTargetCategory] = useState(null);

  // ScrollSpy via IntersectionObserver (zero forced layout / offsetTop thrashing)
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined;

    const observed = new Set();
    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveSection((prev) => (prev !== entry.target.id ? entry.target.id : prev));
          }
        }
      },
      {
        rootMargin: '-35% 0px -55% 0px',
        threshold: 0,
      }
    );

    const attachSections = () => {
      for (const id of NAV_SECTION_IDS) {
        const el = document.getElementById(id);
        if (el && !observed.has(el)) {
          observed.add(el);
          intersectionObserver.observe(el);
        }
      }
    };

    attachSections();

    const mainEl = document.querySelector('main');
    const mutationObserver = mainEl
      ? new MutationObserver(attachSections)
      : null;
    if (mutationObserver && mainEl) {
      mutationObserver.observe(mainEl, { childList: true });
    }

    return () => {
      intersectionObserver.disconnect();
      if (mutationObserver) mutationObserver.disconnect();
    };
  }, []);

  const handleSelectCategory = useCallback((categorySlug) => {
    setTargetCategory(categorySlug);
  }, []);

  const handleResetCategoryTarget = useCallback(() => {
    setTargetCategory(null);
  }, []);

  return (
    <div className="portfolio-app-root">
      {/* Top Navigation */}
      <Navbar activeSection={activeSection} />

      {/* Main Content Sections */}
      <main>
        {/* Full-Screen Hero Video Slider */}
        <HeroSlider onSelectCategory={handleSelectCategory} />

        {/* Studio Philosophy & Story (Below Hero) */}
        <DeferredSection id="about" className="section section-deep" minHeight={580}>
          <AboutSection />
        </DeferredSection>

        {/* Curated Portfolio & Categories */}
        <PortfolioSection
          selectedCategoryFromHero={targetCategory}
          onResetCategoryTarget={handleResetCategoryTarget}
        />

        {/* Lazy-hydrated Below-the-Fold Sections */}
        <DeferredSection id="pricing" className="section section-deep" minHeight={640}>
          <PricingSection />
        </DeferredSection>

        <DeferredSection id="social-gallery" className="section section-dark" minHeight={460}>
          <SocialGallery />
        </DeferredSection>

        <DeferredSection id="contact" className="section section-dark" minHeight={680}>
          <ContactSection />
        </DeferredSection>
      </main>

      {/* Compact Footer */}
      <DeferredSection className="footer" minHeight={96}>
        <Footer />
      </DeferredSection>

      {/* Floating WhatsApp Action and Back to Top Button */}
      <WhatsAppButton />
    </div>
  );
}

export default App;
