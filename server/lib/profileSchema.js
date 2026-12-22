export const DEFAULT_SETTINGS = {
  businessName: 'Abdullah Marriage Bureau',
  eyebrow: 'Trusted Connections, Lifelong Relations',
  headline: 'Your Partner for a Beautiful Beginning',
  intro:
    'At Abdullah Marriage Bureau, we understand the importance of finding the right life partner. We are dedicated to helping individuals and families connect for a happy, respectful and successful future together.',
  phone: '03219435207',
  email: '',
  location: 'Lahore, Pakistan',
  primaryCta: 'Start a Conversation',
  trustItems: [
    { title: '100% Verified Profiles', detail: 'Profiles reviewed with care', icon: 'shield' },
    { title: 'Confidential & Secure Service', detail: 'Your privacy comes first', icon: 'privacy' },
    { title: 'Trusted by Thousands', detail: 'A thoughtful, personal approach', icon: 'diamond' },
    { title: 'Personalized Matchmaking', detail: 'Connections that matter', icon: 'heart' }
  ],
  footerLine: 'Your dream match is our mission',
  footerItems: [
    'All religions welcome',
    'Family environment',
    'Experienced matchmakers',
    'Privacy guaranteed'
  ]
};

export const PROFILE_FIELD_MAP = [
  // A. Personal Information
  { key: 'gender', column: 'gender', type: 'enum', defaultPublic: true, maxLen: 20 },
  { key: 'age', column: 'age', type: 'int', defaultPublic: true },
  { key: 'dateOfBirth', column: 'date_of_birth', type: 'date', defaultPublic: false, maxLen: 20 },
  { key: 'height', column: 'height', type: 'string', defaultPublic: true, maxLen: 40 },
  { key: 'maritalStatus', column: 'marital_status', type: 'string', defaultPublic: true, maxLen: 40 },
  { key: 'religion', column: 'religion', type: 'string', defaultPublic: true, maxLen: 80 },
  { key: 'sect', column: 'sect', type: 'string', defaultPublic: true, maxLen: 80 },
  { key: 'caste', column: 'caste', type: 'string', defaultPublic: true, maxLen: 80 },
  { key: 'motherTongue', column: 'mother_tongue', type: 'string', defaultPublic: true, maxLen: 80 },
  { key: 'nationality', column: 'nationality', type: 'string', defaultPublic: true, maxLen: 80 },
  { key: 'city', column: 'city', type: 'string', defaultPublic: true, maxLen: 100 },
  { key: 'country', column: 'country', type: 'string', defaultPublic: true, maxLen: 100 },

  // B. Education & Career
  { key: 'education', column: 'education', type: 'string', defaultPublic: true, maxLen: 160 },
  { key: 'profession', column: 'profession', type: 'string', defaultPublic: true, maxLen: 160 },
  { key: 'organization', column: 'organization', type: 'string', defaultPublic: true, maxLen: 160 },
  { key: 'monthlyIncome', column: 'monthly_income', type: 'string', defaultPublic: false, maxLen: 80 },

  // C. Family Information
  { key: 'fatherProfession', column: 'father_profession', type: 'string', defaultPublic: false, maxLen: 160 },
  { key: 'motherProfession', column: 'mother_profession', type: 'string', defaultPublic: false, maxLen: 160 },
  { key: 'brothers', column: 'brothers', type: 'nullable_int', defaultPublic: false },
  { key: 'sisters', column: 'sisters', type: 'nullable_int', defaultPublic: false },
  { key: 'marriedBrothers', column: 'married_brothers', type: 'nullable_int', defaultPublic: false },
  { key: 'marriedSisters', column: 'married_sisters', type: 'nullable_int', defaultPublic: false },
  { key: 'familyType', column: 'family_type', type: 'string', defaultPublic: true, maxLen: 30 },
  { key: 'familyResidence', column: 'family_residence', type: 'string', defaultPublic: false, maxLen: 160 },

  // D. Partner Preferences
  { key: 'preferredAgeRange', column: 'preferred_age_range', type: 'string', defaultPublic: true, maxLen: 80 },
  { key: 'preferredHeight', column: 'preferred_height', type: 'string', defaultPublic: true, maxLen: 80 },
  { key: 'preferredEducation', column: 'preferred_education', type: 'string', defaultPublic: true, maxLen: 160 },
  { key: 'preferredCity', column: 'preferred_city', type: 'string', defaultPublic: true, maxLen: 120 },
  { key: 'preferredProfession', column: 'preferred_profession', type: 'string', defaultPublic: true, maxLen: 160 },
  { key: 'otherExpectations', column: 'other_expectations', type: 'text', defaultPublic: true, maxLen: 1000 },

  // E. Additional Information
  { key: 'introduction', column: 'introduction', type: 'text', defaultPublic: true, maxLen: 1500 },
  { key: 'hobbies', column: 'hobbies', type: 'text', defaultPublic: true, maxLen: 500 },
  { key: 'additionalNotes', column: 'additional_notes', type: 'text', defaultPublic: false, maxLen: 1500 }
];

export const VISIBILITY_KEYS = [
  ...PROFILE_FIELD_MAP.map((f) => f.key),
  'photo'
];

export const DEFAULT_VISIBILITY = VISIBILITY_KEYS.reduce((acc, key) => {
  if (key === 'photo') {
    acc[key] = false;
  } else {
    const field = PROFILE_FIELD_MAP.find((f) => f.key === key);
    acc[key] = field ? field.defaultPublic : false;
  }
  return acc;
}, {});

export function normalizeGender(raw) {
  const val = String(raw || '').trim().toLowerCase();
  if (val === 'female' || val === 'bride') return 'Female';
  if (val === 'male' || val === 'groom') return 'Male';
  return String(raw || '').trim();
}

export function normalizeVisibility(raw) {
  let parsed = raw;
  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = {};
    }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    parsed = {};
  }
  const result = { ...DEFAULT_VISIBILITY };
  for (const key of VISIBILITY_KEYS) {
    if (key in parsed) {
      result[key] = Boolean(parsed[key]);
    }
  }
  return result;
}

export function parseNullableInt(raw) {
  if (raw === undefined || raw === null || String(raw).trim() === '') return null;
  const n = Number(String(raw).trim());
  if (!Number.isInteger(n) || n < 0 || n > 30) return NaN;
  return n;
}

export function extractProfilePayload(body = {}, existing = null) {
  const data = {};

  for (const field of PROFILE_FIELD_MAP) {
    const hasInput = Object.prototype.hasOwnProperty.call(body, field.key) && body[field.key] !== undefined;
    if (!hasInput) {
      if (existing) {
        data[field.key] = existing[field.column] ?? (field.type === 'nullable_int' ? null : '');
      } else {
        data[field.key] = field.key === 'maritalStatus' ? 'Never married' : (field.type === 'nullable_int' ? null : '');
      }
      continue;
    }

    const raw = body[field.key];
    if (field.key === 'gender') {
      data[field.key] = normalizeGender(raw);
    } else if (field.type === 'int') {
      data[field.key] = Number(String(raw).trim());
    } else if (field.type === 'nullable_int') {
      data[field.key] = parseNullableInt(raw);
    } else {
      const str = String(raw ?? '').trim();
      data[field.key] = field.maxLen ? str.slice(0, field.maxLen) : str;
    }
  }

  if (Object.prototype.hasOwnProperty.call(body, 'visibility') && body.visibility !== undefined) {
    data.visibility = normalizeVisibility(body.visibility);
  } else if (existing) {
    data.visibility = normalizeVisibility(existing.visibility_json);
  } else {
    data.visibility = { ...DEFAULT_VISIBILITY };
  }

  return data;
}

export function validateProfilePayload(p) {
  if (!['Female', 'Male'].includes(p.gender)) {
    return 'Please select Female or Male for gender.';
  }
  if (!Number.isInteger(p.age) || p.age < 18 || p.age > 100) {
    return 'Age must be a whole number between 18 and 100.';
  }
  if (!p.city || !p.city.trim()) {
    return 'Current city is required.';
  }
  if (p.dateOfBirth && !/^\d{4}-\d{2}-\d{2}$/.test(p.dateOfBirth)) {
    return 'Date of birth must be in YYYY-MM-DD format.';
  }
  if (p.maritalStatus && !['Never married', 'Divorced', 'Widowed', 'Separated'].includes(p.maritalStatus)) {
    return 'Please choose a valid marital status.';
  }
  if (p.familyType && !['', 'Joint', 'Nuclear'].includes(p.familyType)) {
    return 'Family type must be Joint or Nuclear.';
  }

  for (const [label, val] of [
    ['Number of brothers', p.brothers],
    ['Number of sisters', p.sisters],
    ['Married brothers', p.marriedBrothers],
    ['Married sisters', p.marriedSisters]
  ]) {
    if (Number.isNaN(val)) {
      return `${label} must be a whole number between 0 and 30.`;
    }
  }

  if (p.brothers !== null && p.marriedBrothers !== null && p.marriedBrothers > p.brothers) {
    return 'Married brothers cannot exceed total number of brothers.';
  }
  if (p.sisters !== null && p.marriedSisters !== null && p.marriedSisters > p.sisters) {
    return 'Married sisters cannot exceed total number of sisters.';
  }

  return null;
}

export function toAdminProfile(row) {
  if (!row) return null;
  const visibility = normalizeVisibility(row.visibility_json);
  const hasPhoto = Boolean(row.filename);

  const out = {
    id: Number(row.id),
    published: Boolean(row.published),
    hasPhoto,
    imageProvider: row.image_provider || (hasPhoto ? 'local' : null),
    imageUrl: hasPhoto ? `/api/admin/profiles/${row.id}/image` : null,
    visibility,
    createdAt: row.created_at || null,
    updatedAt: row.updated_at || null
  };

  for (const field of PROFILE_FIELD_MAP) {
    let val = row[field.column];
    if (field.key === 'gender') {
      val = normalizeGender(val);
    } else if (field.type === 'int') {
      val = Number(val);
    } else if (field.type === 'nullable_int') {
      val = val === null || val === undefined || val === '' ? null : Number(val);
    } else {
      val = val ?? '';
    }
    out[field.key] = val;
  }

  return out;
}

export function toPublicProfile(row) {
  if (!row || !row.published) return null;
  const visibility = normalizeVisibility(row.visibility_json);
  const hasPublicPhoto = Boolean(row.filename) && Boolean(visibility.photo);

  const out = {
    id: Number(row.id),
    hasPhoto: hasPublicPhoto,
    photoUrl: hasPublicPhoto ? `/api/profiles/${row.id}/image` : null
  };

  for (const field of PROFILE_FIELD_MAP) {
    if (!visibility[field.key]) continue;
    let val = row[field.column];
    if (val === null || val === undefined) continue;
    if (field.key === 'gender') {
      val = normalizeGender(val);
    } else if (field.type === 'int' || field.type === 'nullable_int') {
      val = Number(val);
    } else {
      val = String(val).trim();
      if (!val) continue;
    }
    out[field.key] = val;
  }

  return out;
}
