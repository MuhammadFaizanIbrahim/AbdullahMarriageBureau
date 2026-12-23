import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  ArrowRight,
  Briefcase,
  ChevronDown,
  Crown,
  Eye,
  Gem,
  GraduationCap,
  Heart,
  ImagePlus,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  MapPin,
  Menu,
  MessageCircle,
  Phone,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  UsersRound,
  X
} from 'lucide-react';
import ProfileModal from './components/ProfileModal';
import AdminProfilesPanel from './components/AdminProfilesPanel';
import { buildWhatsappUrl, buildProfileEnquiryMessage, hasDisplayValue } from './profileFields';
import './style.css';

const API = (
  import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:4000' : '')
).replace(/\/+$/, '');

const resolveAssetUrl = (url) => {
  if (!url) return '';
  if (/^https?:\/\//i.test(url)) return url;
  return `${API}${url}`;
};

const fallback = {
  businessName: 'Abdullah Marriage Bureau',
  eyebrow: 'Trusted Connections, Lifelong Relations',
  headline: 'Your Partner for a Beautiful Beginning',
  intro:
    'At Abdullah Marriage Bureau, we understand the importance of finding the right life partner. We are dedicated to helping individuals and families connect for a happy, respectful and successful future together.',
  phone: '03219435207',
  email: '',
  location: 'Lahore, Pakistan',
  primaryCta: 'Start a Conversation',
  footerLine: 'Your dream match is our mission',
  trustItems: [
    { title: '100% Verified Profiles', detail: 'Profiles reviewed with care', icon: 'shield' },
    { title: 'Confidential & Secure Service', detail: 'Your privacy comes first', icon: 'privacy' },
    { title: 'Trusted by Thousands', detail: 'A thoughtful, personal approach', icon: 'diamond' },
    { title: 'Personalized Matchmaking', detail: 'Connections that matter', icon: 'heart' }
  ],
  footerItems: [
    'All religions welcome',
    'Family environment',
    'Experienced matchmakers',
    'Privacy guaranteed'
  ]
};

const iconFor = (name) =>
  ({ shield: ShieldCheck, privacy: LockKeyhole, diamond: Gem, heart: Heart }[name] || Heart);

function App() {
  const [data, setData] = useState({ settings: fallback, gallery: [], profiles: [] });
  const [loaded, setLoaded] = useState(false);
  const [menu, setMenu] = useState(false);
  const [admin, setAdmin] = useState(location.pathname === '/admin');

  async function refresh() {
    try {
      const r = await fetch(`${API}/api/site`, { cache: 'no-store' });
      if (r.ok) {
        setData(await r.json());
      }
    } catch {
      // Keep fallback data visible if API is temporarily unreachable
    }
    setLoaded(true);
  }

  useEffect(() => {
    refresh();
  }, []);

  useEffect(() => {
    const fn = () => setAdmin(location.pathname === '/admin');
    window.addEventListener('popstate', fn);
    return () => window.removeEventListener('popstate', fn);
  }, []);

  const goAdmin = () => {
    history.pushState({}, '', '/admin');
    setAdmin(true);
    window.scrollTo({ top: 0 });
  };
  const goHome = () => {
    history.pushState({}, '', '/');
    setAdmin(false);
    window.scrollTo({ top: 0 });
  };

  return admin ? (
    <Admin onExit={goHome} onSaved={refresh} />
  ) : (
    <Landing
      settings={data.settings || fallback}
      gallery={data.gallery || []}
      profiles={data.profiles || []}
      loaded={loaded}
      onAdmin={goAdmin}
      menu={menu}
      setMenu={setMenu}
    />
  );
}

function Landing({ settings: s, gallery, profiles, onAdmin, menu, setMenu }) {
  const wa = buildWhatsappUrl(s.phone);
  const [selectedProfile, setSelectedProfile] = useState(null);
  const [genderFilter, setGenderFilter] = useState('All');
  const [cityQuery, setCityQuery] = useState('');

  const filteredProfiles = profiles.filter((p) => {
    if (genderFilter !== 'All' && p.gender && p.gender !== genderFilter) return false;
    if (genderFilter !== 'All' && !p.gender) return false;
    const q = cityQuery.trim().toLowerCase();
    if (q) {
      const hay = [p.city, p.education, p.profession, p.caste, p.country]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="site-shell">
      <div className="topline">
        <span>Trusted Connections, Lifelong Relations</span>
        <a href={`tel:${s.phone}`}>
          <Phone size={13} /> {s.phone}
        </a>
      </div>

      <header className="nav">
        <a className="brand" href="#home">
          <span className="brand-mark">
            <Heart />
            <Crown />
          </span>
          <span>
            <b>{s.businessName}</b>
          </span>
        </a>
        <button
          className="mobile-menu"
          onClick={() => setMenu(!menu)}
          aria-label="Toggle navigation menu"
        >
          {menu ? <X /> : <Menu />}
        </button>
        <nav className={menu ? 'open' : ''}>
          <a href="#about" onClick={() => setMenu(false)}>
            Our approach
          </a>
          <a href="#promise" onClick={() => setMenu(false)}>
            Why choose us
          </a>
          <a href="#profiles" onClick={() => setMenu(false)}>
            Profiles
          </a>
          <a href="#gallery" onClick={() => setMenu(false)}>
            Moments
          </a>
          <a className="nav-cta" href={wa} target="_blank" rel="noreferrer">
            Get in touch <ArrowRight size={15} />
          </a>
        </nav>
      </header>

      <main id="home">
        <section className="hero">
          <div className="hero-photo">
            <div className="photo-shade"></div>
            <div className="photo-note">
              <span className="note-line"></span>
              <span>Two lives. One beautiful beginning.</span>
            </div>
          </div>
          <div className="hero-copy">
            <div className="ornament">
              <span></span>
              <Crown size={20} />
              <span></span>
            </div>
            <p className="eyebrow">{s.eyebrow}</p>
            <h1>
              Where hearts
              <br />
              <em>find their home.</em>
            </h1>
            <div className="gold-rule">
              <span>♥</span>
            </div>
            <p className="hero-intro">{s.intro}</p>
            <div className="hero-actions">
              <a className="gold-button" href={wa} target="_blank" rel="noreferrer">
                {s.primaryCta} <ArrowRight size={17} />
              </a>
              <a className="text-link" href="#about">
                Discover our approach <ChevronDown size={15} />
              </a>
            </div>
            <div className="hero-seal">
              <span className="seal-icon">
                <Heart size={22} />
              </span>
              <span>
                Discretion in every detail
                <br />
                <b>Care in every connection</b>
              </span>
            </div>
          </div>
          <div className="hero-corner">A journey worth beginning</div>
        </section>

        <section className="trust-strip" id="promise">
          {(s.trustItems || fallback.trustItems).map((item, i) => {
            const Icon = iconFor(item.icon);
            return (
              <article className="trust-item" key={i}>
                <div className="trust-icon">
                  <Icon size={25} />
                </div>
                <div>
                  <h3>{item.title}</h3>
                  <p>{item.detail}</p>
                </div>
              </article>
            );
          })}
        </section>

        <section className="about section-pad" id="about">
          <div className="section-kicker">
            <span>01</span> A PERSONAL APPROACH
          </div>
          <div className="about-grid">
            <div>
              <h2>
                Some decisions deserve
                <br />
                <em>a little more heart.</em>
              </h2>
              <div className="short-rule"></div>
            </div>
            <div className="about-text">
              <p>
                Finding the right life partner is a deeply personal journey. It deserves patience,
                understanding and respect for every individual and family.
              </p>
              <p>
                At {s.businessName}, we believe meaningful connections begin with listening. We aim
                to make the process feel considered, comfortable and confidential — from the first
                conversation onward.
              </p>
              <a href={wa} target="_blank" rel="noreferrer" className="under-link">
                Let’s begin with a conversation <ArrowRight size={16} />
              </a>
            </div>
          </div>
        </section>

        <section className="promise">
          <div className="promise-inner">
            <div className="promise-emblem">
              <Crown size={27} />
              <Heart size={42} />
              <span>♥</span>
            </div>
            <p className="eyebrow">A promise of respect and discretion</p>
            <h2>
              Every story is different.
              <br />
              <em>Every introduction matters.</em>
            </h2>
            <p className="promise-copy">
              A welcoming, family-minded service built around trust, privacy and personal attention.
            </p>
            <a className="outline-button" href={wa} target="_blank" rel="noreferrer">
              Speak with us <ArrowRight size={16} />
            </a>
          </div>
        </section>

        <section className="profiles-section section-pad" id="profiles">
          <div className="gallery-head">
            <div>
              <div className="section-kicker">
                <span>02</span> THOUGHTFUL INTRODUCTIONS
              </div>
              <h2>
                Meet our <em>featured profiles.</em>
              </h2>
            </div>
            <p>
              Only details approved for public display are shown. Contact our team to learn more
              with the family&apos;s consent.
            </p>
          </div>

          {profiles.length > 0 && (
            <div className="profiles-filter-bar">
              <div className="gender-tabs" role="tablist" aria-label="Filter profiles by gender">
                {['All', 'Female', 'Male'].map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={genderFilter === tab}
                    className={genderFilter === tab ? 'active' : ''}
                    onClick={() => setGenderFilter(tab)}
                  >
                    {tab}
                  </button>
                ))}
              </div>
              <div className="city-search">
                <Search size={15} />
                <input
                  type="search"
                  value={cityQuery}
                  onChange={(e) => setCityQuery(e.target.value)}
                  placeholder="Search city, education, or profession…"
                  aria-label="Search profiles"
                />
              </div>
            </div>
          )}

          {profiles.length > 0 ? (
            filteredProfiles.length > 0 ? (
              <div className="profile-cards">
                {filteredProfiles.map((profile) => {
                  const profileWa = buildWhatsappUrl(
                    s.phone,
                    buildProfileEnquiryMessage(profile, s.businessName)
                  );
                  const subtitleParts = [profile.height, profile.maritalStatus].filter(
                    hasDisplayValue
                  );

                  return (
                    <article className="public-profile-card" key={profile.id}>
                      <div className="profile-card-media">
                        {profile.hasPhoto && profile.photoUrl ? (
                          <img
                            src={`${API}${profile.photoUrl}`}
                            alt={`Profile #${profile.id}`}
                            loading="lazy"
                          />
                        ) : (
                          <div className="profile-monogram">
                            <UsersRound size={32} />
                            <span>Profile #{profile.id}</span>
                          </div>
                        )}
                        <span className="profile-id-chip">#{profile.id}</span>
                        {profile.gender && (
                          <span className="profile-gender-chip">{profile.gender}</span>
                        )}
                      </div>

                      <div className="profile-card-content">
                        <h3>
                          {hasDisplayValue(profile.age)
                            ? `${profile.age} years`
                            : profile.gender || `Profile #${profile.id}`}
                        </h3>

                        {subtitleParts.length > 0 && (
                          <p className="profile-subline">{subtitleParts.join(' · ')}</p>
                        )}

                        <div className="profile-details">
                          {profile.city && (
                            <span>
                              <b>
                                <MapPin size={10} /> City
                              </b>
                              {profile.city}
                            </span>
                          )}
                          {profile.education && (
                            <span>
                              <b>
                                <GraduationCap size={10} /> Education
                              </b>
                              {profile.education}
                            </span>
                          )}
                          {profile.profession && (
                            <span>
                              <b>
                                <Briefcase size={10} /> Profession
                              </b>
                              {profile.profession}
                            </span>
                          )}
                          {profile.religion && (
                            <span>
                              <b>
                                <Sparkles size={10} /> Religion
                              </b>
                              {[profile.religion, profile.sect].filter(Boolean).join(' · ')}
                            </span>
                          )}
                        </div>

                        {profile.introduction && (
                          <p className="profile-intro">{profile.introduction}</p>
                        )}
                      </div>

                      <div className="profile-card-actions">
                        <button
                          type="button"
                          className="view-profile-btn"
                          onClick={() => setSelectedProfile(profile)}
                        >
                          <Eye size={14} /> View Full Profile
                        </button>
                        <a
                          className="enquire-icon-btn"
                          href={profileWa}
                          target="_blank"
                          rel="noreferrer"
                          title="Enquire on WhatsApp"
                          aria-label={`Enquire about Profile #${profile.id} on WhatsApp`}
                        >
                          <MessageCircle size={15} />
                        </a>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="profiles-empty">
                <Search size={26} />
                <p>No profiles match your filter.</p>
                <small>Try clearing the search or selecting &ldquo;All&rdquo;.</small>
                <button
                  type="button"
                  className="outline-button"
                  onClick={() => {
                    setGenderFilter('All');
                    setCityQuery('');
                  }}
                >
                  Clear filters
                </button>
              </div>
            )
          ) : (
            <div className="profiles-empty">
              <UsersRound size={27} />
              <p>New introductions will appear here soon.</p>
              <small>Speak with our team to register your interest.</small>
              <a className="outline-button" href={wa} target="_blank" rel="noreferrer">
                Contact us <ArrowRight size={15} />
              </a>
            </div>
          )}
        </section>

        <section className="gallery section-pad" id="gallery">
          <div className="gallery-head">
            <div>
              <div className="section-kicker">
                <span>03</span> THE BEAUTY OF BEGINNINGS
              </div>
              <h2>
                Made for <em>meaningful moments.</em>
              </h2>
            </div>
            <p>Every new chapter begins with a thoughtful first step.</p>
          </div>
          <div className="gallery-grid">
            {gallery.length ? (
              gallery.slice(0, 6).map((item) => (
                <figure key={item.id}>
                  <img src={resolveAssetUrl(item.url)} alt={item.caption || 'Wedding celebration'} />
                  {item.caption && <figcaption>{item.caption}</figcaption>}
                </figure>
              ))
            ) : (
              <>
                <figure className="gallery-feature">
                  <img src="/wh1.avif" alt="Wedding flowers and a couple holding hands" />
                  <figcaption>A beautiful beginning</figcaption>
                </figure>
                <div className="gallery-quote">
                  <span>“</span>
                  <p>May every connection be built on kindness, understanding and trust.</p>
                  <small>ABDULLAH MARRIAGE BUREAU</small>
                </div>
                <figure className="gallery-detail">
                  <img src="/wh3.jpg" alt="Floral wedding details" />
                  <figcaption>With care, at every step</figcaption>
                </figure>
              </>
            )}
          </div>
        </section>

        <section className="contact-band">
          <div>
            <p className="eyebrow">YOUR NEXT CHAPTER CAN START HERE</p>
            <h2>
              Let’s make the first
              <br />
              <em>conversation count.</em>
            </h2>
          </div>
          <a className="gold-button" href={wa} target="_blank" rel="noreferrer">
            <Phone size={17} /> {s.phone}
          </a>
        </section>
      </main>

      <footer className="footer">
        <div className="footer-main">
          <a className="brand footer-brand" href="#home">
            <span className="brand-mark">
              <Heart />
              <Crown />
            </span>
            <span>
              <b>{s.businessName}</b>
              <small>TRUSTED CONNECTIONS, LIFELONG RELATIONS</small>
            </span>
          </a>
          <p>{s.footerLine}</p>
          <a className="footer-phone" href={`tel:${s.phone}`}>
            <Phone size={15} /> {s.phone}
          </a>
        </div>
        <div className="footer-bottom">
          <span>
            © {new Date().getFullYear()} {s.businessName}. All rights reserved.
          </span>
          <span>{s.location}</span>
          <button onClick={onAdmin} aria-label="Open admin dashboard">
            <LockKeyhole size={13} /> Admin
          </button>
        </div>
      </footer>

      <ProfileModal
        profile={selectedProfile}
        settings={s}
        apiBase={API}
        onClose={() => setSelectedProfile(null)}
      />
    </div>
  );
}

function Admin({ onExit, onSaved }) {
  const [token, setToken] = useState(localStorage.getItem('abm_token') || '');
  const [user, setUser] = useState('admin');
  const [pass, setPass] = useState('');
  const [settings, setSettings] = useState(fallback);
  const [gallery, setGallery] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [meta, setMeta] = useState(null);
  const [caption, setCaption] = useState('');
  const [file, setFile] = useState(null);
  const [notice, setNotice] = useState(null); // { message, type: 'success' | 'error' }
  const [busy, setBusy] = useState(false);

  const notify = (message, type = 'success') => {
    setNotice({ message, type });
  };

  const headers = () => ({
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json'
  });

  async function load(authToken = token) {
    const r = await fetch(`${API}/api/site`, { cache: 'no-store' });
    const d = await r.json();
    if (!r.ok) throw Error('Could not load website data.');
    setSettings(d.settings);
    setGallery(d.gallery || []);

    const [pr, mr] = await Promise.all([
      fetch(`${API}/api/admin/profiles`, {
        headers: { Authorization: `Bearer ${authToken}` },
        cache: 'no-store'
      }),
      fetch(`${API}/api/admin/meta`, {
        headers: { Authorization: `Bearer ${authToken}` },
        cache: 'no-store'
      })
    ]);

    const pd = await pr.json();
    if (!pr.ok) throw Error(pd.error || 'Could not load profiles.');
    setProfiles(pd.profiles || []);

    if (mr.ok) {
      setMeta(await mr.json());
    }
  }

  useEffect(() => {
    if (token) {
      load().catch(() => {
        setToken('');
        localStorage.removeItem('abm_token');
      });
    }
  }, []);

  async function login(e) {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const r = await fetch(`${API}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: user, password: pass })
      });
      const d = await r.json();
      if (!r.ok) throw Error(d.error || 'Sign in failed.');
      localStorage.setItem('abm_token', d.token);
      setToken(d.token);
      setPass('');
      notify('Welcome back.', 'success');
      await load(d.token);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function saveSettings(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await fetch(`${API}/api/admin/settings`, {
        method: 'PUT',
        headers: headers(),
        body: JSON.stringify(settings)
      });
      const d = await r.json();
      if (!r.ok) throw Error(d.error || 'Could not save settings.');
      setSettings(d.settings);
      notify('Website content saved.', 'success');
      await onSaved();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function uploadGallery(e) {
    e.preventDefault();
    if (!file) return notify('Choose an image first.', 'error');
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      fd.append('caption', caption);
      const r = await fetch(`${API}/api/admin/gallery`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: fd
      });
      const d = await r.json();
      if (!r.ok) throw Error(d.error || 'Could not upload image.');
      setGallery((list) => [d.image, ...list]);
      setFile(null);
      setCaption('');
      e.target.reset();
      notify('Image added to the wedding gallery.', 'success');
      await onSaved();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function removeGallery(id) {
    if (!confirm('Remove this image from the website?')) return;
    try {
      const r = await fetch(`${API}/api/admin/gallery/${id}`, {
        method: 'DELETE',
        headers: headers()
      });
      const d = await r.json();
      if (!r.ok) throw Error(d.error || 'Could not remove image.');
      setGallery((list) => list.filter((x) => x.id !== id));
      notify('Image removed.', 'success');
      await onSaved();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  const update = (key, value) => setSettings((v) => ({ ...v, [key]: value }));

  if (!token) {
    return (
      <div className="admin-login">
        <button className="back-home" onClick={onExit}>
          ← Back to website
        </button>
        <form className="login-card" onSubmit={login}>
          <div className="login-crown">
            <Crown />
          </div>
          <p className="eyebrow">PRIVATE ACCESS</p>
          <h1>
            Welcome <em>back.</em>
          </h1>
          <p>Sign in to manage website content, marriage profiles, and your wedding gallery.</p>
          <label>
            Username
            <input
              value={user}
              onChange={(e) => setUser(e.target.value)}
              autoComplete="username"
              required
            />
          </label>
          <label>
            Password
            <input
              type="password"
              value={pass}
              onChange={(e) => setPass(e.target.value)}
              autoComplete="current-password"
              required
            />
          </label>
          <button className="gold-button full" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'} <ArrowRight size={16} />
          </button>
          {notice && (
            <p className={`admin-notice ${notice.type === 'error' ? 'is-error' : ''}`}>
              {notice.message}
            </p>
          )}
        </form>
      </div>
    );
  }

  return (
    <div className="dashboard">
      <aside className="dash-side">
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            onExit();
          }}
        >
          <span className="brand-mark">
            <Heart />
            <Crown />
          </span>
          <span>
            <b>Abdullah</b>
            <small>MARRIAGE BUREAU</small>
          </span>
        </a>
        <div className="dash-label">WORKSPACE</div>
        <a className="dash-nav active" href="#admin-settings">
          <LayoutDashboard size={17} /> Website details
        </a>
        <a className="dash-nav" href="#admin-profiles">
          <UsersRound size={17} /> Marriage profiles
        </a>
        <a className="dash-nav" href="#admin-gallery">
          <ImagePlus size={17} /> Wedding gallery
        </a>
        <button
          className="dash-exit"
          onClick={() => {
            localStorage.removeItem('abm_token');
            setToken('');
          }}
        >
          <LogOut size={16} /> Sign out
        </button>
        <button className="dash-back" onClick={onExit}>
          View live website <ArrowRight size={15} />
        </button>
      </aside>

      <main className="dash-main">
        <div className="dash-top">
          <div>
            <p className="eyebrow">CONTENT MANAGEMENT</p>
            <h1>
              Your website, <em>your story.</em>
            </h1>
            <p>Update website settings, manage marriage profiles, and curate your gallery.</p>
          </div>
          <span className="status-pill" title={meta ? `DB: ${meta.database} · Storage: ${meta.storage}` : ''}>
            <span /> Connected{meta ? ` · ${meta.database === 'postgres' ? 'PostgreSQL' : 'SQLite'}` : ''}
          </span>
        </div>

        {notice && (
          <div className={`dash-notice ${notice.type === 'error' ? 'is-error' : ''}`} role="status">
            <span>{notice.message}</span>
            <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss notice">
              <X size={14} />
            </button>
          </div>
        )}

        <form className="dash-panel" id="admin-settings" onSubmit={saveSettings}>
          <div className="panel-heading">
            <div>
              <span className="panel-number">01</span>
              <h2>Website details</h2>
            </div>
            <button className="save-button" disabled={busy}>
              <Save size={15} /> {busy ? 'Saving…' : 'Save changes'}
            </button>
          </div>
          <div className="field-grid">
            <label className="wide">
              Business name
              <input
                value={settings.businessName || ''}
                onChange={(e) => update('businessName', e.target.value)}
              />
            </label>
            <label className="wide">
              Tagline
              <input
                value={settings.eyebrow || ''}
                onChange={(e) => update('eyebrow', e.target.value)}
              />
            </label>
            <label className="wide">
              Main headline
              <input
                value={settings.headline || ''}
                onChange={(e) => update('headline', e.target.value)}
              />
            </label>
            <label className="wide">
              Introduction
              <textarea
                rows="4"
                value={settings.intro || ''}
                onChange={(e) => update('intro', e.target.value)}
              />
            </label>
            <label>
              Phone / WhatsApp
              <input
                value={settings.phone || ''}
                onChange={(e) => update('phone', e.target.value)}
              />
            </label>
            <label>
              Email address
              <input
                value={settings.email || ''}
                onChange={(e) => update('email', e.target.value)}
              />
            </label>
            <label>
              Location
              <input
                value={settings.location || ''}
                onChange={(e) => update('location', e.target.value)}
              />
            </label>
            <label>
              Contact button text
              <input
                value={settings.primaryCta || ''}
                onChange={(e) => update('primaryCta', e.target.value)}
              />
            </label>
            <label className="wide">
              Footer statement
              <input
                value={settings.footerLine || ''}
                onChange={(e) => update('footerLine', e.target.value)}
              />
            </label>
          </div>
          <div className="trust-editor">
            <h3>Trust highlights</h3>
            <p>These appear as four feature points below the hero section.</p>
            {(settings.trustItems || []).map((item, i) => (
              <div className="trust-edit-row" key={i}>
                <span>{String(i + 1).padStart(2, '0')}</span>
                <input
                  aria-label={`Highlight ${i + 1} title`}
                  value={item.title}
                  onChange={(e) =>
                    update(
                      'trustItems',
                      settings.trustItems.map((x, j) =>
                        j === i ? { ...x, title: e.target.value } : x
                      )
                    )
                  }
                />
                <input
                  aria-label={`Highlight ${i + 1} description`}
                  value={item.detail}
                  onChange={(e) =>
                    update(
                      'trustItems',
                      settings.trustItems.map((x, j) =>
                        j === i ? { ...x, detail: e.target.value } : x
                      )
                    )
                  }
                />
              </div>
            ))}
          </div>
        </form>

        <AdminProfilesPanel
          apiBase={API}
          token={token}
          profiles={profiles}
          setProfiles={setProfiles}
          onReload={() => load(token)}
          onPublicUpdated={onSaved}
          notify={notify}
        />

        <section className="dash-panel" id="admin-gallery">
          <div className="panel-heading">
            <div>
              <span className="panel-number">03</span>
              <h2>Wedding gallery</h2>
            </div>
            <span className="image-count">{gallery.length} images</span>
          </div>
          <form className="upload-row" onSubmit={uploadGallery}>
            <label className="file-pick">
              <ImagePlus size={19} />
              <span>{file ? file.name : 'Choose an image'}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/avif"
                onChange={(e) => setFile(e.target.files[0] || null)}
              />
            </label>
            <input
              className="caption-input"
              placeholder="Image caption (optional)"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
            />
            <button className="save-button" disabled={busy}>
              <Upload size={15} /> {busy ? 'Uploading…' : 'Upload'}
            </button>
          </form>
          <div className="admin-gallery">
            {gallery.length ? (
              gallery.map((item) => (
                <div className="admin-image" key={item.id}>
                  <img
                    src={resolveAssetUrl(item.url)}
                    alt={item.caption || 'Gallery image'}
                  />
                  <div>
                    <span>{item.caption || 'Wedding image'}</span>
                    <button
                      type="button"
                      onClick={() => removeGallery(item.id)}
                      aria-label="Delete image"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="empty-gallery">
                <ImagePlus size={25} />
                <span>Your gallery is waiting for its first image.</span>
                <small>
                  Upload a few wedding and celebration photos to bring this section to life.
                </small>
              </div>
            )}
          </div>
        </section>

        <p className="dash-footnote">
          <LockKeyhole size={13} /> Only authorized administrators can access these controls.
        </p>
      </main>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);
