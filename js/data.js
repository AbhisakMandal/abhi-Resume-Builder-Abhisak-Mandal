// Shared templates, presets, parser, ATS analyzer, and client-side exporters for abhi. web

export const ACCENT_PRESETS = [
  { id: 'steel_blue', label: 'Steel Blue', hex: '#3A6BC2' },
  { id: 'midnight_ink', label: 'Midnight Ink', hex: '#121317' },
  { id: 'slate_teal', label: 'Slate Teal', hex: '#0F6B6B' },
  { id: 'forest_pine', label: 'Forest Pine', hex: '#1B5E42' },
  { id: 'deep_indigo', label: 'Deep Indigo', hex: '#39428A' },
  { id: 'burgundy', label: 'Burgundy', hex: '#7A283B' },
];

export const SECTION_LABELS = {
  summary: 'Summary',
  experience: 'Work Experience',
  education: 'Education',
  projects: 'Projects',
  skills: 'Skills',
  certifications: 'Certifications',
  awards: 'Awards',
  languages: 'Languages',
  custom: 'Custom Sections',
};

export const DEFAULT_SECTION_ORDER = [
  'summary',
  'experience',
  'education',
  'projects',
  'skills',
  'certifications',
  'awards',
  'languages',
  'custom',
];

export const TEMPLATES = [
  {
    id: 'antigravity_clean',
    name: 'Antigravity Clean',
    category: 'Minimal',
    tagline: 'Airy geometric hierarchy with crisp steel hairline',
    atsRating: '99% ATS',
    headerStyle: 'ACCENT_TOP_BAND',
    recommendedFont: 'GEOMETRIC',
    recommendedDensity: 'STANDARD',
    recommendedAccentId: 'steel_blue',
    recommendedSectionOrder: ['summary', 'experience', 'projects', 'education', 'skills', 'certifications', 'awards', 'languages', 'custom'],
    boldSectionCaps: true,
    leftAccentDivider: false,
    monoMetaTags: false,
  },
  {
    id: 'classic_executive',
    name: 'Classic Executive',
    category: 'Executive',
    tagline: 'Centered formal header with authoritative serif rhythm',
    atsRating: '99% ATS',
    headerStyle: 'CENTERED',
    recommendedFont: 'SERIF',
    recommendedDensity: 'STANDARD',
    recommendedAccentId: 'midnight_ink',
    recommendedSectionOrder: ['summary', 'experience', 'education', 'skills', 'awards', 'certifications', 'projects', 'languages', 'custom'],
    boldSectionCaps: true,
    leftAccentDivider: false,
    monoMetaTags: false,
  },
  {
    id: 'modern_minimal',
    name: 'Modern Minimal',
    category: 'Minimal',
    tagline: 'Left-aligned clarity with strong horizontal rules',
    atsRating: '99% ATS',
    headerStyle: 'LEFT_RULED',
    recommendedFont: 'GROTESK',
    recommendedDensity: 'STANDARD',
    recommendedAccentId: 'midnight_ink',
    recommendedSectionOrder: ['summary', 'experience', 'education', 'projects', 'skills', 'certifications', 'awards', 'languages', 'custom'],
    boldSectionCaps: true,
    leftAccentDivider: false,
    monoMetaTags: false,
  },
  {
    id: 'tech_engineer',
    name: 'Tech Engineer',
    category: 'Tech',
    tagline: 'Skills-forward layout with crisp monospace metadata',
    atsRating: '98% ATS',
    headerStyle: 'SPLIT_BAR',
    recommendedFont: 'GROTESK',
    recommendedDensity: 'COMPACT',
    recommendedAccentId: 'steel_blue',
    recommendedSectionOrder: ['skills', 'experience', 'projects', 'education', 'certifications', 'summary', 'awards', 'languages', 'custom'],
    boldSectionCaps: true,
    leftAccentDivider: false,
    monoMetaTags: true,
  },
  {
    id: 'campus_fresher',
    name: 'Campus Fresher',
    category: 'Student',
    tagline: 'Education and projects lead for internships & placements',
    atsRating: '99% ATS',
    headerStyle: 'CENTERED',
    recommendedFont: 'GEOMETRIC',
    recommendedDensity: 'STANDARD',
    recommendedAccentId: 'slate_teal',
    recommendedSectionOrder: ['education', 'projects', 'skills', 'experience', 'certifications', 'awards', 'summary', 'languages', 'custom'],
    boldSectionCaps: true,
    leftAccentDivider: false,
    monoMetaTags: false,
  },
  {
    id: 'swiss_grid',
    name: 'Swiss Grid',
    category: 'Minimal',
    tagline: 'Precision left alignment with disciplined whitespace',
    atsRating: '99% ATS',
    headerStyle: 'MINIMAL_UPPERCASE',
    recommendedFont: 'GROTESK',
    recommendedDensity: 'AIRY',
    recommendedAccentId: 'midnight_ink',
    recommendedSectionOrder: ['summary', 'experience', 'projects', 'education', 'skills', 'languages', 'certifications', 'awards', 'custom'],
    boldSectionCaps: true,
    leftAccentDivider: true,
    monoMetaTags: false,
  },
  {
    id: 'corporate_ledger',
    name: 'Corporate Ledger',
    category: 'Executive',
    tagline: 'Balanced split contact bar built for finance & consulting',
    atsRating: '99% ATS',
    headerStyle: 'SPLIT_BAR',
    recommendedFont: 'SERIF',
    recommendedDensity: 'STANDARD',
    recommendedAccentId: 'deep_indigo',
    recommendedSectionOrder: ['summary', 'experience', 'education', 'skills', 'certifications', 'awards', 'projects', 'languages', 'custom'],
    boldSectionCaps: true,
    leftAccentDivider: false,
    monoMetaTags: false,
  },
  {
    id: 'product_lead',
    name: 'Product Lead',
    category: 'Executive',
    tagline: 'Summary-first narrative emphasizing measurable impact',
    atsRating: '98% ATS',
    headerStyle: 'ACCENT_TOP_BAND',
    recommendedFont: 'GEOMETRIC',
    recommendedDensity: 'STANDARD',
    recommendedAccentId: 'forest_pine',
    recommendedSectionOrder: ['summary', 'experience', 'projects', 'skills', 'education', 'awards', 'certifications', 'languages', 'custom'],
    boldSectionCaps: false,
    leftAccentDivider: false,
    monoMetaTags: false,
  },
  {
    id: 'academic_cv',
    name: 'Academic CV',
    category: 'Academic',
    tagline: 'Generous multi-page cadence for research & fellowships',
    atsRating: '99% ATS',
    headerStyle: 'CENTERED',
    recommendedFont: 'SERIF',
    recommendedDensity: 'AIRY',
    recommendedAccentId: 'burgundy',
    recommendedSectionOrder: ['education', 'experience', 'projects', 'awards', 'certifications', 'skills', 'languages', 'custom', 'summary'],
    boldSectionCaps: true,
    leftAccentDivider: false,
    monoMetaTags: false,
  },
  {
    id: 'startup_builder',
    name: 'Startup Builder',
    category: 'Tech',
    tagline: 'Shipped products and links front and center',
    atsRating: '98% ATS',
    headerStyle: 'LEFT_RULED',
    recommendedFont: 'GEOMETRIC',
    recommendedDensity: 'COMPACT',
    recommendedAccentId: 'steel_blue',
    recommendedSectionOrder: ['summary', 'projects', 'experience', 'skills', 'education', 'awards', 'certifications', 'languages', 'custom'],
    boldSectionCaps: true,
    leftAccentDivider: true,
    monoMetaTags: true,
  },
  {
    id: 'editorial_serif',
    name: 'Editorial Serif',
    category: 'Academic',
    tagline: 'Refined publication-grade typography and generous margins',
    atsRating: '99% ATS',
    headerStyle: 'MINIMAL_UPPERCASE',
    recommendedFont: 'SERIF',
    recommendedDensity: 'AIRY',
    recommendedAccentId: 'midnight_ink',
    recommendedSectionOrder: ['summary', 'experience', 'education', 'awards', 'projects', 'skills', 'certifications', 'languages', 'custom'],
    boldSectionCaps: false,
    leftAccentDivider: false,
    monoMetaTags: false,
  },
  {
    id: 'ultra_compact',
    name: 'Ultra Compact',
    category: 'Student',
    tagline: 'Fits maximum achievements crisply on a single page',
    atsRating: '99% ATS',
    headerStyle: 'SPLIT_BAR',
    recommendedFont: 'GROTESK',
    recommendedDensity: 'COMPACT',
    recommendedAccentId: 'slate_teal',
    recommendedSectionOrder: ['education', 'experience', 'projects', 'skills', 'certifications', 'awards', 'summary', 'languages', 'custom'],
    boldSectionCaps: true,
    leftAccentDivider: false,
    monoMetaTags: false,
  },
];

export const TEMPLATE_CATEGORIES = ['All', 'Student', 'Tech', 'Executive', 'Academic', 'Minimal'];

export function templateById(id) {
  return TEMPLATES.find((t) => t.id === id) || TEMPLATES[0];
}

export function accentById(id) {
  return ACCENT_PRESETS.find((a) => a.id === id) || ACCENT_PRESETS[0];
}

export function newId(prefix = '') {
  const bytes = new Uint8Array(8);
  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 8; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return prefix ? `${prefix}_${hex}` : hex;
}

export function createBlankResume(overrides = {}) {
  return {
    id: overrides.id || newId('res'),
    title: overrides.title || 'Untitled Resume',
    templateId: overrides.templateId || 'antigravity_clean',
    targetRole: overrides.targetRole || '',
    accentColorId: overrides.accentColorId || 'steel_blue',
    fontStyle: overrides.fontStyle || 'GEOMETRIC',
    density: overrides.density || 'STANDARD',
    pageSize: overrides.pageSize || 'A4',
    atsScore: 0,
    shareEnabled: false,
    shareId: '',
    sectionOrder: [...DEFAULT_SECTION_ORDER],
    hiddenSections: [],
    personalInfo: {
      fullName: overrides.fullName || '',
      headline: '',
      email: overrides.email || '',
      phone: '',
      location: '',
      linkedin: '',
      github: '',
      portfolio: '',
    },
    summary: '',
    experiences: [],
    educations: [],
    projects: [],
    skillGroups: [],
    certifications: [],
    awards: [],
    languages: [],
    customSections: [],
    updatedAtMs: Date.now(),
  };
}

export function computeBaselineAtsScore(resume) {
  let score = 0;
  const p = resume.personalInfo || {};
  if ((p.fullName || '').trim()) score += 10;
  if ((p.email || '').trim()) score += 8;
  if ((p.phone || '').trim()) score += 5;
  if ((p.linkedin || '').trim() || (p.github || '').trim() || (p.portfolio || '').trim()) score += 7;
  const sumLen = (resume.summary || '').trim().length;
  if (sumLen >= 60) score += 12;
  else if (sumLen > 0) score += 6;
  if ((resume.experiences || []).length > 0) {
    score += 18;
    const bullets = resume.experiences.reduce(
      (acc, e) => acc + (e.bullets || []).filter((b) => (b || '').trim()).length,
      0
    );
    score += Math.min(bullets * 2, 12);
  }
  if ((resume.educations || []).length > 0) score += 10;
  if ((resume.projects || []).length > 0) score += 6;
  if ((resume.skillGroups || []).some((g) => (g.items || []).some((s) => (s || '').trim()))) score += 8;
  if ((resume.certifications || []).length > 0 || (resume.awards || []).length > 0) score += 4;
  return Math.max(0, Math.min(100, Math.round(score)));
}

const STOP_WORDS = new Set([
  'about', 'above', 'after', 'again', 'against', 'along', 'among', 'around', 'because', 'before',
  'being', 'below', 'between', 'build', 'building', 'candidate', 'company', 'could', 'cross',
  'degree', 'deliver', 'design', 'develop', 'during', 'ensure', 'environment', 'every', 'excellent',
  'experience', 'experienced', 'first', 'follow', 'found', 'great', 'hands', 'having', 'including',
  'inside', 'internal', 'large', 'looking', 'make', 'making', 'needs', 'other', 'please', 'position',
  'preferred', 'problem', 'qualifications', 'related', 'required', 'requirements', 'responsibilities',
  'results', 'right', 'roles', 'should', 'skills', 'solid', 'strong', 'success', 'successful', 'support',
  'teams', 'their', 'there', 'these', 'things', 'think', 'those', 'through', 'understand', 'using',
  'where', 'which', 'while', 'within', 'without', 'working', 'would', 'years', 'yourself',
]);

export function resumeFullText(resume) {
  const p = resume.personalInfo || {};
  return [
    resume.title,
    resume.targetRole,
    p.fullName, p.headline, p.email, p.phone, p.location, p.linkedin, p.github, p.portfolio,
    resume.summary,
    ...(resume.experiences || []).flatMap((e) => [e.company, e.role, e.location, ...(e.bullets || [])]),
    ...(resume.educations || []).flatMap((e) => [e.school, e.degree, e.field, e.highlights]),
    ...(resume.projects || []).flatMap((pr) => [pr.name, pr.techStack, ...(pr.bullets || [])]),
    ...(resume.skillGroups || []).flatMap((g) => [g.category, ...(g.items || [])]),
    ...(resume.certifications || []).flatMap((c) => [c.name, c.issuer]),
    ...(resume.awards || []).flatMap((a) => [a.title, a.issuer, a.details]),
    ...(resume.languages || []).map((l) => `${l.name} ${l.proficiency}`),
    ...(resume.customSections || []).flatMap((s) => [s.heading, s.content]),
  ].filter(Boolean).join(' ');
}

export function runClientAtsAudit(resume, jobDescription = '') {
  const baseline = computeBaselineAtsScore(resume);
  const fullTextLower = resumeFullText(resume).toLowerCase();
  const p = resume.personalInfo || {};

  const checks = [
    {
      section: 'Contact Information',
      status: p.fullName && p.email && p.phone ? 'PASS' : (p.fullName || p.email ? 'WARN' : 'MISSING'),
      note: p.fullName && p.email && p.phone
        ? 'Name, email, and phone detected for ATS parsing.'
        : 'Add full name, email, and phone so recruiters can reach you.',
    },
    {
      section: 'Professional Summary',
      status: (resume.summary || '').trim().length >= 80 ? 'PASS' : ((resume.summary || '').trim() ? 'WARN' : 'MISSING'),
      note: (resume.summary || '').trim().length >= 80
        ? 'Concise summary present with role context.'
        : 'Aim for 2–3 focused sentences highlighting target role and impact.',
    },
    {
      section: 'Work Experience',
      status: (resume.experiences || []).length > 0 ? 'PASS' : 'MISSING',
      note: (resume.experiences || []).length > 0
        ? `${resume.experiences.length} role(s) listed.`
        : 'Add work history, internships, or leadership experience.',
    },
    {
      section: 'Quantified Impact',
      status: /\b\d+%|\$\d+|\b\d+\s*(x|users|ms|hrs|hours|days|k|m|\+)\b/i.test(fullTextLower) ? 'PASS' : 'WARN',
      note: /\b\d+%|\$\d+|\b\d+\s*(x|users|ms|hrs|hours|days|k|m|\+)\b/i.test(fullTextLower)
        ? 'Numeric metrics detected in resume bullets.'
        : 'Add measurable outcomes (%, revenue, latency, users) to stand out.',
    },
    {
      section: 'Education',
      status: (resume.educations || []).length > 0 ? 'PASS' : 'WARN',
      note: (resume.educations || []).length > 0
        ? `${resume.educations.length} education entry/entries included.`
        : 'Add degree or coursework details.',
    },
    {
      section: 'Skills Taxonomy',
      status: (resume.skillGroups || []).some((g) => (g.items || []).length >= 3) ? 'PASS' : 'WARN',
      note: (resume.skillGroups || []).some((g) => (g.items || []).length >= 3)
        ? 'Grouped technical and core skills detected.'
        : 'Group your skills cleanly (Languages, Frameworks, Tools) for keyword match.',
    },
  ];

  let matchedKeywords = [];
  let missingKeywords = [];
  let finalScore = baseline;

  const jdClean = (jobDescription || '').trim();
  if (jdClean.length >= 20) {
    const tokens = jdClean.toLowerCase().match(/[a-z][a-z0-9+#.-]{2,}/g) || [];
    const freq = new Map();
    for (const raw of tokens) {
      const tok = raw.replace(/[.,-]+$/, '');
      if (tok.length < 3 || STOP_WORDS.has(tok)) continue;
      freq.set(tok, (freq.get(tok) || 0) + 1);
    }
    const topTerms = Array.from(freq.entries())
      .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)
      .slice(0, 18)
      .map(([t]) => t);

    for (const term of topTerms) {
      if (fullTextLower.includes(term)) matchedKeywords.push(term);
      else missingKeywords.push(term);
    }
    if (topTerms.length > 0) {
      const kwRatio = matchedKeywords.length / topTerms.length;
      finalScore = Math.round(baseline * 0.55 + kwRatio * 100 * 0.45);
    }
  }

  finalScore = Math.max(0, Math.min(100, finalScore));
  const verdict = finalScore >= 85 ? 'Strong ATS Match' : finalScore >= 68 ? 'Good — Refine Keywords' : 'Needs Optimization';

  return {
    score: finalScore,
    verdict,
    matchedKeywords,
    missingKeywords,
    sectionChecks: checks,
  };
}

// Pure client-side resume text parser (zero API keys needed for static GitHub Pages)
export function parseResumeText(rawText) {
  const text = (rawText || '').replace(/\r/g, '');
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const resume = createBlankResume({ title: 'Imported Resume' });

  const emailMatch = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const phoneMatch = text.match(/(\+?\d[\d\s().-]{7,}\d)/);
  const linkedinMatch = text.match(/(https?:\/\/)?(www\.)?linkedin\.com\/[^\s,;)]+/i);
  const githubMatch = text.match(/(https?:\/\/)?(www\.)?github\.com\/[^\s,;)]+/i);

  if (lines.length > 0) {
    resume.personalInfo.fullName = lines[0].slice(0, 120);
    resume.title = `${lines[0].slice(0, 40)} Resume`;
  }
  if (emailMatch) resume.personalInfo.email = emailMatch[0].slice(0, 160);
  if (phoneMatch) resume.personalInfo.phone = phoneMatch[0].trim().slice(0, 40);
  if (linkedinMatch) resume.personalInfo.linkedin = linkedinMatch[0].slice(0, 240);
  if (githubMatch) resume.personalInfo.github = githubMatch[0].slice(0, 240);

  const headings = {
    summary: /^(summary|professional summary|profile|objective|about)$/i,
    experience: /^(experience|work experience|employment|professional experience)$/i,
    education: /^(education|academic background|academics)$/i,
    projects: /^(projects|selected projects|academic projects)$/i,
    skills: /^(skills|technical skills|core competencies|technologies)$/i,
    certifications: /^(certifications|certificates|licenses)$/i,
    awards: /^(awards|honors|achievements)$/i,
    languages: /^(languages)$/i,
  };

  let current = 'header';
  const buckets = { summary: [], experience: [], education: [], projects: [], skills: [], certifications: [], awards: [], languages: [] };

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    const cleanHeading = line.replace(/[:|—-]+$/, '').trim();
    const matched = Object.entries(headings).find(([, rx]) => rx.test(cleanHeading));
    if (matched) {
      current = matched[0];
      continue;
    }
    if (current === 'header') {
      if (!resume.personalInfo.headline && !line.includes('@') && line.length <= 110) {
        resume.personalInfo.headline = line;
      }
      continue;
    }
    if (buckets[current]) buckets[current].push(line);
  }

  resume.summary = buckets.summary.join(' ').slice(0, 2500);

  if (buckets.experience.length) {
    const bullets = buckets.experience.filter((l) => /^[-•*·]/.test(l)).map((l) => l.replace(/^[-•*·]\s*/, ''));
    const headers = buckets.experience.filter((l) => !/^[-•*·]/.test(l));
    resume.experiences.push({
      id: newId('exp'),
      role: (headers[0] || 'Role Title').slice(0, 140),
      company: (headers[1] || '').slice(0, 140),
      location: '',
      startDate: '',
      endDate: '',
      current: false,
      bullets: bullets.slice(0, 12),
    });
  }

  if (buckets.education.length) {
    resume.educations.push({
      id: newId('edu'),
      school: (buckets.education[0] || 'Institution').slice(0, 160),
      degree: (buckets.education[1] || '').slice(0, 140),
      field: '',
      location: '',
      startDate: '',
      endDate: '',
      gpa: '',
      highlights: buckets.education.slice(2).join(' | ').slice(0, 400),
    });
  }

  if (buckets.projects.length) {
    resume.projects.push({
      id: newId('prj'),
      name: (buckets.projects[0] || 'Project').slice(0, 140),
      techStack: '',
      link: '',
      date: '',
      bullets: buckets.projects.slice(1).map((l) => l.replace(/^[-•*·]\s*/, '')).slice(0, 8),
    });
  }

  if (buckets.skills.length) {
    const items = buckets.skills.join(', ').split(/[,|•;]+/).map((s) => s.trim()).filter(Boolean);
    if (items.length) {
      resume.skillGroups.push({ id: newId('sk'), category: 'Core Skills', items: items.slice(0, 30) });
    }
  }

  for (const c of buckets.certifications.slice(0, 10)) {
    resume.certifications.push({ id: newId('crt'), name: c.replace(/^[-•*]\s*/, '').slice(0, 160), issuer: '', date: '', credentialUrl: '' });
  }
  for (const a of buckets.awards.slice(0, 10)) {
    resume.awards.push({ id: newId('awd'), title: a.replace(/^[-•*]\s*/, '').slice(0, 160), issuer: '', date: '', details: '' });
  }
  for (const lg of buckets.languages.join(',').split(/[,|;]+/).map((s) => s.trim()).filter(Boolean).slice(0, 10)) {
    resume.languages.push({ id: newId('lng'), name: lg.slice(0, 60), proficiency: '' });
  }

  resume.atsScore = computeBaselineAtsScore(resume);
  return resume;
}

// Exporters: TXT, HTML, JSON, and real OOXML .docx (zero external dependencies)
export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function exportAsTxt(resume) {
  const p = resume.personalInfo || {};
  const out = [];
  if (p.fullName) out.push(p.fullName.toUpperCase());
  if (p.headline) out.push(p.headline);
  const contacts = [p.email, p.phone, p.location, p.linkedin, p.github, p.portfolio].filter(Boolean);
  if (contacts.length) out.push(contacts.join(' | '));
  out.push('');

  const hidden = new Set(resume.hiddenSections || []);
  for (const key of (resume.sectionOrder || DEFAULT_SECTION_ORDER)) {
    if (hidden.has(key)) continue;
    if (key === 'summary' && resume.summary) {
      out.push('SUMMARY', '-------', resume.summary, '');
    } else if (key === 'experience' && resume.experiences?.length) {
      out.push('WORK EXPERIENCE', '---------------');
      for (const e of resume.experiences) {
        const dates = [e.startDate, e.current ? 'Present' : e.endDate].filter(Boolean).join(' – ');
        out.push(`${e.role}${e.company ? ' — ' + e.company : ''}${dates ? ' (' + dates + ')' : ''}`);
        for (const b of (e.bullets || []).filter(Boolean)) out.push(`  • ${b}`);
        out.push('');
      }
    } else if (key === 'education' && resume.educations?.length) {
      out.push('EDUCATION', '---------');
      for (const e of resume.educations) {
        const dates = [e.startDate, e.endDate].filter(Boolean).join(' – ');
        out.push(`${e.degree}${e.field ? ', ' + e.field : ''} — ${e.school}${dates ? ' (' + dates + ')' : ''}`);
        if (e.gpa) out.push(`  GPA: ${e.gpa}`);
        if (e.highlights) out.push(`  ${e.highlights}`);
        out.push('');
      }
    } else if (key === 'projects' && resume.projects?.length) {
      out.push('PROJECTS', '--------');
      for (const pr of resume.projects) {
        out.push(`${pr.name}${pr.techStack ? ' [' + pr.techStack + ']' : ''}${pr.date ? ' (' + pr.date + ')' : ''}`);
        if (pr.link) out.push(`  Link: ${pr.link}`);
        for (const b of (pr.bullets || []).filter(Boolean)) out.push(`  • ${b}`);
        out.push('');
      }
    } else if (key === 'skills' && resume.skillGroups?.length) {
      out.push('SKILLS', '------');
      for (const g of resume.skillGroups) {
        const items = (g.items || []).filter(Boolean).join(', ');
        if (items) out.push(`${g.category ? g.category + ': ' : ''}${items}`);
      }
      out.push('');
    } else if (key === 'certifications' && resume.certifications?.length) {
      out.push('CERTIFICATIONS', '--------------');
      for (const c of resume.certifications) out.push(`• ${c.name}${c.issuer ? ' — ' + c.issuer : ''}${c.date ? ' (' + c.date + ')' : ''}`);
      out.push('');
    } else if (key === 'awards' && resume.awards?.length) {
      out.push('AWARDS', '------');
      for (const a of resume.awards) out.push(`• ${a.title}${a.issuer ? ' — ' + a.issuer : ''}${a.date ? ' (' + a.date + ')' : ''}`);
      out.push('');
    } else if (key === 'languages' && resume.languages?.length) {
      out.push('LANGUAGES', '---------');
      out.push(resume.languages.map((l) => l.proficiency ? `${l.name} (${l.proficiency})` : l.name).join(' • '), '');
    } else if (key === 'custom' && resume.customSections?.length) {
      for (const s of resume.customSections) {
        if (!s.heading && !s.content) continue;
        out.push((s.heading || 'ADDITIONAL').toUpperCase(), '----------', s.content, '');
      }
    }
  }
  return out.join('\n').trim() + '\n';
}

export function exportAsStandaloneHtml(resume, paperHtml) {
  const accent = accentById(resume.accentColorId).hex;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapeHtml(resume.personalInfo?.fullName || resume.title || 'Resume')}</title>
<style>
  body { margin: 0; padding: 32px 16px; background: #F4F6FA; font-family: Inter, -apple-system, BlinkMacSystemFont, sans-serif; color: #1A1D24; }
  .resume-paper { max-width: 794px; margin: 0 auto; background: #fff; padding: 42px 46px; box-shadow: 0 12px 36px rgba(0,0,0,.08); line-height: 1.44; font-size: 12.2px; --rp-accent: ${accent}; }
  .rp-top-band { height: 5px; background: ${accent}; margin-bottom: 18px; }
  .rp-header { margin-bottom: 16px; border-bottom: 1.5px solid #E0E4EC; padding-bottom: 12px; }
  .rp-header.hdr-CENTERED { text-align: center; border-bottom-color: ${accent}; }
  .rp-header.hdr-LEFT_RULED { border-bottom: 2px solid ${accent}; }
  .rp-header.hdr-SPLIT_BAR { display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; }
  .rp-name { font-size: 26px; font-weight: 800; margin: 0 0 3px; color: #111318; }
  .rp-headline { font-size: 13px; color: ${accent}; font-weight: 600; margin: 0 0 6px; }
  .rp-contacts { display: flex; flex-wrap: wrap; gap: 4px 12px; font-size: 10.6px; color: #4B505E; }
  .rp-header.hdr-CENTERED .rp-contacts { justify-content: center; }
  .rp-section { margin-top: 15px; }
  .rp-sec-title { font-size: 11px; font-weight: 800; letter-spacing: .09em; text-transform: uppercase; color: ${accent}; border-bottom: 1px solid #E0E4EC; padding-bottom: 3px; margin: 0 0 8px; }
  .rp-sec-title.no-caps { text-transform: none; letter-spacing: 0; font-size: 13px; }
  .rp-sec-title.left-bar { border-bottom: 0; border-left: 3px solid ${accent}; padding-left: 8px; }
  .rp-entry { margin-bottom: 10px; }
  .rp-entry-row { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; }
  .rp-entry-title { font-weight: 700; }
  .rp-entry-sub { color: #4A4F5C; font-size: 11.4px; }
  .rp-entry-date { font-size: 10.5px; color: #5C6272; white-space: nowrap; }
  .rp-bullets { margin: 4px 0 0 16px; padding: 0; }
  @media print { body { background: #fff; padding: 0; } .resume-paper { box-shadow: none; padding: 0; } }
</style>
</head>
<body>${paperHtml}</body>
</html>`;
}

// Pure-JS CRC32 & uncompressed ZIP builder to generate real Microsoft Word .docx offline
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function buildZipBlob(files) {
  const enc = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = enc.encode(file.name);
    const dataBytes = enc.encode(file.content);
    const crc = crc32(dataBytes);
    const local = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    local.set(nameBytes, 30);
    localParts.push(local, dataBytes);

    const central = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    central.set(nameBytes, 46);
    centralParts.push(central);

    offset += local.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  return new Blob([...localParts, ...centralParts, end], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
}

function xmlEsc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function docxPara(text, opts = {}) {
  const { bold = false, size = 21, color = '1A1D24', spaceAfter = 80, borderBottom = false, indent = 0 } = opts;
  const pPr = `<w:pPr><w:spacing w:after="${spaceAfter}"/>${indent ? `<w:ind w:left="${indent}"/>` : ''}${borderBottom ? `<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="2" w:color="${color}"/></w:pBdr>` : ''}</w:pPr>`;
  const rPr = `<w:rPr>${bold ? '<w:b/>' : ''}<w:color w:val="${color}"/><w:sz w:val="${size}"/><w:szCs w:val="${size}"/></w:rPr>`;
  return `<w:p>${pPr}<w:r>${rPr}<w:t xml:space="preserve">${xmlEsc(text)}</w:t></w:r></w:p>`;
}

export function exportAsDocxBlob(resume) {
  const accentHex = accentById(resume.accentColorId).hex.replace('#', '');
  const p = resume.personalInfo || {};
  const paras = [];

  if (p.fullName) paras.push(docxPara(p.fullName, { bold: true, size: 42, color: '111318', spaceAfter: 40 }));
  if (p.headline) paras.push(docxPara(p.headline, { bold: true, size: 23, color: accentHex, spaceAfter: 60 }));
  const contacts = [p.email, p.phone, p.location, p.linkedin, p.github, p.portfolio].filter(Boolean);
  if (contacts.length) paras.push(docxPara(contacts.join('  |  '), { size: 19, color: '4B505E', spaceAfter: 160, borderBottom: true }));

  const hidden = new Set(resume.hiddenSections || []);
  for (const key of (resume.sectionOrder || DEFAULT_SECTION_ORDER)) {
    if (hidden.has(key)) continue;
    if (key === 'summary' && resume.summary) {
      paras.push(docxPara('SUMMARY', { bold: true, size: 21, color: accentHex, spaceAfter: 60, borderBottom: true }));
      paras.push(docxPara(resume.summary, { spaceAfter: 140 }));
    } else if (key === 'experience' && resume.experiences?.length) {
      paras.push(docxPara('WORK EXPERIENCE', { bold: true, size: 21, color: accentHex, spaceAfter: 60, borderBottom: true }));
      for (const e of resume.experiences) {
        const dates = [e.startDate, e.current ? 'Present' : e.endDate].filter(Boolean).join(' – ');
        paras.push(docxPara(`${e.role}${e.company ? ' — ' + e.company : ''}${dates ? '  (' + dates + ')' : ''}`, { bold: true, spaceAfter: 30 }));
        for (const b of (e.bullets || []).filter(Boolean)) {
          paras.push(docxPara(`• ${b}`, { size: 20, spaceAfter: 30, indent: 260 }));
        }
        paras.push(docxPara('', { spaceAfter: 50 }));
      }
    } else if (key === 'education' && resume.educations?.length) {
      paras.push(docxPara('EDUCATION', { bold: true, size: 21, color: accentHex, spaceAfter: 60, borderBottom: true }));
      for (const e of resume.educations) {
        const dates = [e.startDate, e.endDate].filter(Boolean).join(' – ');
        paras.push(docxPara(`${e.degree}${e.field ? ', ' + e.field : ''} — ${e.school}${dates ? '  (' + dates + ')' : ''}`, { bold: true, spaceAfter: 30 }));
        if (e.gpa || e.highlights) paras.push(docxPara([e.gpa ? `GPA: ${e.gpa}` : '', e.highlights].filter(Boolean).join(' | '), { size: 20, color: '4A4F5C', spaceAfter: 80 }));
      }
    } else if (key === 'projects' && resume.projects?.length) {
      paras.push(docxPara('PROJECTS', { bold: true, size: 21, color: accentHex, spaceAfter: 60, borderBottom: true }));
      for (const pr of resume.projects) {
        paras.push(docxPara(`${pr.name}${pr.techStack ? '  [' + pr.techStack + ']' : ''}${pr.date ? '  (' + pr.date + ')' : ''}`, { bold: true, spaceAfter: 30 }));
        for (const b of (pr.bullets || []).filter(Boolean)) paras.push(docxPara(`• ${b}`, { size: 20, spaceAfter: 30, indent: 260 }));
      }
    } else if (key === 'skills' && resume.skillGroups?.length) {
      paras.push(docxPara('SKILLS', { bold: true, size: 21, color: accentHex, spaceAfter: 60, borderBottom: true }));
      for (const g of resume.skillGroups) {
        const items = (g.items || []).filter(Boolean).join(', ');
        if (items) paras.push(docxPara(`${g.category ? g.category + ': ' : ''}${items}`, { size: 20, spaceAfter: 50 }));
      }
    } else if (key === 'certifications' && resume.certifications?.length) {
      paras.push(docxPara('CERTIFICATIONS', { bold: true, size: 21, color: accentHex, spaceAfter: 60, borderBottom: true }));
      for (const c of resume.certifications) paras.push(docxPara(`• ${c.name}${c.issuer ? ' — ' + c.issuer : ''}${c.date ? ' (' + c.date + ')' : ''}`, { size: 20, spaceAfter: 40 }));
    } else if (key === 'awards' && resume.awards?.length) {
      paras.push(docxPara('AWARDS', { bold: true, size: 21, color: accentHex, spaceAfter: 60, borderBottom: true }));
      for (const a of resume.awards) paras.push(docxPara(`• ${a.title}${a.issuer ? ' — ' + a.issuer : ''}${a.date ? ' (' + a.date + ')' : ''}`, { size: 20, spaceAfter: 40 }));
    } else if (key === 'languages' && resume.languages?.length) {
      paras.push(docxPara('LANGUAGES', { bold: true, size: 21, color: accentHex, spaceAfter: 60, borderBottom: true }));
      paras.push(docxPara(resume.languages.map((l) => l.proficiency ? `${l.name} (${l.proficiency})` : l.name).join(' • '), { size: 20, spaceAfter: 80 }));
    } else if (key === 'custom' && resume.customSections?.length) {
      for (const s of resume.customSections) {
        if (!s.heading && !s.content) continue;
        paras.push(docxPara((s.heading || 'ADDITIONAL').toUpperCase(), { bold: true, size: 21, color: accentHex, spaceAfter: 60, borderBottom: true }));
        paras.push(docxPara(s.content, { size: 20, spaceAfter: 100 }));
      }
    }
  }

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${paras.join('\n    ')}
    <w:sectPr><w:pgSz w:w="${resume.pageSize === 'LETTER' ? 12240 : 11906}" w:h="${resume.pageSize === 'LETTER' ? 15840 : 16838}"/><w:pgMar w:top="720" w:right="720" w:bottom="720" w:left="720"/></w:sectPr>
  </w:body>
</w:document>`;

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const wordRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"/>`;

  return buildZipBlob([
    { name: '[Content_Types].xml', content: contentTypes },
    { name: '_rels/.rels', content: rels },
    { name: 'word/document.xml', content: documentXml },
    { name: 'word/_rels/document.xml.rels', content: wordRels },
  ]);
}
