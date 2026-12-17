import React, { useState, useEffect } from 'react';
import {
  Check,
  MessageCircle,
  Clock,
  Sparkles,
  ChevronDown,
  Undo2,
  ArrowUpRight,
} from 'lucide-react';
import { pricingTabs, pricingPackages } from '../data/pricingData';
import { sendPackageEnquiry } from '../utils/whatsapp';

const MAX_VISIBLE_FEATURES = 4;

export const PricingSection = () => {
  const [activeTab, setActiveTab] = useState('wedding');
  const [expandedCards, setExpandedCards] = useState({});
  const [mobileSelectedPkgId, setMobileSelectedPkgId] = useState(null);

  const filteredPackages = pricingPackages.filter((pkg) => pkg.tab === activeTab);

  // Reset mobile half-card selection when category tab changes
  useEffect(() => {
    setMobileSelectedPkgId(null);
  }, [activeTab]);

  const toggleExpand = (id) => {
    setExpandedCards((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const renderPackageCard = (pkg, extraClass = '', mobileReverseHandler = null) => {
    const hasMore = pkg.features.length > MAX_VISIBLE_FEATURES;
    const isExpanded = Boolean(expandedCards[pkg.id]);
    const visibleFeatures =
      hasMore && !isExpanded ? pkg.features.slice(0, MAX_VISIBLE_FEATURES) : pkg.features;
    const hiddenCount = pkg.features.length - MAX_VISIBLE_FEATURES;

    return (
      <div
        key={pkg.id}
        className={`pricing-card ${pkg.isFeatured ? 'featured' : ''} ${extraClass}`.trim()}
      >
        {pkg.badge && !mobileReverseHandler && (
          <div className="pricing-card-badge">{pkg.badge}</div>
        )}

        {mobileReverseHandler && (
          <div className="pricing-mobile-card-topbar">
            {pkg.badge ? (
              <span className="pricing-mobile-inline-badge">{pkg.badge}</span>
            ) : (
              <span />
            )}
            <button
              type="button"
              className="pricing-mobile-reverse-btn"
              onClick={(e) => {
                e.stopPropagation();
                mobileReverseHandler();
              }}
              aria-label={`Back to all ${activeTab} packages`}
              title="Back to packages"
            >
              <Undo2 size={16} />
            </button>
          </div>
        )}

        <div className="pricing-card-header">
          <h3 className="pricing-name">{pkg.name}</h3>
          {pkg.tagline && <p className="pricing-tagline">{pkg.tagline}</p>}

          <div className="pricing-price-wrap">
            <span className="pricing-price">{pkg.price}</span>
            <span className="pricing-price-subtext">Estimated Starting Investment</span>

            <span className="pricing-duration-chip">
              <Clock size={14} />
              <span>{pkg.duration}</span>
            </span>
          </div>
        </div>

        {/* Inclusions Feature List (4 core points + expandable extras) */}
        <div className="pricing-features-wrap">
          <ul className="pricing-features-list" aria-label={`Included in ${pkg.name}`}>
            {visibleFeatures.map((feat, i) => (
              <li key={i} className="pricing-feature-item">
                <Check size={16} />
                <span>{feat}</span>
              </li>
            ))}
          </ul>

          {hasMore && (
            <button
              type="button"
              className={`pricing-view-more-btn ${isExpanded ? 'is-expanded' : ''}`}
              onClick={() => toggleExpand(pkg.id)}
              aria-expanded={isExpanded}
            >
              <span>{isExpanded ? 'Show less' : `View more (+${hiddenCount})`}</span>
              <ChevronDown size={15} />
            </button>
          )}
        </div>

        {/* Action Button */}
        <button
          type="button"
          className={`btn ${pkg.isFeatured ? 'btn-primary' : 'btn-outline-gold'}`}
          style={{ width: '100%' }}
          onClick={() => sendPackageEnquiry(pkg.name, pkg.serviceName, pkg.price)}
        >
          <MessageCircle size={17} />
          <span>Choose {pkg.name}</span>
        </button>
      </div>
    );
  };

  const isSingleMobilePackage = filteredPackages.length === 1;
  const hasSelectedMobilePkg = Boolean(
    !isSingleMobilePackage &&
      mobileSelectedPkgId &&
      filteredPackages.some((pkg) => pkg.id === mobileSelectedPkgId)
  );

  return (
    <section id="pricing" className="section section-deep">
      <div className="container">
        {/* Section Header */}
        <div className="section-header">
          <span className="section-tag">
            <Sparkles size={14} />
            <span>Investment & Collections</span>
          </span>
          <h2 className="section-title">Transparent Pricing Tiers</h2>
          <p className="section-subtitle">
            Every celebration is distinct. We offer foundational packages tailored to weddings, pre-wedding cinema, portraits, and post-production, with custom bespoke itineraries available upon request.
          </p>
        </div>

        {/* Desktop Tab Controls (Hidden on Mobile <= 768px) */}
        <div className="pricing-tabs-wrapper">
          <div className="pricing-tabs" role="tablist" aria-label="Pricing Category Tabs">
            {pricingTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`pricing-tab-btn ${activeTab === tab.id ? 'active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
                role="tab"
                aria-selected={activeTab === tab.id}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Desktop Packages Grid (Hidden on Mobile <= 768px) */}
        <div className="pricing-grid">
          {filteredPackages.map((pkg) => renderPackageCard(pkg))}
        </div>

        {/* Mobile Category Dropdown (Visible only <= 768px) */}
        <div className="pricing-mobile-dropdown-wrap">
          <label htmlFor="pricing-mobile-filter" className="pricing-mobile-dropdown-label">
            Select Category
          </label>
          <div className="pricing-mobile-select-box">
            <select
              id="pricing-mobile-filter"
              className="pricing-mobile-select"
              value={activeTab}
              onChange={(e) => setActiveTab(e.target.value)}
              aria-label="Select Pricing Category"
            >
              {pricingTabs.map((tab) => (
                <option key={tab.id} value={tab.id}>
                  {tab.label}
                </option>
              ))}
            </select>
            <ChevronDown size={18} className="pricing-mobile-select-icon" aria-hidden="true" />
          </div>
        </div>

        {/* Mobile Unified Split-Deck / Single-Card View (Visible only <= 768px) */}
        <div className="pricing-mobile-deck-wrap">
          {isSingleMobilePackage ? (
            <div className="pricing-mobile-single-wrap">
              {renderPackageCard(filteredPackages[0], 'pricing-card-mobile-revealed')}
            </div>
          ) : (
            <div
              className={`pricing-mobile-split-deck ${hasSelectedMobilePkg ? 'has-selection' : ''}`}
              role="list"
              aria-label="Choose a Package Tier"
            >
              {filteredPackages.map((pkg, idx) => {
                const isSelected = hasSelectedMobilePkg && pkg.id === mobileSelectedPkgId;
                const isCollapsedOther = hasSelectedMobilePkg && pkg.id !== mobileSelectedPkgId;

                return (
                  <div
                    key={pkg.id}
                    role="listitem"
                    className={`pricing-mobile-split-slot ${pkg.isFeatured ? 'featured' : ''} ${
                      isSelected ? 'is-selected' : ''
                    } ${isCollapsedOther ? 'is-collapsed' : ''}`}
                  >
                    {!isSelected ? (
                      <button
                        type="button"
                        className="pricing-mobile-half-trigger"
                        onClick={() => setMobileSelectedPkgId(pkg.id)}
                        aria-label={`View details for ${pkg.name} (${pkg.price})`}
                      >
                        <span className="pricing-mobile-half-num">
                          {String(idx + 1).padStart(2, '0')}
                        </span>

                        <span className="pricing-mobile-half-vertical-name">{pkg.name}</span>

                        <div className="pricing-mobile-half-footer">
                          <span className="pricing-mobile-half-price">{pkg.price}</span>
                          <span className="pricing-mobile-half-tap">
                            <span>Details</span>
                            <ArrowUpRight size={13} />
                          </span>
                        </div>
                      </button>
                    ) : (
                      <div className="pricing-mobile-details-reveal">
                        {renderPackageCard(
                          pkg,
                          'pricing-card-mobile-revealed',
                          () => setMobileSelectedPkgId(null)
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
