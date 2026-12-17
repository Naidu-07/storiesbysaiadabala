import React from 'react';
import { ArrowUp } from 'lucide-react';
import { siteConfig } from '../data/siteConfig';

export const Footer = () => {
  const currentYear = new Date().getFullYear();

  const handleScrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="footer" role="contentinfo">
      <div className="container">
        {/* Bottom Bar: Copyright & Back-to-Top */}
        <div className="footer-bottom-bar">
          <div className="footer-copyright">
            © {currentYear} {siteConfig.studio.name}. All rights reserved. Fine Art Photography & Cinema.
          </div>

          <div className="footer-bottom-actions">
            <span className="footer-bottom-tagline">
              Built with Passion for Visual Storytelling
            </span>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleScrollToTop}
              aria-label="Scroll back to top"
            >
              <span>Back to Top</span>
              <ArrowUp size={14} />
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};
