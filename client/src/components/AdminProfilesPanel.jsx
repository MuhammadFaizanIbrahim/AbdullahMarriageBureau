import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  ImagePlus,
  LockKeyhole,
  Pencil,
  Plus,
  ShieldAlert,
  Trash2,
  UsersRound,
  X
} from 'lucide-react';
import AuthImage from './AuthImage';
import {
  PROFILE_SECTIONS,
  DEFAULT_VISIBILITY,
  SENSITIVE_KEYS,
  createEmptyProfileForm,
  profileToForm,
  hasDisplayValue,
  formatFieldValue
} from '../profileFields';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 8 * 1024 * 1024;

export default function AdminProfilesPanel({
  apiBase,
  token,
  profiles,
  setProfiles,
  onReload,
  onPublicUpdated,
  notify
}) {
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(createEmptyProfileForm);
  const [visibility, setVisibility] = useState({ ...DEFAULT_VISIBILITY });
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [existingHasPhoto, setExistingHasPhoto] = useState(false);
  const [existingImageUrl, setExistingImageUrl] = useState('');
  const [removePhoto, setRemovePhoto] = useState(false);
  const [expandedId, setExpandedId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');

  const formRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!photoFile) {
      setPhotoPreview('');
      return;
    }
    const url = URL.createObjectURL(photoFile);
    setPhotoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photoFile]);

  function resetForm() {
    setEditingId(null);
    setForm(createEmptyProfileForm());
    setVisibility({ ...DEFAULT_VISIBILITY });
    setPhotoFile(null);
    setPhotoPreview('');
    setExistingHasPhoto(false);
    setExistingImageUrl('');
    setRemovePhoto(false);
    setFormError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  function startEdit(profile) {
    setEditingId(profile.id);
    setForm(profileToForm(profile));
    setVisibility({ ...DEFAULT_VISIBILITY, ...(profile.visibility || {}) });
    setPhotoFile(null);
    setExistingHasPhoto(Boolean(profile.hasPhoto));
    setExistingImageUrl(profile.imageUrl ? `${apiBase}${profile.imageUrl}?t=${Date.now()}` : '');
    setRemovePhoto(false);
    setFormError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  }

  function updateField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (formError) setFormError('');
  }

  function toggleVisibility(key) {
    setVisibility((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  function applyVisibilityPreset(mode) {
    if (mode === 'recommended') {
      setVisibility({ ...DEFAULT_VISIBILITY });
    } else if (mode === 'hideSensitive') {
      setVisibility((prev) => {
        const next = { ...prev };
        for (const k of SENSITIVE_KEYS) next[k] = false;
        return next;
      });
    } else if (mode === 'allPrivate') {
      setVisibility((prev) => {
        const next = { ...prev };
        Object.keys(next).forEach((k) => {
          next[k] = k === 'gender' || k === 'age' || k === 'city';
        });
        return next;
      });
    }
  }

  function handleFileChange(e) {
    const chosen = e.target.files?.[0];
    if (!chosen) return;
    if (!ALLOWED_TYPES.includes(chosen.type)) {
      setFormError('Please select a JPG, JPEG, PNG, or WEBP image.');
      e.target.value = '';
      return;
    }
    if (chosen.size > MAX_BYTES) {
      setFormError('Profile photo must be 8 MB or smaller.');
      e.target.value = '';
      return;
    }
    setFormError('');
    setPhotoFile(chosen);
    setRemovePhoto(false);
  }

  function handleRemovePhoto() {
    setPhotoFile(null);
    setPhotoPreview('');
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (existingHasPhoto) {
      setRemovePhoto(true);
      setVisibility((prev) => ({ ...prev, photo: false }));
    }
  }

  function validateClient() {
    if (!['Female', 'Male'].includes(form.gender)) {
      return 'Please select Female or Male for gender.';
    }
    const ageNum = Number(form.age);
    if (!Number.isInteger(ageNum) || ageNum < 18 || ageNum > 100) {
      return 'Age must be a whole number between 18 and 100.';
    }
    if (!String(form.city || '').trim()) {
      return 'Current city is required.';
    }
    const brothers = form.brothers === '' ? null : Number(form.brothers);
    const sisters = form.sisters === '' ? null : Number(form.sisters);
    const mBrothers = form.marriedBrothers === '' ? null : Number(form.marriedBrothers);
    const mSisters = form.marriedSisters === '' ? null : Number(form.marriedSisters);
    if (brothers !== null && mBrothers !== null && mBrothers > brothers) {
      return 'Married brothers cannot exceed total number of brothers.';
    }
    if (sisters !== null && mSisters !== null && mSisters > sisters) {
      return 'Married sisters cannot exceed total number of sisters.';
    }
    return null;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const err = validateClient();
    if (err) {
      setFormError(err);
      notify(err, 'error');
      return;
    }

    setBusy(true);
    setFormError('');
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([key, val]) => {
        fd.append(key, val ?? '');
      });
      fd.append('visibility', JSON.stringify(visibility));
      if (photoFile) {
        fd.append('image', photoFile);
      }
      if (removePhoto) {
        fd.append('removePhoto', 'true');
      }

      const url = editingId
        ? `${apiBase}/api/admin/profiles/${editingId}`
        : `${apiBase}/api/admin/profiles`;
      const res = await fetch(url, {
        method: editingId ? 'PUT' : 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: fd
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save profile.');

      setProfiles((list) =>
        editingId
          ? list.map((item) => (item.id === data.profile.id ? data.profile : item))
          : [data.profile, ...list]
      );
      const wasEdit = Boolean(editingId);
      resetForm();
      notify(
        wasEdit
          ? 'Profile updated successfully.'
          : 'Profile created as Draft. Review privacy settings and click Publish when ready.',
        'success'
      );
      await onPublicUpdated();
    } catch (err) {
      setFormError(err.message);
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleTogglePublish(profile) {
    setBusy(true);
    try {
      const res = await fetch(`${apiBase}/api/admin/profiles/${profile.id}/publish`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ published: !profile.published })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update publication status.');
      setProfiles((list) => list.map((x) => (x.id === profile.id ? data.profile : x)));
      notify(
        data.profile.published
          ? `Profile #${profile.id} is now published on the website.`
          : `Profile #${profile.id} has been hidden (draft).`,
        'success'
      );
      await onPublicUpdated();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(profile) {
    if (!confirm(`Permanently delete Profile #${profile.id} (${profile.gender}, ${profile.age}, ${profile.city}) and its uploaded photo?`)) {
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`${apiBase}/api/admin/profiles/${profile.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store'
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not delete profile.');
      if (editingId === profile.id) resetForm();
      if (expandedId === profile.id) setExpandedId(null);
      await onReload();
      await onPublicUpdated();
      notify(`Profile #${profile.id} permanently deleted.`, 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  const publishedCount = profiles.filter((p) => p.published).length;
  const filteredProfiles = profiles.filter((p) => {
    if (filterStatus === 'published') return p.published;
    if (filterStatus === 'draft') return !p.published;
    return true;
  });

  const showingCurrentPhoto = !photoPreview && existingHasPhoto && !removePhoto && existingImageUrl;

  return (
    <section className="dash-panel" id="admin-profiles">
      <div className="panel-heading">
        <div>
          <span className="panel-number">02</span>
          <h2>Marriage profiles</h2>
        </div>
        <span className="image-count">
          {profiles.length} total · {publishedCount} published · {profiles.length - publishedCount} drafts
        </span>
      </div>

      <p className="profile-admin-note">
        Use the <b>Public / Private</b> toggle next to each field to control exactly what visitors can see.
        Sensitive fields (photo, date of birth, monthly income, family details, and additional notes) stay{' '}
        <b>Private</b> by default.
      </p>

      <form className="profile-form" onSubmit={handleSubmit} ref={formRef}>
        <div className="profile-form-top">
          <div>
            <div className="profile-form-title">
              {editingId ? `Editing Profile #${editingId}` : 'Add a New Marriage Profile'}
            </div>
            <p className="profile-form-sub">
              Fields marked with <span className="req-star">*</span> are required.
            </p>
          </div>
          <div className="privacy-presets">
            <span className="presets-label">Privacy presets:</span>
            <button type="button" onClick={() => applyVisibilityPreset('recommended')}>
              Recommended
            </button>
            <button type="button" onClick={() => applyVisibilityPreset('hideSensitive')}>
              Hide sensitive
            </button>
            <button type="button" onClick={() => applyVisibilityPreset('allPrivate')}>
              Minimal public
            </button>
          </div>
        </div>

        {formError && (
          <div className="form-inline-error" role="alert">
            <ShieldAlert size={16} />
            <span>{formError}</span>
          </div>
        )}

        {PROFILE_SECTIONS.map((section) => (
          <div className="profile-section-card" key={section.id}>
            <div className="profile-section-head">
              <div>
                <span className="profile-section-num">{section.number}</span>
                <h3>{section.title}</h3>
              </div>
              <p>{section.description}</p>
            </div>

            <div className="field-grid profile-field-grid">
              {section.fields.map((field) => {
                const isPublic = Boolean(visibility[field.key]);
                return (
                  <div
                    className={`profile-input-wrap${field.wide ? ' wide' : ''}`}
                    key={field.key}
                  >
                    <div className="field-label-row">
                      <label htmlFor={`pf-${field.key}`}>
                        {field.label}
                        {field.required && <span className="req-star"> *</span>}
                      </label>
                      <button
                        type="button"
                        className={`vis-toggle ${isPublic ? 'is-public' : 'is-private'}`}
                        onClick={() => toggleVisibility(field.key)}
                        title={
                          isPublic
                            ? 'Visible on public website (click to make private)'
                            : 'Hidden from public website (click to make public)'
                        }
                      >
                        {isPublic ? <Eye size={12} /> : <EyeOff size={12} />}
                        <span>{isPublic ? 'Public' : 'Private'}</span>
                      </button>
                    </div>

                    {field.type === 'select' && (
                      <select
                        id={`pf-${field.key}`}
                        value={form[field.key]}
                        required={field.required}
                        onChange={(e) => updateField(field.key, e.target.value)}
                      >
                        {field.options.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    )}

                    {field.type === 'select-objects' && (
                      <select
                        id={`pf-${field.key}`}
                        value={form[field.key]}
                        onChange={(e) => updateField(field.key, e.target.value)}
                      >
                        {field.options.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    )}

                    {field.type === 'textarea' && (
                      <textarea
                        id={`pf-${field.key}`}
                        rows={field.rows || 3}
                        maxLength={field.maxLength}
                        placeholder={field.placeholder}
                        value={form[field.key]}
                        onChange={(e) => updateField(field.key, e.target.value)}
                      />
                    )}

                    {(field.type === 'text' || field.type === 'number' || field.type === 'date') && (
                      <input
                        id={`pf-${field.key}`}
                        type={field.type}
                        min={field.min}
                        max={field.max}
                        required={field.required}
                        placeholder={field.placeholder}
                        value={form[field.key]}
                        onChange={(e) => updateField(field.key, e.target.value)}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}

        {/* Section 06: Profile Photograph */}
        <div className="profile-section-card">
          <div className="profile-section-head">
            <div>
              <span className="profile-section-num">06</span>
              <h3>Profile Photograph</h3>
            </div>
            <p>Supports JPG, JPEG, PNG, and WEBP (max 8 MB). Stored privately unless approved below.</p>
          </div>

          <div className="photo-editor-grid">
            <div className="photo-preview-box">
              {photoPreview ? (
                <img src={photoPreview} alt="New profile preview" />
              ) : showingCurrentPhoto ? (
                <AuthImage
                  src={existingImageUrl}
                  token={token}
                  alt={`Profile #${editingId} photo`}
                  fallback={
                    <div className="photo-placeholder">
                      <UsersRound size={28} />
                      <span>Photo file missing</span>
                    </div>
                  }
                />
              ) : (
                <div className="photo-placeholder">
                  <UsersRound size={30} />
                  <span>{removePhoto ? 'Will be removed on save' : 'No photo uploaded'}</span>
                </div>
              )}
            </div>

            <div className="photo-controls">
              <label className="file-pick photo-file-btn">
                <ImagePlus size={18} />
                <span>
                  {photoFile
                    ? photoFile.name
                    : showingCurrentPhoto
                      ? 'Replace existing photo'
                      : 'Upload profile photo'}
                </span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                />
              </label>

              {(photoPreview || showingCurrentPhoto) && (
                <button
                  type="button"
                  className="remove-photo-btn"
                  onClick={handleRemovePhoto}
                >
                  <Trash2 size={14} /> Remove photo
                </button>
              )}

              {removePhoto && existingHasPhoto && !photoFile && (
                <button
                  type="button"
                  className="undo-remove-btn"
                  onClick={() => setRemovePhoto(false)}
                >
                  Keep existing photo
                </button>
              )}

              <div className="photo-visibility-box">
                <div>
                  <strong>Public photo visibility</strong>
                  <small>
                    {visibility.photo
                      ? 'Approved: photo will be shown on the public profile card when published.'
                      : 'Private: photo is accessible ONLY inside this admin dashboard.'}
                  </small>
                </div>
                <button
                  type="button"
                  className={`vis-toggle ${visibility.photo ? 'is-public' : 'is-private'}`}
                  onClick={() => toggleVisibility('photo')}
                >
                  {visibility.photo ? <Eye size={12} /> : <LockKeyhole size={12} />}
                  <span>{visibility.photo ? 'Public' : 'Private'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="profile-form-actions">
          <button type="submit" className="save-button" disabled={busy}>
            {busy ? (
              'Saving…'
            ) : editingId ? (
              'Save Profile Changes'
            ) : (
              <>
                <Plus size={15} /> Create Profile
              </>
            )}
          </button>
          {editingId && (
            <button type="button" className="cancel-profile" onClick={resetForm} disabled={busy}>
              <X size={14} /> Cancel Edit
            </button>
          )}
        </div>
      </form>

      {/* Admin Profiles List */}
      <div className="profile-list-toolbar">
        <h3>Saved Profiles ({filteredProfiles.length})</h3>
        <div className="status-filter-tabs">
          <button
            type="button"
            className={filterStatus === 'all' ? 'active' : ''}
            onClick={() => setFilterStatus('all')}
          >
            All ({profiles.length})
          </button>
          <button
            type="button"
            className={filterStatus === 'published' ? 'active' : ''}
            onClick={() => setFilterStatus('published')}
          >
            Published ({publishedCount})
          </button>
          <button
            type="button"
            className={filterStatus === 'draft' ? 'active' : ''}
            onClick={() => setFilterStatus('draft')}
          >
            Drafts ({profiles.length - publishedCount})
          </button>
        </div>
      </div>

      <div className="profile-admin-list">
        {filteredProfiles.length > 0 ? (
          filteredProfiles.map((p) => {
            const isExpanded = expandedId === p.id;
            const publicCount = Object.values(p.visibility || {}).filter(Boolean).length;
            return (
              <article className="profile-admin-card" key={p.id}>
                <div className="profile-admin-row">
                  <div className="profile-admin-thumb">
                    {p.hasPhoto && p.imageUrl ? (
                      <AuthImage
                        src={`${apiBase}${p.imageUrl}`}
                        token={token}
                        alt={`Profile #${p.id}`}
                        fallback={<UsersRound size={22} />}
                      />
                    ) : (
                      <UsersRound size={22} />
                    )}
                  </div>

                  <div className="profile-admin-meta">
                    <div className="profile-admin-title-line">
                      <b>
                        #{p.id} · {p.gender} · {p.age} years · {p.city}
                      </b>
                      <span className={p.published ? 'published-label' : 'draft-label'}>
                        {p.published ? 'Published' : 'Draft'}
                      </span>
                      {p.hasPhoto && (
                        <span className={`photo-badge ${p.visibility?.photo ? 'is-public' : ''}`}>
                          {p.visibility?.photo ? 'Public Photo' : 'Private Photo'}
                        </span>
                      )}
                    </div>
                    <small>
                      {[p.height, p.maritalStatus, p.education, p.profession]
                        .filter(hasDisplayValue)
                        .join(' · ') || 'No extra summary yet'}
                    </small>
                    <small className="vis-count-note">
                      {publicCount} fields approved for public display
                    </small>
                  </div>

                  <div className="profile-admin-actions">
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : p.id)}
                    >
                      {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}{' '}
                      {isExpanded ? 'Hide' : 'Details'}
                    </button>
                    <button type="button" onClick={() => startEdit(p)} disabled={busy}>
                      <Pencil size={12} /> Edit
                    </button>
                    <button
                      type="button"
                      className={p.published ? 'unpub-btn' : 'pub-btn'}
                      onClick={() => handleTogglePublish(p)}
                      disabled={busy}
                    >
                      {p.published ? 'Unpublish' : 'Publish'}
                    </button>
                    <button
                      type="button"
                      className="delete-profile"
                      onClick={() => handleDelete(p)}
                      disabled={busy}
                    >
                      <Trash2 size={12} /> Delete
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="profile-admin-expanded">
                    {PROFILE_SECTIONS.map((section) => {
                      const filled = section.fields.filter((f) => hasDisplayValue(p[f.key]));
                      if (filled.length === 0) return null;
                      return (
                        <div className="admin-detail-group" key={section.id}>
                          <h4>{section.title}</h4>
                          <div className="admin-detail-grid">
                            {filled.map((f) => {
                              const isPub = Boolean(p.visibility?.[f.key]);
                              return (
                                <div key={f.key} className={f.wide ? 'wide' : ''}>
                                  <span className="detail-label">
                                    {f.label.replace(/\s*\(optional\)|\s*\(private by default\)/gi, '')}
                                    <em className={isPub ? 'pub-dot' : 'priv-dot'}>
                                      {isPub ? 'Public' : 'Private'}
                                    </em>
                                  </span>
                                  <strong>{formatFieldValue(f, p[f.key])}</strong>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </article>
            );
          })
        ) : (
          <div className="empty-gallery">
            <UsersRound size={24} />
            <span>No matching marriage profiles yet.</span>
            <small>Use the form above to add your first profile.</small>
          </div>
        )}
      </div>
    </section>
  );
}
