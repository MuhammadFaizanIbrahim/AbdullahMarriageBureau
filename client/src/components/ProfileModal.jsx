import React, { useEffect } from 'react';
import { Phone, MessageCircle, X, UsersRound, MapPin, GraduationCap, Briefcase, HeartHandshake, User } from 'lucide-react';
import {
  PROFILE_SECTIONS,
  hasDisplayValue,
  formatFieldValue,
  buildWhatsappUrl,
  buildProfileEnquiryMessage
} from '../profileFields';

const SECTION_ICONS = {
  personal: User,
  career: Briefcase,
  family: UsersRound,
  preferences: HeartHandshake,
  about: GraduationCap
};

export default function ProfileModal({ profile, settings, apiBase, onClose }) {
  useEffect(() => {
    if (!profile) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [profile, onClose]);

  if (!profile) return null;

  const waUrl = buildWhatsappUrl(
    settings.phone,
    buildProfileEnquiryMessage(profile, settings.businessName)
  );
  const telUrl = `tel:${settings.phone}`;

  const headlineBits = [
    profile.gender || null,
    hasDisplayValue(profile.age) ? `${profile.age} years` : null
  ].filter(Boolean);

  const subBits = [
    profile.height,
    profile.maritalStatus,
    profile.city
  ].filter(hasDisplayValue);

  const visibleSections = PROFILE_SECTIONS.map((section) => {
    const items = section.fields
      .filter((f) => hasDisplayValue(profile[f.key]))
      .map((f) => ({
        key: f.key,
        label: f.label.replace(/\s*\(optional\)|\s*\(private by default\)/gi, ''),
        value: formatFieldValue(f, profile[f.key]),
        wide: f.type === 'textarea'
      }));
    return { ...section, items };
  }).filter((s) => s.items.length > 0);

  return (
    <div
      className="profile-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="profile-modal">
        <button className="profile-modal-close" onClick={onClose} aria-label="Close full profile">
          <X size={20} />
        </button>

        <div className="profile-modal-header">
          <div className="profile-modal-avatar">
            {profile.hasPhoto && profile.photoUrl ? (
              <img
                src={`${apiBase}${profile.photoUrl}`}
                alt={`Profile #${profile.id}`}
              />
            ) : (
              <div className="profile-modal-monogram">
                <UsersRound size={38} />
                <span>#{profile.id}</span>
              </div>
            )}
          </div>
          <div className="profile-modal-summary">
            <div className="profile-modal-badge">
              <span>Profile #{profile.id}</span>
              {profile.city && (
                <span className="modal-city-pill">
                  <MapPin size={12} /> {profile.city}
                </span>
              )}
            </div>
            <h2 id="profile-modal-title">
              {headlineBits.length ? headlineBits.join(' · ') : `Profile #${profile.id}`}
            </h2>
            {subBits.length > 0 && <p className="profile-modal-sub">{subBits.join(' · ')}</p>}
            {(profile.education || profile.profession) && (
              <p className="profile-modal-role">
                {[profile.education, profile.profession].filter(hasDisplayValue).join(' — ')}
              </p>
            )}
          </div>
        </div>

        <div className="profile-modal-body">
          {visibleSections.length > 0 ? (
            visibleSections.map((section) => {
              const Icon = SECTION_ICONS[section.id] || User;
              return (
                <section className="profile-modal-section" key={section.id}>
                  <h3>
                    <Icon size={16} />
                    <span>{section.publicTitle}</span>
                  </h3>
                  <div className="profile-modal-grid">
                    {section.items.map((item) => (
                      <div
                        className={`profile-modal-field${item.wide ? ' wide' : ''}`}
                        key={item.key}
                      >
                        <small>{item.label}</small>
                        <p>{item.value}</p>
                      </div>
                    ))}
                  </div>
                </section>
              );
            })
          ) : (
            <p className="profile-modal-empty">
              Limited details are shared publicly. Please contact our team for full information.
            </p>
          )}
          <div className="profile-privacy-note">
            To protect privacy, only details approved for public display are shown here. Contact{' '}
            {settings.businessName} to request further details with the family&apos;s consent.
          </div>
        </div>

        <div className="profile-modal-footer">
          <a
            className="gold-button"
            href={waUrl}
            target="_blank"
            rel="noreferrer"
          >
            <MessageCircle size={16} /> Enquire on WhatsApp
          </a>
          <a className="modal-call-button" href={telUrl}>
            <Phone size={15} /> Call {settings.phone}
          </a>
        </div>
      </div>
    </div>
  );
}
