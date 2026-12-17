import React, { useState, useCallback } from 'react';
import { Sparkles, Check, ChevronDown } from 'lucide-react';
import { servicesData } from '../data/servicesData';

export const ServicesSection = () => {
  const [openIds, setOpenIds] = useState(() => new Set());

  const toggleService = useCallback((id) => {
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  return (
    <section id="services" className="section section-dark">
      <div className="container">
        {/* Section Header */}
        <div className="section-header">
          <span className="section-tag">
            <Sparkles size={14} />
            <span>Master Crafts & Offerings</span>
          </span>
          <h2 className="section-title">Bespoke Photography & Film Services</h2>
          <p className="section-subtitle">
            From intimate ceremonies to high-end commercial editorial campaigns, we bring world-class equipment, cinematic lighting, and dedicated post-production to every visual journey.
          </p>
        </div>

        {/* Services Dropdown Accordion */}
        <div className="services-accordion-list">
          {servicesData.map((service) => {
            const isOpen = openIds.has(service.id);
            const panelId = `service-panel-${service.id}`;

            return (
              <div
                key={service.id}
                className={`service-accordion-item ${isOpen ? 'is-open' : ''}`}
              >
                <button
                  type="button"
                  className="service-accordion-trigger"
                  onClick={() => toggleService(service.id)}
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                >
                  <h3 className="service-accordion-title">{service.title}</h3>
                  <ChevronDown
                    size={20}
                    className="service-accordion-chevron"
                    aria-hidden="true"
                  />
                </button>

                {isOpen && (
                  <div id={panelId} className="service-accordion-panel">
                    <ul className="service-deliverables-list" aria-label={`${service.title} inclusions`}>
                      {service.deliverables.map((item, i) => (
                        <li key={i} className="service-deliverable-item">
                          <Check size={15} />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
