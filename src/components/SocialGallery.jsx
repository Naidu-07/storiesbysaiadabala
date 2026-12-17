import React from 'react';
import { Heart, MessageCircle, ExternalLink } from 'lucide-react';
import { InstagramIcon } from './Icons';
import { siteConfig } from '../data/siteConfig';
import { ResponsiveImage } from './ResponsiveImage';
import { MobileRevolvingGallery } from './MobileRevolvingGallery';

const EXTRA_RING_PHOTOS = [
  {
    id: 'ring-extra-1',
    image: '/images/portfolio/weddings/wedding_cover.jpeg',
    caption: 'Sacred wedding rituals & timeless vows',
  },
  {
    id: 'ring-extra-2',
    image: '/images/portfolio/bride_groom/bride_cover.jpeg',
    caption: 'Editorial bride & groom portraiture',
  },
];

export const SocialGallery = () => {
  const feed = siteConfig.instagramFeed;
  const mobileRingItems = [...feed, ...EXTRA_RING_PHOTOS];

  return (
    <section className="section section-dark" id="social-gallery">
      <div className="container">
        {/* Section Header (Title & Tag visible on Desktop and Mobile) */}
        <div className="section-header">
          <span className="section-tag">
            <InstagramIcon size={14} />
            <span>storiesbysaiadabala</span>
          </span>
          <h2 className="section-title">Follow the Journey</h2>
          <p className="section-subtitle">
            Daily sneak peeks, behind-the-scenes film sets, and raw moments from ongoing wedding shoots across India and abroad.
          </p>
        </div>

        {/* Desktop 6-Photo Curated Grid (Hidden on Mobile <= 768px) */}
        <div className="instagram-grid" role="region" aria-label="Social media gallery preview">
          {feed.map((item) => (
            <a
              key={item.id}
              href={siteConfig.social.instagram}
              target="_blank"
              rel="noopener noreferrer"
              className="instagram-item"
              aria-label={`View Instagram post: ${item.caption}`}
            >
              <ResponsiveImage
                src={item.image}
                alt={item.caption}
                className="instagram-img"
                sizes="(max-width: 576px) 50vw, (max-width: 992px) 33vw, 220px"
                maxWidth={768}
                defaultWidth={768}
                loading="lazy"
                decoding="async"
              />

              <div className="instagram-hover-overlay">
                <div className="instagram-metrics">
                  <span className="instagram-metric">
                    <Heart size={16} fill="#ffffff" />
                    <span>{item.likes}</span>
                  </span>
                  <span className="instagram-metric">
                    <MessageCircle size={16} fill="#ffffff" />
                    <span>{item.comments}</span>
                  </span>
                </div>
                <p className="instagram-caption-preview">{item.caption}</p>
                <span
                  style={{
                    fontSize: '0.75rem',
                    color: 'var(--gold-primary)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px'
                  }}
                >
                  <span>Open on Instagram</span>
                  <ExternalLink size={12} />
                </span>
              </div>
            </a>
          ))}
        </div>

        {/* Mobile Monumental "GALLERY" + Curved 3D WebGL Revolving Ring (Visible <= 768px only) */}
        <div className="gallery-mobile-showcase">
          <h2 className="gallery-mobile-monumental-title" aria-label="Gallery">
            GALLERY
          </h2>

          <MobileRevolvingGallery items={mobileRingItems} />
        </div>

        {/* Follow CTA (Visible on Desktop and Mobile) */}
        <div className="instagram-action-wrap">
          <a
            href={siteConfig.social.instagram}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-outline-gold"
          >
            <InstagramIcon size={18} />
            <span>Follow on Instagram</span>
          </a>
        </div>
      </div>
    </section>
  );
};
