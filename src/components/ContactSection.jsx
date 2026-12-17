import React, { useState } from 'react';
import {
  Mail,
  Phone,
  MessageCircle,
  MapPin,
  Clock,
  Send,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import { InstagramIcon } from './Icons';
import { siteConfig } from '../data/siteConfig';
import { sendContactEnquiry } from '../utils/whatsapp';

const CATEGORIES = [
  'Wedding Photography',
  'Bride & Groom Portraits',
  'Pre-Wedding Photography',
  'Engagement Photography',
  'Maternity Photography',
  'Baby & Family Photography',
  'Portrait & Lifestyle Photography',
  'Event Photography',
  'Photo Editing & Retouching',
  'Other Bespoke Commission',
];

const BUDGET_RANGES = [
  '₹25,000 – ₹50,000',
  '₹50,000 – ₹1,00,000',
  '₹1,00,000 – ₹2,50,000',
  '₹2,50,000+',
  'Bespoke Quote',
];

export const ContactSection = () => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    category: 'Wedding Photography',
    date: '',
    budget: '₹50,000 – ₹1,00,000',
    message: '',
  });

  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);

  const validate = () => {
    const errs = {};
    if (!formData.name.trim()) {
      errs.name = 'Full name is required';
    }
    if (!formData.email.trim()) {
      errs.email = 'Email address is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      errs.email = 'Please enter a valid email address';
    }
    if (!formData.category) {
      errs.category = 'Please select a service';
    }
    return errs;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: null }));
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    sendContactEnquiry(formData);
    setSubmitted(true);
  };

  return (
    <section id="contact" className="section section-dark">
      <div className="container">
        <div className="contact-grid">
          {/* Left Column: Compact Studio Details */}
          <div className="contact-info-panel">
            <div className="contact-info-header">
              <span className="section-tag">
                <Sparkles size={14} />
                <span>Get in Touch</span>
              </span>
              <h2>Let&apos;s Start a Conversation</h2>
              <p>
                Tell us about your wedding, portrait session, or celebration, and we&apos;ll craft a bespoke visual story together.
              </p>
            </div>

            <div className="contact-info-group">
              <div className="contact-group-label">Studio &amp; Direct Contact</div>
              <div className="contact-detail-row is-address">
                <MapPin size={17} />
                <div>
                  <strong className="contact-studio-name">{siteConfig.studio.name}</strong>
                  <div className="contact-detail-sub">{siteConfig.studio.address}</div>
                </div>
              </div>

              <div className="contact-detail-row">
                <Mail size={17} />
                <a href={`mailto:${siteConfig.studio.email}`}>{siteConfig.studio.email}</a>
              </div>

              <div className="contact-detail-row">
                <Phone size={17} />
                <a href={`tel:${siteConfig.studio.phone}`}>{siteConfig.studio.phone}</a>
              </div>
            </div>

            <div className="contact-info-group is-last">
              <div className="contact-meta-row">
                <div className="contact-social-links">
                  <a
                    href={siteConfig.social.instagram}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="contact-social-pill"
                    aria-label="Instagram"
                  >
                    <InstagramIcon size={17} />
                  </a>
                  <a
                    href={`https://wa.me/${siteConfig.studio.whatsappNumber}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="contact-social-pill"
                    aria-label="WhatsApp"
                  >
                    <MessageCircle size={17} />
                  </a>
                </div>

                <div className="contact-hours-chip">
                  <Clock size={14} />
                  <span>{siteConfig.studio.studioHours}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Smart Compact Enquiry Form */}
          <div className="contact-form-panel">
            <div className="contact-form-header">
              <h3>Send Shoot Enquiry</h3>
              <p>Share key details below to connect directly on WhatsApp.</p>
            </div>

            {submitted && (
              <div className="form-success-banner" role="status">
                <CheckCircle2 size={18} />
                <div>
                  <strong>WhatsApp Chat Initialized</strong> — your enquiry details are ready to send.
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate>
              {/* Row 1: Name + Phone */}
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="name" className="form-label">
                    Full Name <span className="form-label-required">*</span>
                  </label>
                  <input
                    id="name"
                    name="name"
                    type="text"
                    className={`form-input ${errors.name ? 'has-error' : ''}`}
                    placeholder="e.g. Ananya Roy"
                    value={formData.name}
                    onChange={handleChange}
                    required
                  />
                  {errors.name && <span className="form-error-msg">{errors.name}</span>}
                </div>

                <div className="form-group">
                  <label htmlFor="phone" className="form-label">
                    Phone / WhatsApp
                  </label>
                  <input
                    id="phone"
                    name="phone"
                    type="tel"
                    className="form-input"
                    placeholder="+91 98765 43210"
                    value={formData.phone}
                    onChange={handleChange}
                  />
                </div>
              </div>

              {/* Row 2: Email + Service */}
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="email" className="form-label">
                    Email Address <span className="form-label-required">*</span>
                  </label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    className={`form-input ${errors.email ? 'has-error' : ''}`}
                    placeholder="ananya@example.com"
                    value={formData.email}
                    onChange={handleChange}
                    required
                  />
                  {errors.email && <span className="form-error-msg">{errors.email}</span>}
                </div>

                <div className="form-group">
                  <label htmlFor="category" className="form-label">
                    Photography Service <span className="form-label-required">*</span>
                  </label>
                  <select
                    id="category"
                    name="category"
                    className="form-select"
                    value={formData.category}
                    onChange={handleChange}
                  >
                    {CATEGORIES.map((cat, i) => (
                      <option key={i} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Row 3: Event Date + Budget (Stays side-by-side on mobile too) */}
              <div className="form-row form-row-paired">
                <div className="form-group">
                  <label htmlFor="date" className="form-label">
                    Event Date
                  </label>
                  <input
                    id="date"
                    name="date"
                    type="date"
                    className="form-input"
                    value={formData.date}
                    onChange={handleChange}
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="budget" className="form-label">
                    Budget Range
                  </label>
                  <select
                    id="budget"
                    name="budget"
                    className="form-select"
                    value={formData.budget}
                    onChange={handleChange}
                  >
                    {BUDGET_RANGES.map((b, i) => (
                      <option key={i} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Message */}
              <div className="form-group form-group-message">
                <label htmlFor="message" className="form-label">
                  Venue &amp; Notes
                </label>
                <textarea
                  id="message"
                  name="message"
                  className="form-textarea"
                  placeholder="Share city/venue, event days, or any preferences..."
                  value={formData.message}
                  onChange={handleChange}
                />
              </div>

              <p className="form-privacy-note">
                Opens WhatsApp with your pre-filled enquiry — no data is stored externally.
              </p>

              <button type="submit" className="btn btn-primary contact-submit-btn">
                <Send size={17} />
                <span>Send Enquiry via WhatsApp</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
};
