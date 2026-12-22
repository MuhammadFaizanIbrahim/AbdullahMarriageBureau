export const MARITAL_STATUS_OPTIONS = [
  'Never married',
  'Divorced',
  'Widowed',
  'Separated'
];

export const FAMILY_TYPE_OPTIONS = [
  { value: '', label: 'Select family type' },
  { value: 'Joint', label: 'Joint' },
  { value: 'Nuclear', label: 'Nuclear' }
];

export const PROFILE_SECTIONS = [
  {
    id: 'personal',
    number: '01',
    title: 'Personal Information',
    publicTitle: 'Personal Information',
    description: 'Core details about the individual. Sensitive items like Date of Birth stay private by default.',
    fields: [
      { key: 'gender', label: 'Gender', type: 'select', options: ['Female', 'Male'], required: true, defaultPublic: true },
      { key: 'age', label: 'Age', type: 'number', min: 18, max: 100, required: true, placeholder: 'e.g. 26', defaultPublic: true },
      { key: 'dateOfBirth', label: 'Date of Birth (optional)', type: 'date', defaultPublic: false, sensitive: true },
      { key: 'height', label: 'Height', type: 'text', placeholder: 'e.g. 5 ft 6 in', defaultPublic: true },
      { key: 'maritalStatus', label: 'Marital Status', type: 'select', options: MARITAL_STATUS_OPTIONS, defaultPublic: true },
      { key: 'religion', label: 'Religion', type: 'text', placeholder: 'e.g. Islam', defaultPublic: true },
      { key: 'sect', label: 'Sect', type: 'text', placeholder: 'e.g. Sunni', defaultPublic: true },
      { key: 'caste', label: 'Caste / Community', type: 'text', placeholder: 'e.g. Arain, Rajput, Syed', defaultPublic: true },
      { key: 'motherTongue', label: 'Mother Tongue', type: 'text', placeholder: 'e.g. Urdu, Punjabi', defaultPublic: true },
      { key: 'nationality', label: 'Nationality', type: 'text', placeholder: 'e.g. Pakistani', defaultPublic: true },
      { key: 'city', label: 'Current City', type: 'text', required: true, placeholder: 'e.g. Lahore', defaultPublic: true },
      { key: 'country', label: 'Country', type: 'text', placeholder: 'e.g. Pakistan', defaultPublic: true }
    ]
  },
  {
    id: 'career',
    number: '02',
    title: 'Education & Career',
    publicTitle: 'Education & Career',
    description: 'Academic and professional background. Monthly income stays private unless you approve it.',
    fields: [
      { key: 'education', label: 'Education', type: 'text', placeholder: 'e.g. MS Computer Science', defaultPublic: true },
      { key: 'profession', label: 'Profession', type: 'text', placeholder: 'e.g. Software Engineer', defaultPublic: true },
      { key: 'organization', label: 'Organization / Business', type: 'text', placeholder: 'e.g. Company or family business', defaultPublic: true },
      { key: 'monthlyIncome', label: 'Monthly Income (optional)', type: 'text', placeholder: 'e.g. PKR 250,000', defaultPublic: false, sensitive: true }
    ]
  },
  {
    id: 'family',
    number: '03',
    title: 'Family Information',
    publicTitle: 'Family Background',
    description: 'Family details are kept private by default except family type, so you stay in full control.',
    fields: [
      { key: 'fatherProfession', label: "Father's Profession", type: 'text', placeholder: 'e.g. Businessman / Retired Officer', defaultPublic: false, sensitive: true },
      { key: 'motherProfession', label: "Mother's Profession", type: 'text', placeholder: 'e.g. Homemaker / Teacher', defaultPublic: false, sensitive: true },
      { key: 'brothers', label: 'Number of Brothers', type: 'number', min: 0, max: 30, placeholder: '0', defaultPublic: false, sensitive: true },
      { key: 'sisters', label: 'Number of Sisters', type: 'number', min: 0, max: 30, placeholder: '0', defaultPublic: false, sensitive: true },
      { key: 'marriedBrothers', label: 'Married Brothers', type: 'number', min: 0, max: 30, placeholder: '0', defaultPublic: false, sensitive: true },
      { key: 'marriedSisters', label: 'Married Sisters', type: 'number', min: 0, max: 30, placeholder: '0', defaultPublic: false, sensitive: true },
      { key: 'familyType', label: 'Family Type', type: 'select-objects', options: FAMILY_TYPE_OPTIONS, defaultPublic: true },
      { key: 'familyResidence', label: 'Family Residence', type: 'text', placeholder: 'e.g. Own house in Model Town', defaultPublic: false, sensitive: true }
    ]
  },
  {
    id: 'preferences',
    number: '04',
    title: 'Partner Preferences',
    publicTitle: 'Partner Preferences',
    description: 'Qualities and background preferred in a prospective life partner.',
    fields: [
      { key: 'preferredAgeRange', label: 'Preferred Age Range', type: 'text', placeholder: 'e.g. 24 – 30 years', defaultPublic: true },
      { key: 'preferredHeight', label: 'Preferred Height', type: 'text', placeholder: 'e.g. 5 ft 6 in or above', defaultPublic: true },
      { key: 'preferredEducation', label: 'Preferred Education', type: 'text', placeholder: "e.g. Bachelor's or Master's", defaultPublic: true },
      { key: 'preferredCity', label: 'Preferred City', type: 'text', placeholder: 'e.g. Lahore / Islamabad', defaultPublic: true },
      { key: 'preferredProfession', label: 'Preferred Profession', type: 'text', placeholder: 'e.g. Well-settled professional', defaultPublic: true },
      { key: 'otherExpectations', label: 'Other Partner Expectations', type: 'textarea', rows: 3, wide: true, maxLength: 1000, placeholder: 'Any additional expectations regarding values, lifestyle, or family.', defaultPublic: true }
    ]
  },
  {
    id: 'about',
    number: '05',
    title: 'About the Profile',
    publicTitle: 'About the Profile',
    description: 'Share an introduction and interests. Additional notes stay private for bureau staff by default.',
    fields: [
      { key: 'introduction', label: 'Detailed Introduction', type: 'textarea', rows: 4, wide: true, maxLength: 1500, placeholder: 'A respectful summary of personality, values, and background.', defaultPublic: true },
      { key: 'hobbies', label: 'Hobbies & Interests', type: 'textarea', rows: 2, wide: true, maxLength: 500, placeholder: 'e.g. Reading, travel, cooking, cricket', defaultPublic: true },
      { key: 'additionalNotes', label: 'Additional Notes (private by default)', type: 'textarea', rows: 3, wide: true, maxLength: 1500, placeholder: 'Internal notes, contact details, or reminders. Hidden publicly unless enabled.', defaultPublic: false, sensitive: true }
    ]
  }
];

export const ALL_PROFILE_FIELDS = PROFILE_SECTIONS.flatMap((s) => s.fields);

export const DEFAULT_VISIBILITY = ALL_PROFILE_FIELDS.reduce(
  (acc, f) => {
    acc[f.key] = Boolean(f.defaultPublic);
    return acc;
  },
  { photo: false }
);

export const SENSITIVE_KEYS = [
  ...ALL_PROFILE_FIELDS.filter((f) => f.sensitive).map((f) => f.key),
  'photo'
];

export function createEmptyProfileForm() {
  const form = {};
  for (const field of ALL_PROFILE_FIELDS) {
    if (field.key === 'gender') form[field.key] = 'Female';
    else if (field.key === 'maritalStatus') form[field.key] = 'Never married';
    else form[field.key] = '';
  }
  return form;
}

export function profileToForm(profile) {
  const form = createEmptyProfileForm();
  for (const field of ALL_PROFILE_FIELDS) {
    const val = profile[field.key];
    form[field.key] = val === null || val === undefined ? '' : String(val);
  }
  return form;
}

export function hasDisplayValue(val) {
  if (val === null || val === undefined) return false;
  return String(val).trim() !== '';
}

export function formatFieldValue(field, val) {
  if (!hasDisplayValue(val)) return '';
  if (field.key === 'age') return `${val} years`;
  return String(val);
}

export function buildWhatsappUrl(phone, message = '') {
  const digits = String(phone || '').replace(/\D/g, '');
  const normalized = digits.startsWith('0') ? `92${digits.slice(1)}` : digits;
  const base = `https://wa.me/${normalized}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

export function buildProfileEnquiryMessage(profile, businessName) {
  const parts = [`Profile #${profile.id}`];
  if (profile.gender) parts.push(profile.gender);
  if (profile.age) parts.push(`${profile.age} yrs`);
  if (profile.city) parts.push(profile.city);
  return `Assalam-o-Alaikum, I would like to enquire about ${parts.join(', ')} listed on ${businessName || 'Abdullah Marriage Bureau'}.`;
}
