import {
  getGoogleClientId,
  isValidGoogleClientId,
  saveClientIdOverride,
} from './config.js';
import {
  clearAccessToken,
  getActiveAccessToken,
  hasGoogleClientConfigured,
  loadSavedUserSession,
  signInWithGoogleOAuth,
  signOutGoogleOAuth,
} from './auth.js';
import {
  pruneDeletedMap,
  pullAndMergeFromDrive,
  uploadDriveEnvelope,
} from './drive-sync.js';
import {
  buildShareUrlFromToken,
  decodeResumeShareToken,
  encodeResumeShareToken,
  extractShareTokenFromLocation,
} from './share.js';
import {
  ACCENT_PRESETS,
  DEFAULT_SECTION_ORDER,
  SECTION_LABELS,
  TEMPLATES,
  TEMPLATE_CATEGORIES,
  accentById,
  computeBaselineAtsScore,
  createBlankResume,
  escapeHtml,
  exportAsDocxBlob,
  exportAsStandaloneHtml,
  exportAsTxt,
  newId,
  parseResumeText,
  runClientAtsAudit,
  templateById,
} from './data.js';

const THEME_KEY = 'abhi_theme_mode';
const GUEST_RESUMES_KEY = 'abhi_local_resumes_v1';
const LOCAL_MODE_KEY = 'abhi_guest_mode_v1';

function userResumesKey(uid) {
  return `abhi_resumes_user_${uid}_v1`;
}
function userDeletedKey(uid) {
  return `abhi_deleted_user_${uid}_v1`;
}
function userDriveFileKey(uid) {
  return `abhi_drive_file_${uid}_v1`;
}

const state = {
  themeMode: localStorage.getItem(THEME_KEY) || 'system', // light | dark | system
  user: null,
  authResolved: false,
  localMode: localStorage.getItem(LOCAL_MODE_KEY) === 'true',
  // Drive sync status: idle | syncing | synced | reconnect | disabled | local | error
  syncState: 'idle',
  syncMessage: '',
  driveFileId: null,
  deletedIds: {},
  view: 'dashboard', // dashboard | editor | templates | viewer
  resumes: [],
  activeId: null,
  editorTab: 'edit', // edit | templates | ats
  templateFilter: 'All',
  searchQuery: '',
  jobDescription: '',
  saveStatus: 'Saved',
  modal: null, // null | 'import' | 'export' | 'account' | 'setup'
  viewerResume: null,
  viewerError: null,
  viewerLoading: false,
  saveTimer: null,
  toastTimer: null,
};

const appRoot = document.getElementById('app');
const modalRoot = document.getElementById('modal-root');
const toastRoot = document.getElementById('toast-root');

// --- Theme ---
function applyTheme() {
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const effective = state.themeMode === 'system' ? (prefersDark ? 'dark' : 'light') : state.themeMode;
  document.documentElement.setAttribute('data-theme', effective);
}
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
  if (state.themeMode === 'system') applyTheme();
});
applyTheme();

function setThemeMode(mode) {
  state.themeMode = mode;
  localStorage.setItem(THEME_KEY, mode);
  applyTheme();
  renderAll();
}

function cycleTheme() {
  const order = ['system', 'light', 'dark'];
  const next = order[(order.indexOf(state.themeMode) + 1) % order.length];
  setThemeMode(next);
  showToast(`Theme: ${next[0].toUpperCase() + next.slice(1)}`);
}

function themeIconChar() {
  if (state.themeMode === 'light') return '☀';
  if (state.themeMode === 'dark') return '☾';
  return '◐';
}

function showToast(msg) {
  clearTimeout(state.toastTimer);
  toastRoot.innerHTML = `<div class="toast" role="status">${escapeHtml(msg)}</div>`;
  state.toastTimer = setTimeout(() => { toastRoot.innerHTML = ''; }, 3200);
}

// --- Storage helpers (per-account + guest isolation) ---
function readJsonArray(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function readJsonObject(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function loadGuestResumes() {
  return readJsonArray(GUEST_RESUMES_KEY).map((r) => normalizeDoc(r.id || newId('res'), r));
}

function loadCurrentAccountFromCache() {
  if (state.user && !state.localMode) {
    state.resumes = readJsonArray(userResumesKey(state.user.uid))
      .map((r) => normalizeDoc(r.id || newId('res'), r))
      .sort((a, b) => Number(b.updatedAtMs || 0) - Number(a.updatedAtMs || 0));
    state.deletedIds = pruneDeletedMap(readJsonObject(userDeletedKey(state.user.uid)));
    state.driveFileId = localStorage.getItem(userDriveFileKey(state.user.uid)) || null;
  } else {
    state.resumes = loadGuestResumes();
    state.deletedIds = {};
    state.driveFileId = null;
  }
}

function persistCurrentCache() {
  if (state.user && !state.localMode) {
    localStorage.setItem(userResumesKey(state.user.uid), JSON.stringify(state.resumes));
    localStorage.setItem(userDeletedKey(state.user.uid), JSON.stringify(pruneDeletedMap(state.deletedIds)));
    if (state.driveFileId) {
      localStorage.setItem(userDriveFileKey(state.user.uid), state.driveFileId);
    }
  } else {
    localStorage.setItem(GUEST_RESUMES_KEY, JSON.stringify(state.resumes));
  }
}

// --- Resume schema sanitization (backward compatible with Firebase JSON backups) ---
function safePersonalInfo(p = {}) {
  return {
    fullName: String(p.fullName || '').slice(0, 120),
    headline: String(p.headline || '').slice(0, 160),
    email: String(p.email || '').slice(0, 160),
    phone: String(p.phone || '').slice(0, 40),
    location: String(p.location || '').slice(0, 120),
    linkedin: String(p.linkedin || '').slice(0, 240),
    github: String(p.github || '').slice(0, 240),
    portfolio: String(p.portfolio || '').slice(0, 240),
  };
}

function cleanResumeContent(r) {
  const fontStyle = ['GEOMETRIC', 'GROTESK', 'SERIF'].includes(r.fontStyle) ? r.fontStyle : 'GEOMETRIC';
  const density = ['COMPACT', 'STANDARD', 'AIRY'].includes(r.density) ? r.density : 'STANDARD';
  const pageSize = ['A4', 'LETTER'].includes(r.pageSize) ? r.pageSize : 'A4';
  const order = Array.isArray(r.sectionOrder) && r.sectionOrder.length
    ? r.sectionOrder.slice(0, 12).map(String)
    : [...DEFAULT_SECTION_ORDER];
  const hidden = Array.isArray(r.hiddenSections) ? r.hiddenSections.slice(0, 12).map(String) : [];

  return {
    title: (String(r.title || '').trim() || 'Untitled Resume').slice(0, 120),
    templateId: (String(r.templateId || '').trim() || 'antigravity_clean').slice(0, 48),
    accentColorId: (String(r.accentColorId || '').trim() || 'steel_blue').slice(0, 32),
    fontStyle,
    density,
    pageSize,
    sectionOrder: order,
    hiddenSections: hidden,
    personalInfo: safePersonalInfo(r.personalInfo),
    summary: String(r.summary || '').slice(0, 2500),
    experiences: (r.experiences || []).slice(0, 30).map((e) => ({
      id: String(e.id || newId('exp')),
      company: String(e.company || '').slice(0, 140),
      role: String(e.role || '').slice(0, 140),
      location: String(e.location || '').slice(0, 100),
      startDate: String(e.startDate || '').slice(0, 40),
      endDate: String(e.endDate || '').slice(0, 40),
      current: Boolean(e.current),
      bullets: (e.bullets || []).slice(0, 15).map((b) => String(b || '').slice(0, 500)),
    })),
    educations: (r.educations || []).slice(0, 20).map((e) => ({
      id: String(e.id || newId('edu')),
      school: String(e.school || '').slice(0, 160),
      degree: String(e.degree || '').slice(0, 140),
      field: String(e.field || '').slice(0, 140),
      location: String(e.location || '').slice(0, 100),
      startDate: String(e.startDate || '').slice(0, 40),
      endDate: String(e.endDate || '').slice(0, 40),
      gpa: String(e.gpa || '').slice(0, 40),
      highlights: String(e.highlights || '').slice(0, 400),
    })),
    projects: (r.projects || []).slice(0, 30).map((p) => ({
      id: String(p.id || newId('prj')),
      name: String(p.name || '').slice(0, 140),
      techStack: String(p.techStack || '').slice(0, 200),
      link: String(p.link || '').slice(0, 240),
      date: String(p.date || '').slice(0, 40),
      bullets: (p.bullets || []).slice(0, 10).map((b) => String(b || '').slice(0, 500)),
    })),
    skillGroups: (r.skillGroups || []).slice(0, 20).map((g) => ({
      id: String(g.id || newId('sk')),
      category: String(g.category || '').slice(0, 80),
      items: (g.items || []).slice(0, 30).map((s) => String(s || '').slice(0, 60)),
    })),
    certifications: (r.certifications || []).slice(0, 30).map((c) => ({
      id: String(c.id || newId('crt')),
      name: String(c.name || '').slice(0, 160),
      issuer: String(c.issuer || '').slice(0, 140),
      date: String(c.date || '').slice(0, 40),
      credentialUrl: String(c.credentialUrl || '').slice(0, 240),
    })),
    awards: (r.awards || []).slice(0, 20).map((a) => ({
      id: String(a.id || newId('awd')),
      title: String(a.title || '').slice(0, 160),
      issuer: String(a.issuer || '').slice(0, 140),
      date: String(a.date || '').slice(0, 40),
      details: String(a.details || '').slice(0, 300),
    })),
    languages: (r.languages || []).slice(0, 20).map((l) => ({
      id: String(l.id || newId('lng')),
      name: String(l.name || '').slice(0, 60),
      proficiency: String(l.proficiency || '').slice(0, 60),
    })),
    customSections: (r.customSections || []).slice(0, 10).map((s) => ({
      id: String(s.id || newId('cst')),
      heading: String(s.heading || '').slice(0, 120),
      content: String(s.content || '').slice(0, 1500),
    })),
  };
}

function normalizeDoc(id, data = {}) {
  const updatedAtMs = Number(
    data.updatedAtMs
    || (typeof data.updatedAt === 'number' ? data.updatedAt : 0)
    || (data.updatedAt?.seconds ? data.updatedAt.seconds * 1000 : 0)
    || Date.now()
  );
  const blank = createBlankResume({ id });
  const merged = {
    ...blank,
    ...data,
    id: String(id),
    ...cleanResumeContent(data),
    targetRole: String(data.targetRole || '').slice(0, 120),
    shareEnabled: Boolean(data.shareEnabled && data.shareUrl),
    shareId: String(data.shareId || '').slice(0, 64),
    shareUrl: typeof data.shareUrl === 'string' && /^https?:\/\//i.test(data.shareUrl) ? data.shareUrl : '',
    updatedAtMs,
  };
  merged.atsScore = computeBaselineAtsScore(merged);
  return merged;
}

function activeResume() {
  return state.resumes.find((r) => r.id === state.activeId) || null;
}

function safeAvatarUrl(url) {
  return typeof url === 'string' && url.startsWith('https://') ? url : '';
}

function updateSaveBadge(text) {
  state.saveStatus = text;
  const badge = document.getElementById('save-status-badge');
  if (badge) badge.textContent = text;
}

// --- Google Drive appDataFolder sync ---
function handleDriveSyncError(err) {
  if (err?.code === 'token-expired') {
    clearAccessToken();
    state.syncState = 'reconnect';
    state.syncMessage = err.message;
    updateSaveBadge('Saved locally');
  } else if (err?.code === 'drive-api-disabled' || err?.code === 'missing-drive-scope' || err?.code === 'drive-forbidden') {
    state.syncState = 'disabled';
    state.syncMessage = err.message;
    updateSaveBadge('Saved locally');
  } else {
    state.syncState = 'error';
    state.syncMessage = err?.message || 'Cloud sync paused — saved locally.';
    updateSaveBadge('Sync paused');
  }
}

async function syncPullNow(silent = false) {
  if (!state.user || state.localMode) return;
  const token = getActiveAccessToken();
  if (!token) {
    state.syncState = 'reconnect';
    state.syncMessage = 'Session token expired — reconnect Google to sync across devices.';
    if (!silent) renderAll();
    return;
  }
  if (!state.user.hasDriveScope) {
    state.syncState = 'disabled';
    state.syncMessage = 'Drive app-data permission was not granted — saving locally for this Google account.';
    if (!silent) renderAll();
    return;
  }

  state.syncState = 'syncing';
  updateSaveBadge('Syncing…');
  if (!silent) renderAll();

  try {
    const result = await pullAndMergeFromDrive(token, state.resumes, state.deletedIds);
    state.driveFileId = result.fileId;
    state.resumes = result.resumes.map((r) => normalizeDoc(r.id || newId('res'), r));
    state.deletedIds = result.deletedIds;
    if (state.activeId && !state.resumes.some((r) => r.id === state.activeId)) {
      state.activeId = null;
    }
    persistCurrentCache();
    state.syncState = 'synced';
    state.syncMessage = '';
    updateSaveBadge('Synced');
    if (!silent) showToast('Synced with Google Drive');
  } catch (err) {
    console.warn('Drive pull error:', err);
    handleDriveSyncError(err);
    if (!silent) showToast(state.syncMessage);
  }
  renderAll();
}

async function syncPushNow() {
  if (!state.user || state.localMode) {
    updateSaveBadge('Saved locally');
    return;
  }
  const token = getActiveAccessToken();
  if (!token) {
    state.syncState = 'reconnect';
    updateSaveBadge('Saved locally');
    return;
  }
  if (!state.user.hasDriveScope) {
    state.syncState = 'disabled';
    updateSaveBadge('Saved locally');
    return;
  }

  try {
    const nextFileId = await uploadDriveEnvelope(token, {
      resumes: state.resumes,
      deletedIds: state.deletedIds,
    }, state.driveFileId);
    if (nextFileId && nextFileId !== state.driveFileId) {
      state.driveFileId = nextFileId;
      persistCurrentCache();
    }
    state.syncState = 'synced';
    state.syncMessage = '';
    updateSaveBadge('Synced');
  } catch (err) {
    console.warn('Drive push error:', err);
    handleDriveSyncError(err);
  }
}

// --- Auth Actions ---
async function signInGoogle(promptMode = 'select_account', loginHint = undefined) {
  if (!hasGoogleClientConfigured()) {
    state.modal = 'setup';
    renderModal();
    showToast('Add your free Google OAuth Client ID to enable Google Sign-In.');
    return;
  }

  try {
    const { user, hasDriveScope } = await signInWithGoogleOAuth({
      prompt: promptMode,
      loginHint,
    });
    state.user = user;
    state.localMode = false;
    localStorage.setItem(LOCAL_MODE_KEY, 'false');
    loadCurrentAccountFromCache();
    state.activeId = null;
    state.view = 'dashboard';
    state.modal = null;

    if (hasDriveScope) {
      await syncPullNow(true);
    } else {
      state.syncState = 'disabled';
      state.syncMessage = 'Signed in without Google Drive access — resumes save locally for this account.';
    }
    renderAll();
    showToast(`Signed in as ${user.displayName || user.email}`);
  } catch (err) {
    if (err?.code === 'popup_closed' || err?.code === 'access_denied') return;
    if (err?.code === 'missing-client-id') {
      state.modal = 'setup';
      renderModal();
      return;
    }
    showToast(err?.message || 'Google Sign-In could not complete.');
  }
}

async function handleSignOut() {
  clearTimeout(state.saveTimer);
  await signOutGoogleOAuth();
  state.user = null;
  state.localMode = false;
  localStorage.setItem(LOCAL_MODE_KEY, 'false');
  state.syncState = 'idle';
  state.syncMessage = '';
  state.driveFileId = null;
  state.deletedIds = {};
  state.resumes = [];
  state.activeId = null;
  state.view = 'dashboard';
  state.modal = null;
  renderAll();
  showToast('Signed out');
}

function enterLocalMode() {
  state.localMode = true;
  localStorage.setItem(LOCAL_MODE_KEY, 'true');
  state.syncState = 'local';
  state.syncMessage = '';
  state.resumes = loadGuestResumes();
  state.view = 'dashboard';
  renderAll();
  showToast('Working offline — saved safely in this browser.');
}

async function importGuestResumesIntoAccount() {
  if (!state.user || state.localMode) return;
  const guest = loadGuestResumes();
  if (!guest.length) return;
  const existingIds = new Set(state.resumes.map((r) => r.id));
  const copied = guest.map((r) => ({
    ...r,
    id: existingIds.has(r.id) ? newId('res') : r.id,
    updatedAtMs: Date.now(),
  }));
  state.resumes = [...copied, ...state.resumes];
  persistCurrentCache();
  localStorage.removeItem(GUEST_RESUMES_KEY);
  await syncPushNow();
  renderAll();
  showToast(`Moved ${copied.length} local resume(s) into your Google account.`);
}

// --- CRUD ---
async function createResume(resumeData = null) {
  const base = normalizeDoc(
    resumeData?.id && /^[a-zA-Z0-9_-]+$/.test(resumeData.id) ? resumeData.id : newId('res'),
    resumeData || createBlankResume({
      title: 'Untitled Resume',
      fullName: state.user?.displayName || '',
      email: state.user?.email || '',
    })
  );
  base.updatedAtMs = Date.now();
  base.atsScore = computeBaselineAtsScore(base);

  state.resumes = [base, ...state.resumes];
  persistCurrentCache();
  state.activeId = base.id;
  state.editorTab = 'edit';
  state.view = 'editor';

  if (state.user && !state.localMode) {
    updateSaveBadge('Syncing…');
    renderAll();
    await syncPushNow();
  } else {
    updateSaveBadge('Saved locally');
    renderAll();
  }
}

async function duplicateResume(id) {
  const src = state.resumes.find((r) => r.id === id);
  if (!src) return;
  const copy = JSON.parse(JSON.stringify(src));
  copy.id = newId('res');
  copy.title = `${src.title} (Copy)`.slice(0, 120);
  copy.shareEnabled = false;
  copy.shareId = '';
  copy.shareUrl = '';
  await createResume(copy);
  showToast('Duplicated resume');
}

async function deleteResume(id) {
  if (!confirm('Delete this resume permanently?')) return;
  state.resumes = state.resumes.filter((r) => r.id !== id);
  if (state.user && !state.localMode) {
    state.deletedIds = pruneDeletedMap({ ...state.deletedIds, [id]: Date.now() });
  }
  persistCurrentCache();
  if (state.activeId === id) {
    state.activeId = null;
    state.view = 'dashboard';
  }
  renderAll();
  if (state.user && !state.localMode) {
    await syncPushNow();
  }
  showToast('Resume deleted');
}

function scheduleSave(resume) {
  resume.atsScore = computeBaselineAtsScore(resume);
  resume.updatedAtMs = Date.now();
  updateSaveBadge('Saving…');

  clearTimeout(state.saveTimer);
  state.saveTimer = setTimeout(async () => {
    persistCurrentCache();
    if (state.user && !state.localMode) {
      updateSaveBadge('Syncing…');
      await syncPushNow();
    } else {
      updateSaveBadge('Saved locally');
    }
  }, 600);
}

// --- Serverless Share Links ---
async function publishShareLink(resume) {
  try {
    const snapshot = cleanResumeContent(resume);
    const token = await encodeResumeShareToken(snapshot);
    const url = buildShareUrlFromToken(token);
    resume.shareId = `snap_${Date.now().toString(36)}`;
    resume.shareUrl = url;
    resume.shareEnabled = true;
    resume.updatedAtMs = Date.now();
    persistCurrentCache();
    if (state.user && !state.localMode) {
      syncPushNow();
    }
    showToast('Shareable snapshot link ready');
    renderModal();
    renderDashboardStatsIfVisible();
  } catch (err) {
    console.error(err);
    showToast('Could not generate share link.');
  }
}

function clearSavedShareLink(resume) {
  resume.shareEnabled = false;
  resume.shareUrl = '';
  resume.shareId = '';
  resume.updatedAtMs = Date.now();
  persistCurrentCache();
  if (state.user && !state.localMode) {
    syncPushNow();
  }
  showToast('Removed saved link reference');
  renderModal();
  renderDashboardStatsIfVisible();
}

function renderDashboardStatsIfVisible() {
  if (state.view === 'dashboard') renderAll();
}

// --- Shared HTML Builders (100% visual parity) ---
function wordmarkHtml(hero = false, badge = false) {
  return `
    <span class="brand-wordmark ${hero ? 'brand-wordmark-hero' : ''}">
      <span class="w-a">a</span><span class="w-bhi">bhi</span><span class="w-dot" aria-hidden="true"></span>
    </span>
    ${badge ? '<span class="badge-ats">ATS</span>' : ''}
  `;
}

function scoreClass(score) {
  if (score >= 82) return 'score-high';
  if (score >= 58) return 'score-mid';
  return 'score-low';
}

function formatDateAgo(ms) {
  const diff = Math.max(0, Date.now() - (ms || Date.now()));
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'Just now';
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const d = Math.floor(hr / 24);
  return `${d}d ago`;
}

function renderPaperHtml(resume) {
  const tpl = templateById(resume.templateId);
  const accent = accentById(resume.accentColorId).hex;
  const p = resume.personalInfo || {};
  const contacts = [
    p.email ? `<span>${escapeHtml(p.email)}</span>` : '',
    p.phone ? `<span>${escapeHtml(p.phone)}</span>` : '',
    p.location ? `<span>${escapeHtml(p.location)}</span>` : '',
    p.linkedin ? `<span>${escapeHtml(p.linkedin)}</span>` : '',
    p.github ? `<span>${escapeHtml(p.github)}</span>` : '',
    p.portfolio ? `<span>${escapeHtml(p.portfolio)}</span>` : '',
  ].filter(Boolean).join('');

  const secTitleCls = [
    'rp-sec-title',
    tpl.boldSectionCaps === false ? 'no-caps' : '',
    tpl.leftAccentDivider ? 'left-bar' : '',
  ].filter(Boolean).join(' ');

  const hidden = new Set(resume.hiddenSections || []);
  const order = resume.sectionOrder?.length ? resume.sectionOrder : DEFAULT_SECTION_ORDER;

  const sectionsHtml = order.map((key) => {
    if (hidden.has(key)) return '';
    if (key === 'summary' && (resume.summary || '').trim()) {
      return `<section class="rp-section"><h4 class="${secTitleCls}">Summary</h4><p style="margin:0">${escapeHtml(resume.summary)}</p></section>`;
    }
    if (key === 'experience' && resume.experiences?.length) {
      const items = resume.experiences.map((e) => {
        const dates = [e.startDate, e.current ? 'Present' : e.endDate].filter(Boolean).join(' – ');
        const bullets = (e.bullets || []).filter((b) => (b || '').trim()).map((b) => `<li>${escapeHtml(b)}</li>`).join('');
        return `<div class="rp-entry">
          <div class="rp-entry-row">
            <div><span class="rp-entry-title">${escapeHtml(e.role || 'Role')}</span>${e.company ? ` <span class="rp-entry-sub">— ${escapeHtml(e.company)}${e.location ? `, ${escapeHtml(e.location)}` : ''}</span>` : ''}</div>
            ${dates ? `<span class="rp-entry-date ${tpl.monoMetaTags ? 'rp-mono' : ''}">${escapeHtml(dates)}</span>` : ''}
          </div>
          ${bullets ? `<ul class="rp-bullets">${bullets}</ul>` : ''}
        </div>`;
      }).join('');
      return `<section class="rp-section"><h4 class="${secTitleCls}">Work Experience</h4>${items}</section>`;
    }
    if (key === 'education' && resume.educations?.length) {
      const items = resume.educations.map((e) => {
        const dates = [e.startDate, e.endDate].filter(Boolean).join(' – ');
        const meta = [e.gpa ? `GPA: ${e.gpa}` : '', e.highlights || ''].filter(Boolean).join(' • ');
        return `<div class="rp-entry">
          <div class="rp-entry-row">
            <div><span class="rp-entry-title">${escapeHtml(e.school || 'University')}</span>${e.degree ? ` <span class="rp-entry-sub">— ${escapeHtml(e.degree)}${e.field ? ` in ${escapeHtml(e.field)}` : ''}</span>` : ''}</div>
            ${dates ? `<span class="rp-entry-date ${tpl.monoMetaTags ? 'rp-mono' : ''}">${escapeHtml(dates)}</span>` : ''}
          </div>
          ${meta ? `<div class="rp-entry-sub" style="margin-top:2px">${escapeHtml(meta)}</div>` : ''}
        </div>`;
      }).join('');
      return `<section class="rp-section"><h4 class="${secTitleCls}">Education</h4>${items}</section>`;
    }
    if (key === 'projects' && resume.projects?.length) {
      const items = resume.projects.map((pr) => {
        const bullets = (pr.bullets || []).filter((b) => (b || '').trim()).map((b) => `<li>${escapeHtml(b)}</li>`).join('');
        return `<div class="rp-entry">
          <div class="rp-entry-row">
            <div><span class="rp-entry-title">${escapeHtml(pr.name || 'Project')}</span>${pr.techStack ? ` <span class="rp-entry-sub ${tpl.monoMetaTags ? 'rp-mono' : ''}">[${escapeHtml(pr.techStack)}]</span>` : ''}</div>
            ${pr.date ? `<span class="rp-entry-date ${tpl.monoMetaTags ? 'rp-mono' : ''}">${escapeHtml(pr.date)}</span>` : ''}
          </div>
          ${pr.link ? `<div class="rp-entry-sub ${tpl.monoMetaTags ? 'rp-mono' : ''}">${escapeHtml(pr.link)}</div>` : ''}
          ${bullets ? `<ul class="rp-bullets">${bullets}</ul>` : ''}
        </div>`;
      }).join('');
      return `<section class="rp-section"><h4 class="${secTitleCls}">Projects</h4>${items}</section>`;
    }
    if (key === 'skills' && resume.skillGroups?.length) {
      const rows = resume.skillGroups.map((g) => {
        const list = (g.items || []).filter(Boolean).join(', ');
        if (!list) return '';
        return `<div class="rp-skill-row">${g.category ? `<strong>${escapeHtml(g.category)}:</strong> ` : ''}${escapeHtml(list)}</div>`;
      }).filter(Boolean).join('');
      return rows ? `<section class="rp-section"><h4 class="${secTitleCls}">Skills</h4>${rows}</section>` : '';
    }
    if (key === 'certifications' && resume.certifications?.length) {
      const rows = resume.certifications.map((c) => `<li><strong>${escapeHtml(c.name)}</strong>${c.issuer ? ` — ${escapeHtml(c.issuer)}` : ''}${c.date ? ` (${escapeHtml(c.date)})` : ''}</li>`).join('');
      return `<section class="rp-section"><h4 class="${secTitleCls}">Certifications</h4><ul class="rp-bullets">${rows}</ul></section>`;
    }
    if (key === 'awards' && resume.awards?.length) {
      const rows = resume.awards.map((a) => `<li><strong>${escapeHtml(a.title)}</strong>${a.issuer ? ` — ${escapeHtml(a.issuer)}` : ''}${a.date ? ` (${escapeHtml(a.date)})` : ''}${a.details ? `: ${escapeHtml(a.details)}` : ''}</li>`).join('');
      return `<section class="rp-section"><h4 class="${secTitleCls}">Awards</h4><ul class="rp-bullets">${rows}</ul></section>`;
    }
    if (key === 'languages' && resume.languages?.length) {
      const line = resume.languages.map((l) => `${escapeHtml(l.name)}${l.proficiency ? ` (${escapeHtml(l.proficiency)})` : ''}`).join(' • ');
      return `<section class="rp-section"><h4 class="${secTitleCls}">Languages</h4><div>${line}</div></section>`;
    }
    if (key === 'custom' && resume.customSections?.length) {
      return resume.customSections.map((s) => (!s.heading && !s.content ? '' :
        `<section class="rp-section"><h4 class="${secTitleCls}">${escapeHtml(s.heading || 'Additional')}</h4><p style="margin:0;white-space:pre-line">${escapeHtml(s.content)}</p></section>`)).join('');
    }
    return '';
  }).join('');

  return `
    <article id="resume-paper" class="resume-paper page-${escapeHtml(resume.pageSize)} font-${escapeHtml(resume.fontStyle)} density-${escapeHtml(resume.density)}" style="--rp-accent:${accent}">
      ${tpl.headerStyle === 'ACCENT_TOP_BAND' ? `<div class="rp-top-band" style="background:${accent}"></div>` : ''}
      <header class="rp-header hdr-${escapeHtml(tpl.headerStyle)}">
        <div>
          <h1 class="rp-name">${escapeHtml(p.fullName || 'Your Name')}</h1>
          ${p.headline ? `<div class="rp-headline">${escapeHtml(p.headline)}</div>` : ''}
          ${tpl.headerStyle !== 'SPLIT_BAR' ? `<div class="rp-contacts">${contacts}</div>` : ''}
        </div>
        ${tpl.headerStyle === 'SPLIT_BAR' ? `<div class="rp-contacts">${contacts}</div>` : ''}
      </header>
      ${sectionsHtml || '<p style="color:#8b92a3;font-style:italic">Start filling in your details on the left — your resume updates live here.</p>'}
    </article>
  `;
}

// --- Views ---
function renderTopbar(showNav = true) {
  const user = state.user;
  const avatar = user ? safeAvatarUrl(user.photoURL) : '';
  const userChip = user
    ? `<button class="avatar-btn" data-action="open-account" title="Account & sync settings">
        <span class="avatar-circle">${avatar ? `<img src="${escapeHtml(avatar)}" alt="Avatar" referrerpolicy="no-referrer"/>` : escapeHtml((user.displayName || user.email || 'U')[0].toUpperCase())}</span>
        <span>${escapeHtml((user.displayName || user.email || 'Account').split(' ')[0])}</span>
      </button>`
    : state.localMode
      ? `<button class="btn btn-outline btn-sm" data-action="open-account">Local Mode</button>`
      : '';

  return `
    <header class="topbar">
      <div class="topbar-left">
        <button class="brand-link" data-action="go-dashboard" aria-label="abhi. Home">
          <span class="brand-mark">a<span class="dot">.</span></span>
          ${wordmarkHtml(false, true)}
        </button>
      </div>
      ${showNav ? `
        <nav class="topbar-nav" aria-label="Primary">
          <button class="nav-pill ${state.view === 'dashboard' ? 'active' : ''}" data-action="go-dashboard">Dashboard</button>
          <button class="nav-pill ${state.view === 'templates' ? 'active' : ''}" data-action="go-templates">Templates</button>
          ${activeResume() ? `<button class="nav-pill ${state.view === 'editor' ? 'active' : ''}" data-action="go-editor">Editor</button>` : ''}
        </nav>` : ''}
      <div class="topbar-right">
        <button class="icon-btn" data-action="cycle-theme" title="Appearance: ${state.themeMode}" aria-label="Switch theme">${themeIconChar()}</button>
        ${userChip}
      </div>
    </header>
  `;
}

function renderAuthView() {
  const configured = hasGoogleClientConfigured();
  return `
    ${renderTopbar(false)}
    <main class="auth-wrap">
      <div class="brand-mark brand-mark-lg" aria-hidden="true">a<span class="dot">.</span></div>
      <div>${wordmarkHtml(true, false)}</div>
      <h1 class="auth-tagline">Resumes built weightlessly.<br/>ATS-ready by design.</h1>

      <div class="auth-card">
        <div class="feature-row"><div class="feature-icon">▤</div><div><strong>12 ATS-Friendly Templates</strong><span>Parser-safe layouts with live customization</span></div></div>
        <div class="feature-row"><div class="feature-icon">✦</div><div><strong>Live Preview, Import & ATS Check</strong><span>Paste any resume, match job keywords, score instantly</span></div></div>
        <div class="feature-row"><div class="feature-icon">⇄</div><div><strong>Free Google Login & Drive Sync</strong><span>Sign in directly with Google — zero Firebase, private Drive backup</span></div></div>
        <div class="feature-row"><div class="feature-icon">↗</div><div><strong>Export PDF, Word & Share Links</strong><span>Vector PDF, real .docx, .txt, HTML, and serverless share links</span></div></div>
      </div>

      <div class="auth-actions">
        <button class="btn btn-primary" data-action="sign-in">Continue with Google</button>
        <button class="btn btn-outline" data-action="local-mode">Use Offline / Guest Mode</button>
      </div>

      <p class="auth-note">
        Free forever on GitHub Pages with no Firebase required.
        ${configured
          ? 'Sign in with Google to sync privately via your own Google Drive.'
          : `<button class="inline-link-btn" data-action="open-setup">Set up free Google Sign-In</button> or start immediately in Guest Mode.`}
      </p>
    </main>
  `;
}

function renderDashboardBanner() {
  if (state.user && !state.localMode) {
    const guestCount = loadGuestResumes().length;
    const guestAction = guestCount > 0
      ? `<button class="btn btn-outline btn-sm" data-action="migrate-guest">Import ${guestCount} Local</button>`
      : '';

    if (state.syncState === 'synced') {
      return `<div class="status-banner"><span>☁ Google Drive sync active as <strong>${escapeHtml(state.user.email || state.user.displayName)}</strong> — stored privately in your own Drive app folder.</span><div style="display:flex;gap:8px;flex-wrap:wrap">${guestAction}<button class="btn btn-ghost btn-sm" data-action="sync-now">Sync Now</button><button class="btn btn-ghost btn-sm" data-action="open-setup">Setup Guide</button></div></div>`;
    }
    if (state.syncState === 'syncing') {
      return `<div class="status-banner"><span>↻ Syncing resumes with Google Drive for <strong>${escapeHtml(state.user.email || state.user.displayName)}</strong>…</span></div>`;
    }
    if (state.syncState === 'reconnect') {
      return `<div class="status-banner local"><span>● Signed in as <strong>${escapeHtml(state.user.email || state.user.displayName)}</strong> — edits save locally. Reconnect to sync with Google Drive.</span><div style="display:flex;gap:8px;flex-wrap:wrap">${guestAction}<button class="btn btn-accent btn-sm" data-action="reconnect-google">Reconnect Google Sync</button></div></div>`;
    }
    if (state.syncState === 'disabled' || state.syncState === 'error') {
      return `<div class="status-banner local"><span>● Signed in as <strong>${escapeHtml(state.user.email || state.user.displayName)}</strong> — ${escapeHtml(state.syncMessage || 'saving locally for this account.')}</span><div style="display:flex;gap:8px;flex-wrap:wrap">${guestAction}<button class="btn btn-ghost btn-sm" data-action="open-setup">Drive Setup</button></div></div>`;
    }
    return `<div class="status-banner"><span>● Signed in as <strong>${escapeHtml(state.user.email || state.user.displayName)}</strong></span><div style="display:flex;gap:8px;flex-wrap:wrap">${guestAction}<button class="btn btn-accent btn-sm" data-action="reconnect-google">Sync with Google Drive</button></div></div>`;
  }

  return `<div class="status-banner local"><span>● Saving locally in this browser. Sign in with Google anytime to isolate accounts &amp; sync via Google Drive.</span><button class="btn btn-accent btn-sm" data-action="sign-in">Sign in with Google</button></div>`;
}

function renderDashboardView() {
  const q = state.searchQuery.trim().toLowerCase();
  const list = state.resumes.filter((r) => {
    if (!q) return true;
    return [r.title, r.targetRole, r.personalInfo?.fullName, templateById(r.templateId).name]
      .join(' ').toLowerCase().includes(q);
  });

  const avgAts = state.resumes.length
    ? Math.round(state.resumes.reduce((s, r) => s + (r.atsScore || 0), 0) / state.resumes.length)
    : 0;
  const sharedCount = state.resumes.filter((r) => r.shareEnabled).length;

  const cards = list.map((r) => {
    const tpl = templateById(r.templateId);
    const accent = accentById(r.accentColorId).hex;
    return `
      <div class="resume-card" data-action="open-resume" data-id="${escapeHtml(r.id)}">
        <div class="card-preview-strip">
          <div class="mini-band" style="background:${accent}"></div>
          <div class="mini-name">${escapeHtml(r.personalInfo?.fullName || r.title)}</div>
          <div class="mini-line">${escapeHtml(r.personalInfo?.headline || r.targetRole || tpl.name)}</div>
          <div class="mini-bar"></div>
          <div class="mini-bar short"></div>
          <div class="mini-bar"></div>
        </div>
        <div class="resume-card-head">
          <div>
            <h3 class="resume-card-title">${escapeHtml(r.title)}</h3>
            <div class="resume-card-sub">${escapeHtml(tpl.name)} · Updated ${formatDateAgo(r.updatedAtMs)}</div>
          </div>
          <span class="score-pill ${scoreClass(r.atsScore)}">${r.atsScore}% ATS</span>
        </div>
        <div class="resume-card-meta">
          <span class="tag-chip">${escapeHtml(r.pageSize)}</span>
          <span class="tag-chip">${escapeHtml(r.fontStyle)}</span>
          ${r.shareEnabled ? '<span class="tag-chip shared">Live Link</span>' : ''}
        </div>
        <div class="resume-card-actions">
          <button class="btn btn-outline btn-sm" data-action="open-resume" data-id="${escapeHtml(r.id)}">Edit</button>
          <button class="btn btn-ghost btn-sm" data-action="duplicate-resume" data-id="${escapeHtml(r.id)}">Duplicate</button>
          <button class="btn btn-ghost btn-sm" style="margin-left:auto;color:var(--danger)" data-action="delete-resume" data-id="${escapeHtml(r.id)}">Delete</button>
        </div>
      </div>
    `;
  }).join('');

  return `
    ${renderTopbar(true)}
    <main class="page-container">
      ${renderDashboardBanner()}
      <div class="dashboard-hero">
        <div>
          <h1>Your Resumes</h1>
          <p>Create tailored versions for each role, check ATS match, and export crisp PDF or Word files.</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn btn-outline" data-action="open-import">Import Text / JSON</button>
          <button class="btn btn-primary" data-action="new-resume">+ New Resume</button>
        </div>
      </div>

      <div class="stats-row">
        <div class="stat-card"><div class="label">Total Versions</div><div class="value">${state.resumes.length}</div></div>
        <div class="stat-card"><div class="label">Average ATS Score</div><div class="value">${avgAts}%</div></div>
        <div class="stat-card"><div class="label">ATS Templates</div><div class="value">12</div></div>
        <div class="stat-card"><div class="label">Active Share Links</div><div class="value">${sharedCount}</div></div>
      </div>

      <div class="toolbar-row">
        <input class="search-input" id="dashboard-search" type="search" placeholder="Search resumes by title, role, or template…" value="${escapeHtml(state.searchQuery)}" />
        <button class="btn btn-outline btn-sm" data-action="go-templates">Browse 12 Templates</button>
      </div>

      ${list.length ? `<div class="resume-grid">${cards}</div>` : `
        <div class="empty-state">
          <h3>No resumes yet</h3>
          <p>Start fresh with any of our 12 ATS-friendly templates or paste an existing resume.</p>
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
            <button class="btn btn-primary" data-action="new-resume">Create First Resume</button>
            <button class="btn btn-outline" data-action="open-import">Import Resume</button>
          </div>
        </div>
      `}
    </main>
  `;
}

function renderTemplatesGalleryView() {
  const cats = TEMPLATE_CATEGORIES.map((c) =>
    `<button class="filter-chip ${state.templateFilter === c ? 'active' : ''}" data-action="filter-tpl" data-cat="${escapeHtml(c)}">${escapeHtml(c)}</button>`
  ).join('');
  const filtered = state.templateFilter === 'All'
    ? TEMPLATES
    : TEMPLATES.filter((t) => t.category === state.templateFilter);

  const cards = filtered.map((t) => {
    const accent = accentById(t.recommendedAccentId).hex;
    return `
      <div class="resume-card" data-action="use-template" data-tpl="${escapeHtml(t.id)}">
        <div class="card-preview-strip" style="height:110px">
          <div class="mini-band" style="background:${accent}"></div>
          <div class="mini-name" style="font-size:12px">${escapeHtml(t.name)}</div>
          <div class="mini-line">${escapeHtml(t.category)} · ${escapeHtml(t.headerStyle.replaceAll('_', ' '))}</div>
          <div class="mini-bar" style="margin-top:4px"></div>
          <div class="mini-bar short"></div>
          <div class="mini-bar"></div>
          <div class="mini-bar short"></div>
        </div>
        <div class="resume-card-head">
          <div>
            <h3 class="resume-card-title">${escapeHtml(t.name)}</h3>
            <div class="resume-card-sub">${escapeHtml(t.tagline)}</div>
          </div>
          <span class="score-pill score-high">${escapeHtml(t.atsRating)}</span>
        </div>
        <div class="resume-card-actions">
          <button class="btn btn-primary btn-sm" style="width:100%" data-action="use-template" data-tpl="${escapeHtml(t.id)}">Use This Template</button>
        </div>
      </div>
    `;
  }).join('');

  return `
    ${renderTopbar(true)}
    <main class="page-container">
      <div class="dashboard-hero">
        <div>
          <h1>12 ATS-Friendly Templates</h1>
          <p>Single-column, parser-safe layouts built for recruiters and automated screening systems.</p>
        </div>
      </div>
      <div class="chip-row">${cats}</div>
      <div class="resume-grid">${cards}</div>
    </main>
  `;
}

function renderEditorFormPane(r) {
  const p = r.personalInfo || {};
  const expHtml = (r.experiences || []).map((e, i) => `
    <div class="item-card">
      <div class="item-card-head">
        <span>Experience ${i + 1}</span>
        <button class="btn btn-ghost btn-sm" style="color:var(--danger)" data-action="remove-item" data-list="experiences" data-idx="${i}">Remove</button>
      </div>
      <div class="form-grid">
        <div class="field"><label>Role / Title</label><input data-bind="experiences.${i}.role" value="${escapeHtml(e.role)}" placeholder="Software Engineer" /></div>
        <div class="field"><label>Company</label><input data-bind="experiences.${i}.company" value="${escapeHtml(e.company)}" placeholder="Acme Corp" /></div>
        <div class="field"><label>Location</label><input data-bind="experiences.${i}.location" value="${escapeHtml(e.location)}" placeholder="Remote / Bengaluru" /></div>
        <div class="field"><label>Start Date</label><input data-bind="experiences.${i}.startDate" value="${escapeHtml(e.startDate)}" placeholder="Jun 2023" /></div>
        <div class="field"><label>End Date</label><input data-bind="experiences.${i}.endDate" value="${escapeHtml(e.endDate)}" placeholder="Present" ${e.current ? 'disabled' : ''} /></div>
        <div class="field" style="justify-content:flex-end"><label class="checkbox-row"><input type="checkbox" data-bind-bool="experiences.${i}.current" ${e.current ? 'checked' : ''} /> Currently working here</label></div>
        <div class="field full"><label>Bullets (one per line)</label><textarea data-bind-lines="experiences.${i}.bullets" placeholder="Built X reducing latency by 35%&#10;Led migration to Y">${escapeHtml((e.bullets || []).join('\n'))}</textarea></div>
      </div>
    </div>
  `).join('');

  const eduHtml = (r.educations || []).map((e, i) => `
    <div class="item-card">
      <div class="item-card-head">
        <span>Education ${i + 1}</span>
        <button class="btn btn-ghost btn-sm" style="color:var(--danger)" data-action="remove-item" data-list="educations" data-idx="${i}">Remove</button>
      </div>
      <div class="form-grid">
        <div class="field full"><label>School / University</label><input data-bind="educations.${i}.school" value="${escapeHtml(e.school)}" /></div>
        <div class="field"><label>Degree</label><input data-bind="educations.${i}.degree" value="${escapeHtml(e.degree)}" placeholder="B.Tech" /></div>
        <div class="field"><label>Field of Study</label><input data-bind="educations.${i}.field" value="${escapeHtml(e.field)}" placeholder="Computer Science" /></div>
        <div class="field"><label>Start</label><input data-bind="educations.${i}.startDate" value="${escapeHtml(e.startDate)}" placeholder="2020" /></div>
        <div class="field"><label>End</label><input data-bind="educations.${i}.endDate" value="${escapeHtml(e.endDate)}" placeholder="2024" /></div>
        <div class="field"><label>GPA / Score</label><input data-bind="educations.${i}.gpa" value="${escapeHtml(e.gpa)}" placeholder="8.8/10" /></div>
        <div class="field"><label>Highlights</label><input data-bind="educations.${i}.highlights" value="${escapeHtml(e.highlights)}" placeholder="Dean's List, Coursework" /></div>
      </div>
    </div>
  `).join('');

  const prjHtml = (r.projects || []).map((pr, i) => `
    <div class="item-card">
      <div class="item-card-head">
        <span>Project ${i + 1}</span>
        <button class="btn btn-ghost btn-sm" style="color:var(--danger)" data-action="remove-item" data-list="projects" data-idx="${i}">Remove</button>
      </div>
      <div class="form-grid">
        <div class="field"><label>Project Name</label><input data-bind="projects.${i}.name" value="${escapeHtml(pr.name)}" /></div>
        <div class="field"><label>Date</label><input data-bind="projects.${i}.date" value="${escapeHtml(pr.date)}" placeholder="2025" /></div>
        <div class="field"><label>Tech Stack</label><input data-bind="projects.${i}.techStack" value="${escapeHtml(pr.techStack)}" placeholder="JavaScript, HTML, CSS" /></div>
        <div class="field"><label>Link</label><input data-bind="projects.${i}.link" value="${escapeHtml(pr.link)}" placeholder="github.com/..." /></div>
        <div class="field full"><label>Bullets (one per line)</label><textarea data-bind-lines="projects.${i}.bullets">${escapeHtml((pr.bullets || []).join('\n'))}</textarea></div>
      </div>
    </div>
  `).join('');

  const skillHtml = (r.skillGroups || []).map((g, i) => `
    <div class="item-card">
      <div class="item-card-head">
        <span>Skill Group ${i + 1}</span>
        <button class="btn btn-ghost btn-sm" style="color:var(--danger)" data-action="remove-item" data-list="skillGroups" data-idx="${i}">Remove</button>
      </div>
      <div class="form-grid">
        <div class="field full"><label>Category</label><input data-bind="skillGroups.${i}.category" value="${escapeHtml(g.category)}" placeholder="Languages & Frameworks" /></div>
        <div class="field full"><label>Skills (comma separated)</label><input data-bind-csv="skillGroups.${i}.items" value="${escapeHtml((g.items || []).join(', '))}" placeholder="Kotlin, TypeScript, SQL, React" /></div>
      </div>
    </div>
  `).join('');

  const certHtml = (r.certifications || []).map((c, i) => `
    <div class="item-card">
      <div class="item-card-head"><span>Certification ${i + 1}</span><button class="btn btn-ghost btn-sm" style="color:var(--danger)" data-action="remove-item" data-list="certifications" data-idx="${i}">Remove</button></div>
      <div class="form-grid">
        <div class="field full"><label>Name</label><input data-bind="certifications.${i}.name" value="${escapeHtml(c.name)}" /></div>
        <div class="field"><label>Issuer</label><input data-bind="certifications.${i}.issuer" value="${escapeHtml(c.issuer)}" /></div>
        <div class="field"><label>Date</label><input data-bind="certifications.${i}.date" value="${escapeHtml(c.date)}" /></div>
      </div>
    </div>
  `).join('');

  const awardHtml = (r.awards || []).map((a, i) => `
    <div class="item-card">
      <div class="item-card-head"><span>Award ${i + 1}</span><button class="btn btn-ghost btn-sm" style="color:var(--danger)" data-action="remove-item" data-list="awards" data-idx="${i}">Remove</button></div>
      <div class="form-grid">
        <div class="field full"><label>Title</label><input data-bind="awards.${i}.title" value="${escapeHtml(a.title)}" /></div>
        <div class="field"><label>Issuer</label><input data-bind="awards.${i}.issuer" value="${escapeHtml(a.issuer)}" /></div>
        <div class="field"><label>Date</label><input data-bind="awards.${i}.date" value="${escapeHtml(a.date)}" placeholder="2025" /></div>
        <div class="field full"><label>Details</label><input data-bind="awards.${i}.details" value="${escapeHtml(a.details)}" /></div>
      </div>
    </div>
  `).join('');

  const langHtml = (r.languages || []).map((l, i) => `
    <div class="item-card">
      <div class="item-card-head"><span>Language ${i + 1}</span><button class="btn btn-ghost btn-sm" style="color:var(--danger)" data-action="remove-item" data-list="languages" data-idx="${i}">Remove</button></div>
      <div class="form-grid">
        <div class="field"><label>Language</label><input data-bind="languages.${i}.name" value="${escapeHtml(l.name)}" /></div>
        <div class="field"><label>Proficiency</label><input data-bind="languages.${i}.proficiency" value="${escapeHtml(l.proficiency)}" placeholder="Fluent / Native" /></div>
      </div>
    </div>
  `).join('');

  const customHtml = (r.customSections || []).map((s, i) => `
    <div class="item-card">
      <div class="item-card-head"><span>Custom Section ${i + 1}</span><button class="btn btn-ghost btn-sm" style="color:var(--danger)" data-action="remove-item" data-list="customSections" data-idx="${i}">Remove</button></div>
      <div class="form-grid">
        <div class="field full"><label>Heading</label><input data-bind="customSections.${i}.heading" value="${escapeHtml(s.heading)}" placeholder="Publications / Volunteering" /></div>
        <div class="field full"><label>Content</label><textarea data-bind="customSections.${i}.content">${escapeHtml(s.content)}</textarea></div>
      </div>
    </div>
  `).join('');

  return `
    <section class="section-block">
      <div class="section-block-head"><h3>Personal Information</h3></div>
      <div class="form-grid">
        <div class="field full"><label>Full Name</label><input data-bind="personalInfo.fullName" value="${escapeHtml(p.fullName)}" placeholder="Your full name" /></div>
        <div class="field full"><label>Professional Headline</label><input data-bind="personalInfo.headline" value="${escapeHtml(p.headline)}" placeholder="Android Engineer · Product Builder" /></div>
        <div class="field"><label>Target Role (ATS)</label><input data-bind="targetRole" value="${escapeHtml(r.targetRole)}" placeholder="Senior Mobile Engineer" /></div>
        <div class="field"><label>Location</label><input data-bind="personalInfo.location" value="${escapeHtml(p.location)}" placeholder="City, Country" /></div>
        <div class="field"><label>Email</label><input data-bind="personalInfo.email" value="${escapeHtml(p.email)}" placeholder="you@example.com" /></div>
        <div class="field"><label>Phone</label><input data-bind="personalInfo.phone" value="${escapeHtml(p.phone)}" placeholder="+91 98765 43210" /></div>
        <div class="field"><label>LinkedIn</label><input data-bind="personalInfo.linkedin" value="${escapeHtml(p.linkedin)}" placeholder="linkedin.com/in/..." /></div>
        <div class="field"><label>GitHub</label><input data-bind="personalInfo.github" value="${escapeHtml(p.github)}" placeholder="github.com/..." /></div>
        <div class="field full"><label>Portfolio / Website</label><input data-bind="personalInfo.portfolio" value="${escapeHtml(p.portfolio)}" placeholder="https://..." /></div>
      </div>
    </section>

    <section class="section-block">
      <div class="section-block-head"><h3>Professional Summary</h3></div>
      <div class="field"><textarea data-bind="summary" placeholder="2–3 concise sentences covering your impact, core skills, and target role.">${escapeHtml(r.summary)}</textarea></div>
    </section>

    <section class="section-block">
      <div class="section-block-head"><h3>Work Experience</h3><button class="btn btn-outline btn-sm" data-action="add-item" data-list="experiences">+ Add Role</button></div>
      ${expHtml || '<p class="resume-card-sub">No experience entries yet.</p>'}
    </section>

    <section class="section-block">
      <div class="section-block-head"><h3>Education</h3><button class="btn btn-outline btn-sm" data-action="add-item" data-list="educations">+ Add Education</button></div>
      ${eduHtml || '<p class="resume-card-sub">No education entries yet.</p>'}
    </section>

    <section class="section-block">
      <div class="section-block-head"><h3>Projects</h3><button class="btn btn-outline btn-sm" data-action="add-item" data-list="projects">+ Add Project</button></div>
      ${prjHtml || '<p class="resume-card-sub">No projects added yet.</p>'}
    </section>

    <section class="section-block">
      <div class="section-block-head"><h3>Skills</h3><button class="btn btn-outline btn-sm" data-action="add-item" data-list="skillGroups">+ Add Group</button></div>
      ${skillHtml || '<p class="resume-card-sub">Group skills by category for cleaner ATS indexing.</p>'}
    </section>

    <section class="section-block">
      <div class="section-block-head"><h3>Certifications</h3><button class="btn btn-outline btn-sm" data-action="add-item" data-list="certifications">+ Add</button></div>
      ${certHtml}
    </section>

    <section class="section-block">
      <div class="section-block-head"><h3>Awards & Honors</h3><button class="btn btn-outline btn-sm" data-action="add-item" data-list="awards">+ Add</button></div>
      ${awardHtml}
    </section>

    <section class="section-block">
      <div class="section-block-head"><h3>Languages</h3><button class="btn btn-outline btn-sm" data-action="add-item" data-list="languages">+ Add</button></div>
      ${langHtml}
    </section>

    <section class="section-block">
      <div class="section-block-head"><h3>Custom Sections</h3><button class="btn btn-outline btn-sm" data-action="add-item" data-list="customSections">+ Add</button></div>
      ${customHtml}
    </section>
  `;
}

function renderEditorTemplatesPane(r) {
  const tplGrid = TEMPLATES.map((t) => `
    <button class="template-card ${r.templateId === t.id ? 'selected' : ''}" data-action="select-template" data-tpl="${escapeHtml(t.id)}">
      <div class="mini-band" style="height:4px;border-radius:4px;background:${accentById(t.recommendedAccentId).hex}"></div>
      <strong>${escapeHtml(t.name)}</strong>
      <p>${escapeHtml(t.tagline)}</p>
      <div class="tpl-meta"><span>${escapeHtml(t.category)}</span><span>${escapeHtml(t.atsRating)}</span></div>
    </button>
  `).join('');

  const swatches = ACCENT_PRESETS.map((a) =>
    `<button class="swatch-btn ${r.accentColorId === a.id ? 'active' : ''}" style="background:${a.hex}" data-action="set-accent" data-val="${escapeHtml(a.id)}" title="${escapeHtml(a.label)}" aria-label="${escapeHtml(a.label)}"></button>`
  ).join('');

  const hidden = new Set(r.hiddenSections || []);
  const order = r.sectionOrder?.length ? r.sectionOrder : DEFAULT_SECTION_ORDER;
  const reorderRows = order.map((key, idx) => `
    <div class="reorder-row">
      <span>${escapeHtml(SECTION_LABELS[key] || key)}</span>
      <div class="reorder-actions">
        <button class="btn btn-ghost btn-sm" data-action="move-sec" data-idx="${idx}" data-dir="-1" ${idx === 0 ? 'disabled' : ''}>↑</button>
        <button class="btn btn-ghost btn-sm" data-action="move-sec" data-idx="${idx}" data-dir="1" ${idx === order.length - 1 ? 'disabled' : ''}>↓</button>
        <button class="btn ${hidden.has(key) ? 'btn-outline' : 'btn-accent'} btn-sm" data-action="toggle-sec" data-key="${escapeHtml(key)}">${hidden.has(key) ? 'Hidden' : 'Shown'}</button>
      </div>
    </div>
  `).join('');

  return `
    <section class="section-block">
      <div class="section-block-head"><h3>Choose Template (12)</h3></div>
      <div class="template-grid">${tplGrid}</div>
    </section>

    <section class="section-block">
      <div class="section-block-head"><h3>Accent & Typography</h3></div>
      <div class="field" style="margin-bottom:12px"><label>Accent Color</label><div class="swatch-row">${swatches}</div></div>
      <div class="form-grid">
        <div class="field">
          <label>Font Style</label>
          <select id="sel-font">
            <option value="GEOMETRIC" ${r.fontStyle === 'GEOMETRIC' ? 'selected' : ''}>Geometric (Plus Jakarta + Inter)</option>
            <option value="GROTESK" ${r.fontStyle === 'GROTESK' ? 'selected' : ''}>Grotesk (Crisp Inter)</option>
            <option value="SERIF" ${r.fontStyle === 'SERIF' ? 'selected' : ''}>Editorial (Classic Serif)</option>
          </select>
        </div>
        <div class="field">
          <label>Density</label>
          <select id="sel-density">
            <option value="COMPACT" ${r.density === 'COMPACT' ? 'selected' : ''}>Compact (1-page fit)</option>
            <option value="STANDARD" ${r.density === 'STANDARD' ? 'selected' : ''}>Standard</option>
            <option value="AIRY" ${r.density === 'AIRY' ? 'selected' : ''}>Airy</option>
          </select>
        </div>
        <div class="field full">
          <label>Page Size</label>
          <select id="sel-pagesize">
            <option value="A4" ${r.pageSize === 'A4' ? 'selected' : ''}>A4 (210 × 297 mm)</option>
            <option value="LETTER" ${r.pageSize === 'LETTER' ? 'selected' : ''}>US Letter (8.5 × 11 in)</option>
          </select>
        </div>
      </div>
    </section>

    <section class="section-block">
      <div class="section-block-head"><h3>Section Order & Visibility</h3></div>
      ${reorderRows}
    </section>
  `;
}

function renderEditorAtsPane(r) {
  const audit = runClientAtsAudit(r, state.jobDescription);
  const circ = 2 * Math.PI * 36;
  const offset = circ - (audit.score / 100) * circ;
  const ringColor = audit.score >= 82 ? 'var(--secondary)' : audit.score >= 58 ? 'var(--warning)' : 'var(--danger)';

  const checksHtml = audit.sectionChecks.map((c) => `
    <div class="check-item">
      <span class="check-badge check-${escapeHtml(c.status)}">${escapeHtml(c.status)}</span>
      <div><strong>${escapeHtml(c.section)}</strong><div class="resume-card-sub">${escapeHtml(c.note)}</div></div>
    </div>
  `).join('');

  return `
    <div class="ats-hero">
      <div class="ats-ring">
        <svg viewBox="0 0 88 88">
          <circle cx="44" cy="44" r="36" fill="none" stroke="var(--border)" stroke-width="8" />
          <circle cx="44" cy="44" r="36" fill="none" stroke="${ringColor}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${offset}" />
        </svg>
        <div class="ring-num">${audit.score}</div>
      </div>
      <div>
        <div style="font-family:var(--font-display);font-weight:700;font-size:17px">${escapeHtml(audit.verdict)}</div>
        <div class="resume-card-sub">Live client-side ATS readiness score. Paste a job description below to match keywords.</div>
      </div>
    </div>

    <section class="section-block">
      <div class="section-block-head"><h3>Job Description Keyword Match</h3></div>
      <div class="field">
        <textarea id="jd-textarea" placeholder="Paste the target job description here to detect matched & missing keywords instantly…" style="min-height:110px">${escapeHtml(state.jobDescription)}</textarea>
      </div>
      <div style="margin-top:10px;display:flex;justify-content:flex-end">
        <button class="btn btn-accent btn-sm" data-action="run-ats">Analyze Keywords</button>
      </div>
      ${audit.matchedKeywords.length || audit.missingKeywords.length ? `
        <div style="margin-top:14px">
          <strong style="font-size:12px">Matched (${audit.matchedKeywords.length})</strong>
          <div class="kw-chips">${audit.matchedKeywords.map((k) => `<span class="kw-chip kw-hit">✓ ${escapeHtml(k)}</span>`).join('') || '<span class="resume-card-sub">None yet</span>'}</div>
        </div>
        <div style="margin-top:12px">
          <strong style="font-size:12px">Missing — Consider adding (${audit.missingKeywords.length})</strong>
          <div class="kw-chips">${audit.missingKeywords.map((k) => `<span class="kw-chip kw-miss">+ ${escapeHtml(k)}</span>`).join('') || '<span class="resume-card-sub">All top keywords covered!</span>'}</div>
        </div>
      ` : ''}
    </section>

    <section class="section-block">
      <div class="section-block-head"><h3>Section Checks</h3></div>
      ${checksHtml}
    </section>
  `;
}

function renderEditorView() {
  const r = activeResume();
  if (!r) { state.view = 'dashboard'; return renderDashboardView(); }

  const leftBody = state.editorTab === 'templates'
    ? renderEditorTemplatesPane(r)
    : state.editorTab === 'ats'
      ? renderEditorAtsPane(r)
      : renderEditorFormPane(r);

  return `
    ${renderTopbar(true)}
    <div class="editor-shell">
      <div class="editor-subbar">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <button class="btn btn-ghost btn-sm" data-action="go-dashboard">← All Resumes</button>
          <input class="editor-title-input" id="editor-title-input" value="${escapeHtml(r.title)}" aria-label="Resume title" />
          <span class="save-badge" id="save-status-badge">${escapeHtml(state.saveStatus)}</span>
          <span class="score-pill ${scoreClass(r.atsScore)}" id="editor-ats-pill">${r.atsScore}% ATS</span>
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <div class="editor-tabs">
            <button class="nav-pill ${state.editorTab === 'edit' ? 'active' : ''}" data-action="editor-tab" data-tab="edit">Edit</button>
            <button class="nav-pill ${state.editorTab === 'templates' ? 'active' : ''}" data-action="editor-tab" data-tab="templates">Style</button>
            <button class="nav-pill ${state.editorTab === 'ats' ? 'active' : ''}" data-action="editor-tab" data-tab="ats">ATS</button>
          </div>
          <button class="btn btn-primary btn-sm" data-action="open-export">Export / Share</button>
        </div>
      </div>

      <div class="editor-grid">
        <div class="editor-pane">${leftBody}</div>
        <div class="preview-pane" id="preview-pane">${renderPaperHtml(r)}</div>
      </div>
    </div>
  `;
}

function renderViewerView() {
  if (state.viewerLoading) {
    return `${renderTopbar(false)}<main class="viewer-wrap"><p>Loading shared resume…</p></main>`;
  }
  if (state.viewerError || !state.viewerResume) {
    return `${renderTopbar(false)}<main class="viewer-wrap"><div class="empty-state"><h3>Link Unavailable</h3><p>${escapeHtml(state.viewerError || 'This share link could not be decoded.')}</p><button class="btn btn-primary" data-action="exit-viewer">Open abhi.</button></div></main>`;
  }
  return `
    ${renderTopbar(false)}
    <main class="viewer-wrap">
      <div class="viewer-bar">
        <div>
          <h2 style="margin:0;font-family:var(--font-display)">${escapeHtml(state.viewerResume.personalInfo?.fullName || state.viewerResume.title)}</h2>
          <span class="resume-card-sub">Shared read-only snapshot via abhi.</span>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn btn-outline btn-sm" data-action="viewer-print">Print / PDF</button>
          <button class="btn btn-outline btn-sm" data-action="viewer-docx">Download .docx</button>
          <button class="btn btn-primary btn-sm" data-action="exit-viewer">Create Your Own</button>
        </div>
      </div>
      ${renderPaperHtml(state.viewerResume)}
    </main>
  `;
}

// --- Modals ---
function renderModal() {
  if (!state.modal) { modalRoot.innerHTML = ''; return; }
  const r = activeResume();
  let body = '';

  if (state.modal === 'import') {
    body = `
      <div class="modal-head"><h2>Import Existing Resume</h2><button class="icon-btn" data-action="close-modal">✕</button></div>
      <p class="resume-card-sub" style="margin:0 0 12px">Upload a <strong>.txt</strong> or <strong>abhi. JSON</strong> backup (including backups from the previous Firebase site), or paste your resume text below.</p>
      <div class="field" style="margin-bottom:10px">
        <label>Upload .txt or .json file</label>
        <input type="file" id="import-file-input" accept=".txt,.json,.md" />
      </div>
      <div class="field">
        <label>Or paste resume text</label>
        <textarea id="import-text-area" style="min-height:160px" placeholder="Full Name&#10;you@example.com | +1 555-0100&#10;&#10;SUMMARY&#10;...&#10;&#10;EXPERIENCE&#10;..."></textarea>
      </div>
      <div class="modal-actions">
        <button class="btn btn-outline" data-action="close-modal">Cancel</button>
        <button class="btn btn-primary" data-action="do-import">Import & Create</button>
      </div>
    `;
  } else if (state.modal === 'export' && r) {
    body = `
      <div class="modal-head"><h2>Export & Share</h2><button class="icon-btn" data-action="close-modal">✕</button></div>
      <div class="export-grid">
        <button class="export-option" data-action="exp-pdf"><strong>PDF (Print-ready)</strong><span>Vector A4/Letter via browser Save as PDF</span></button>
        <button class="export-option" data-action="exp-docx"><strong>Word (.docx)</strong><span>Editable Microsoft Word document</span></button>
        <button class="export-option" data-action="exp-txt"><strong>Plain Text (.txt)</strong><span>Ultra-clean ATS paste format</span></button>
        <button class="export-option" data-action="exp-html"><strong>Web Page (.html)</strong><span>Standalone printable HTML resume</span></button>
        <button class="export-option" style="grid-column:1 / -1" data-action="exp-json"><strong>Backup (.json)</strong><span>Full editable backup to move between devices</span></button>
      </div>
      <div class="share-box">
        <strong>Shareable Snapshot Link (No Server Needed)</strong>
        ${r.shareEnabled && r.shareUrl ? `
          <div class="share-url">${escapeHtml(r.shareUrl)}</div>
          <p class="resume-card-sub" style="margin:0">Encoded directly inside the URL hash so it works on GitHub Pages forever without Firebase. Regenerate after editing to share an updated snapshot.</p>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn btn-accent btn-sm" data-action="copy-share">Copy Link</button>
            <button class="btn btn-outline btn-sm" data-action="publish-share">Update Snapshot</button>
            <button class="btn btn-danger btn-sm" data-action="clear-share">Clear Link</button>
          </div>
        ` : `
          <p class="resume-card-sub" style="margin:0">Create a free, self-contained read-only link you can send to recruiters — works in Guest Mode and Google mode with zero Firebase.</p>
          <div><button class="btn btn-primary btn-sm" data-action="publish-share">Generate Share Link</button></div>
        `}
      </div>
      <div class="modal-actions"><button class="btn btn-outline" data-action="close-modal">Done</button></div>
    `;
  } else if (state.modal === 'account') {
    const avatar = state.user ? safeAvatarUrl(state.user.photoURL) : '';
    const guestCount = state.user && !state.localMode ? loadGuestResumes().length : 0;
    const syncLabel = state.syncState === 'synced'
      ? 'Google Drive sync active'
      : state.syncState === 'reconnect'
        ? 'Reconnect needed to sync with Google Drive'
        : state.syncState === 'disabled'
          ? 'Saving locally for this Google account'
          : state.syncState === 'error'
            ? 'Drive sync paused — saved locally'
            : 'Local Guest Mode';

    body = `
      <div class="modal-head"><h2>Account & Appearance</h2><button class="icon-btn" data-action="close-modal">✕</button></div>
      ${state.user ? `
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:14px">
          <div class="avatar-circle" style="width:46px;height:46px;font-size:18px">${avatar ? `<img src="${escapeHtml(avatar)}" alt="Avatar" referrerpolicy="no-referrer"/>` : escapeHtml((state.user.displayName || 'U')[0].toUpperCase())}</div>
          <div>
            <strong>${escapeHtml(state.user.displayName || 'Google Account')}</strong>
            <div class="resume-card-sub">${escapeHtml(state.user.email || '')}</div>
            <div class="resume-card-sub" style="margin-top:2px;color:var(--primary)">${escapeHtml(syncLabel)}</div>
          </div>
        </div>
      ` : `<p class="resume-card-sub" style="margin:0 0 14px">Currently using <strong>Local Guest Mode</strong> (stored in this browser).</p>`}
      <div class="field" style="margin-bottom:14px">
        <label>Theme Mode</label>
        <div style="display:flex;gap:8px">
          ${['system', 'light', 'dark'].map((m) => `<button class="btn ${state.themeMode === m ? 'btn-accent' : 'btn-outline'} btn-sm" style="flex:1" data-action="set-theme" data-mode="${m}">${m[0].toUpperCase() + m.slice(1)}</button>`).join('')}
        </div>
      </div>
      <div style="display:grid;gap:8px">
        ${state.user ? `
          ${state.syncState === 'synced'
            ? `<button class="btn btn-outline" data-action="sync-now">Sync with Google Drive Now</button>`
            : `<button class="btn btn-accent" data-action="reconnect-google">Connect / Sync Google Drive</button>`}
          ${guestCount > 0 ? `<button class="btn btn-outline" data-action="migrate-guest">Import ${guestCount} Guest Resume(s)</button>` : ''}
          <button class="btn btn-outline" data-action="sign-in">Switch Google Account</button>
          <button class="btn btn-danger" data-action="sign-out">Sign Out</button>
        ` : `<button class="btn btn-primary" data-action="sign-in">Sign in with Google</button>`}
        <button class="btn btn-ghost" data-action="open-setup">GitHub Pages & Google Setup</button>
      </div>
    `;
  } else if (state.modal === 'setup') {
    const currentId = getGoogleClientId();
    const origin = location.origin === 'null' ? 'http://localhost:8080' : location.origin;
    body = `
      <div class="modal-head"><h2>GitHub Pages & Free Google Login</h2><button class="icon-btn" data-action="close-modal">✕</button></div>
      <div style="display:grid;gap:11px;font-size:13px;color:var(--ink-muted)">
        <p style="margin:0"><strong>1. Host free on GitHub Pages:</strong> Push this folder to a GitHub repo, open <em>Settings → Pages</em>, and choose <strong>GitHub Actions</strong> (workflow included at <code>.github/workflows/pages.yml</code>) or deploy from branch <code>main</code> root.</p>
        <p style="margin:0"><strong>2. Create a FREE Google OAuth Client ID (no Firebase, no card):</strong><br/>
          Open <a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noopener noreferrer" style="color:var(--primary)">Google Cloud Console → Credentials</a>, create an <strong>OAuth 2.0 Client ID</strong> (type: <em>Web application</em>), and add this origin under <strong>Authorized JavaScript origins</strong>:</p>
        <div class="share-url">${escapeHtml(origin)}</div>
        <p style="margin:0"><strong>3. Optional free cross-device cloud sync:</strong> In the same Google Cloud project, enable <strong>Google Drive API</strong> (free). Resumes then sync privately to each user's hidden Drive <code>appDataFolder</code>.</p>
        <div class="setup-client-box">
          <div class="field">
            <label>Google OAuth Web Client ID (saved in this browser for testing, or set permanently in <code>js/config.js</code>)</label>
            <input id="setup-client-id-input" type="text" placeholder="1234567890-abcdef.apps.googleusercontent.com" value="${escapeHtml(currentId)}" />
          </div>
          <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:8px;flex-wrap:wrap">
            ${currentId ? `<button class="btn btn-ghost btn-sm" data-action="clear-client-id">Clear</button>` : ''}
            <button class="btn btn-accent btn-sm" data-action="save-client-id">Save Client ID</button>
          </div>
        </div>
        <p style="margin:0"><strong>Guest Mode works immediately</strong> even without a Client ID — build, audit, share snapshot links, and export PDF / DOCX / TXT / HTML offline.</p>
      </div>
      <div class="modal-actions"><button class="btn btn-primary" data-action="close-modal">Done</button></div>
    `;
  }

  modalRoot.innerHTML = `<div class="modal-backdrop" data-action="backdrop-close"><div class="modal" role="dialog" aria-modal="true">${body}</div></div>`;
}

function renderAll() {
  if (state.view === 'viewer') {
    appRoot.innerHTML = renderViewerView();
  } else if (!state.authResolved) {
    appRoot.innerHTML = `${renderTopbar(false)}<main class="auth-wrap"><p class="resume-card-sub">Loading abhi.…</p></main>`;
  } else if (!state.user && !state.localMode) {
    appRoot.innerHTML = renderAuthView();
  } else if (state.view === 'editor') {
    appRoot.innerHTML = renderEditorView();
  } else if (state.view === 'templates') {
    appRoot.innerHTML = renderTemplatesGalleryView();
  } else {
    appRoot.innerHTML = renderDashboardView();
  }
  renderModal();
}

// --- Live editor binding (no focus loss!) ---
function updatePath(obj, path, value) {
  const parts = path.split('.');
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const key = /^\d+$/.test(parts[i]) ? Number(parts[i]) : parts[i];
    cur = cur[key];
    if (!cur) return;
  }
  const last = /^\d+$/.test(parts[parts.length - 1]) ? Number(parts[parts.length - 1]) : parts[parts.length - 1];
  cur[last] = value;
}

function refreshLivePreview(resume) {
  const pane = document.getElementById('preview-pane');
  if (pane) pane.innerHTML = renderPaperHtml(resume);
  const pill = document.getElementById('editor-ats-pill');
  if (pill) {
    pill.textContent = `${resume.atsScore}% ATS`;
    pill.className = `score-pill ${scoreClass(resume.atsScore)}`;
  }
}

function triggerDownload(filename, content, mimeType) {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function safeFileSlug(r) {
  return (r.personalInfo?.fullName || r.title || 'abhi_resume')
    .toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 48) || 'resume';
}

// --- Event Delegation ---
appRoot.addEventListener('input', (ev) => {
  const el = ev.target;
  if (el.id === 'dashboard-search') {
    state.searchQuery = el.value;
    const pos = el.selectionStart;
    renderAll();
    const s = document.getElementById('dashboard-search');
    if (s) { s.focus(); s.setSelectionRange(pos, pos); }
    return;
  }
  if (el.id === 'jd-textarea') {
    state.jobDescription = el.value;
    return;
  }
  const r = activeResume();
  if (!r) return;
  if (el.id === 'editor-title-input') {
    r.title = el.value;
    scheduleSave(r);
    return;
  }
  if (el.dataset.bind) {
    updatePath(r, el.dataset.bind, el.value);
    scheduleSave(r);
    refreshLivePreview(r);
  } else if (el.dataset.bindLines) {
    updatePath(r, el.dataset.bindLines, el.value.split('\n'));
    scheduleSave(r);
    refreshLivePreview(r);
  } else if (el.dataset.bindCsv) {
    updatePath(r, el.dataset.bindCsv, el.value.split(',').map((s) => s.trim()).filter(Boolean));
    scheduleSave(r);
    refreshLivePreview(r);
  }
});

appRoot.addEventListener('change', (ev) => {
  const el = ev.target;
  const r = activeResume();
  if (!r) return;
  if (el.dataset.bindBool) {
    updatePath(r, el.dataset.bindBool, el.checked);
    scheduleSave(r);
    renderAll();
  } else if (el.id === 'sel-font') {
    r.fontStyle = el.value; scheduleSave(r); refreshLivePreview(r);
  } else if (el.id === 'sel-density') {
    r.density = el.value; scheduleSave(r); refreshLivePreview(r);
  } else if (el.id === 'sel-pagesize') {
    r.pageSize = el.value; scheduleSave(r); refreshLivePreview(r);
  }
});

document.addEventListener('click', async (ev) => {
  const btn = ev.target.closest('[data-action]');
  if (!btn) return;
  const action = btn.dataset.action;
  if (action === 'backdrop-close' && ev.target !== btn) return;

  if (['duplicate-resume', 'delete-resume'].includes(action)) ev.stopPropagation();

  const r = activeResume();

  switch (action) {
    case 'cycle-theme': cycleTheme(); break;
    case 'set-theme': setThemeMode(btn.dataset.mode); break;
    case 'sign-in': await signInGoogle('select_account'); break;
    case 'reconnect-google':
      await signInGoogle(state.user?.hasDriveScope ? '' : 'consent', state.user?.email || undefined);
      break;
    case 'sync-now': await syncPullNow(false); break;
    case 'migrate-guest': await importGuestResumesIntoAccount(); break;
    case 'sign-out': await handleSignOut(); break;
    case 'local-mode': enterLocalMode(); break;
    case 'go-dashboard': state.view = 'dashboard'; renderAll(); break;
    case 'go-templates': state.view = 'templates'; renderAll(); break;
    case 'go-editor': if (r) { state.view = 'editor'; renderAll(); } break;
    case 'filter-tpl': state.templateFilter = btn.dataset.cat; renderAll(); break;
    case 'use-template': {
      const tpl = templateById(btn.dataset.tpl);
      if (r && state.view === 'editor') {
        r.templateId = tpl.id;
        scheduleSave(r);
        renderAll();
      } else {
        await createResume(createBlankResume({
          title: `${tpl.name} Resume`,
          templateId: tpl.id,
          fontStyle: tpl.recommendedFont,
          density: tpl.recommendedDensity,
          accentColorId: tpl.recommendedAccentId,
          fullName: state.user?.displayName || '',
          email: state.user?.email || '',
        }));
      }
      break;
    }
    case 'new-resume': await createResume(); break;
    case 'open-resume':
      state.activeId = btn.dataset.id;
      state.editorTab = 'edit';
      state.view = 'editor';
      renderAll();
      break;
    case 'duplicate-resume': await duplicateResume(btn.dataset.id); break;
    case 'delete-resume': await deleteResume(btn.dataset.id); break;
    case 'editor-tab': state.editorTab = btn.dataset.tab; renderAll(); break;
    case 'add-item': {
      if (!r) break;
      const list = btn.dataset.list;
      const factories = {
        experiences: () => ({ id: newId('exp'), company: '', role: '', location: '', startDate: '', endDate: '', current: false, bullets: [''] }),
        educations: () => ({ id: newId('edu'), school: '', degree: '', field: '', location: '', startDate: '', endDate: '', gpa: '', highlights: '' }),
        projects: () => ({ id: newId('prj'), name: '', techStack: '', link: '', date: '', bullets: [''] }),
        skillGroups: () => ({ id: newId('sk'), category: 'Technical Skills', items: [] }),
        certifications: () => ({ id: newId('crt'), name: '', issuer: '', date: '', credentialUrl: '' }),
        awards: () => ({ id: newId('awd'), title: '', issuer: '', date: '', details: '' }),
        languages: () => ({ id: newId('lng'), name: '', proficiency: '' }),
        customSections: () => ({ id: newId('cst'), heading: '', content: '' }),
      };
      if (factories[list]) {
        r[list] = [...(r[list] || []), factories[list]()];
        scheduleSave(r);
        renderAll();
      }
      break;
    }
    case 'remove-item': {
      if (!r) break;
      const list = btn.dataset.list;
      const idx = Number(btn.dataset.idx);
      r[list] = (r[list] || []).filter((_, i) => i !== idx);
      scheduleSave(r);
      renderAll();
      break;
    }
    case 'select-template': {
      if (!r) break;
      const tpl = templateById(btn.dataset.tpl);
      r.templateId = tpl.id;
      r.sectionOrder = [...tpl.recommendedSectionOrder];
      scheduleSave(r);
      renderAll();
      break;
    }
    case 'set-accent': if (r) { r.accentColorId = btn.dataset.val; scheduleSave(r); renderAll(); } break;
    case 'move-sec': {
      if (!r) break;
      const idx = Number(btn.dataset.idx);
      const dir = Number(btn.dataset.dir);
      const arr = [...(r.sectionOrder || DEFAULT_SECTION_ORDER)];
      const next = idx + dir;
      if (next >= 0 && next < arr.length) {
        [arr[idx], arr[next]] = [arr[next], arr[idx]];
        r.sectionOrder = arr;
        scheduleSave(r);
        renderAll();
      }
      break;
    }
    case 'toggle-sec': {
      if (!r) break;
      const key = btn.dataset.key;
      const set = new Set(r.hiddenSections || []);
      if (set.has(key)) set.delete(key); else set.add(key);
      r.hiddenSections = Array.from(set);
      scheduleSave(r);
      renderAll();
      break;
    }
    case 'run-ats': renderAll(); showToast('ATS audit updated'); break;
    case 'open-import': state.modal = 'import'; renderModal(); break;
    case 'open-export': state.modal = 'export'; renderModal(); break;
    case 'open-account': state.modal = 'account'; renderModal(); break;
    case 'open-setup': state.modal = 'setup'; renderModal(); break;
    case 'close-modal':
    case 'backdrop-close': state.modal = null; renderModal(); break;
    case 'save-client-id': {
      const input = document.getElementById('setup-client-id-input');
      const val = (input?.value || '').trim();
      if (!isValidGoogleClientId(val)) {
        showToast('Enter a valid Client ID ending in .apps.googleusercontent.com');
        break;
      }
      saveClientIdOverride(val);
      showToast('Google Client ID saved — you can sign in now.');
      state.modal = null;
      renderAll();
      break;
    }
    case 'clear-client-id':
      saveClientIdOverride('');
      showToast('Cleared saved Google Client ID');
      renderModal();
      break;
    case 'do-import': {
      const fileInput = document.getElementById('import-file-input');
      const textArea = document.getElementById('import-text-area');
      let raw = textArea?.value || '';
      if (fileInput?.files?.[0]) {
        raw = await fileInput.files[0].text();
      }
      if (!raw.trim()) { showToast('Paste resume text or choose a file first.'); break; }
      let parsed;
      try {
        const maybeJson = JSON.parse(raw);
        if (maybeJson && typeof maybeJson === 'object' && (maybeJson.personalInfo || maybeJson.experiences)) {
          parsed = normalizeDoc(newId('res'), { ...maybeJson, shareEnabled: false, shareId: '', shareUrl: '' });
        } else {
          parsed = parseResumeText(raw);
        }
      } catch {
        parsed = parseResumeText(raw);
      }
      state.modal = null;
      await createResume(parsed);
      showToast('Resume imported');
      break;
    }
    case 'exp-pdf':
      state.modal = null;
      renderModal();
      setTimeout(() => window.print(), 120);
      break;
    case 'exp-docx':
      if (r) { triggerDownload(`${safeFileSlug(r)}.docx`, exportAsDocxBlob(r)); showToast('Downloaded .docx'); }
      break;
    case 'exp-txt':
      if (r) { triggerDownload(`${safeFileSlug(r)}.txt`, exportAsTxt(r), 'text/plain;charset=utf-8'); showToast('Downloaded .txt'); }
      break;
    case 'exp-html':
      if (r) { triggerDownload(`${safeFileSlug(r)}.html`, exportAsStandaloneHtml(r, renderPaperHtml(r)), 'text/html;charset=utf-8'); showToast('Downloaded .html'); }
      break;
    case 'exp-json':
      if (r) { triggerDownload(`${safeFileSlug(r)}.json`, JSON.stringify(r, null, 2), 'application/json'); showToast('Downloaded JSON backup'); }
      break;
    case 'publish-share': if (r) await publishShareLink(r); break;
    case 'clear-share': if (r) clearSavedShareLink(r); break;
    case 'copy-share':
      if (r?.shareUrl) {
        try {
          await navigator.clipboard.writeText(r.shareUrl);
          showToast('Share link copied');
        } catch {
          showToast('Select and copy the URL shown above.');
        }
      }
      break;
    case 'viewer-print': window.print(); break;
    case 'viewer-docx':
      if (state.viewerResume) triggerDownload(`${safeFileSlug(state.viewerResume)}.docx`, exportAsDocxBlob(state.viewerResume));
      break;
    case 'exit-viewer':
      history.replaceState({}, '', location.pathname);
      state.viewerResume = null;
      state.viewerError = null;
      state.view = 'dashboard';
      initSession();
      break;
  }
});

// --- Session & Viewer Bootstrap ---
async function initSession() {
  state.authResolved = true;
  const savedUser = loadSavedUserSession();
  if (savedUser) {
    state.user = savedUser;
    state.localMode = false;
    loadCurrentAccountFromCache();
    const token = getActiveAccessToken();
    if (token && savedUser.hasDriveScope) {
      updateSaveBadge('Syncing…');
      renderAll();
      await syncPullNow(true);
      return;
    }
    state.syncState = savedUser.hasDriveScope ? 'reconnect' : 'disabled';
    state.syncMessage = savedUser.hasDriveScope
      ? 'Reconnect Google to sync across devices.'
      : 'Drive app-data permission was not granted.';
    updateSaveBadge('Saved locally');
  } else if (state.localMode) {
    state.syncState = 'local';
    loadCurrentAccountFromCache();
    updateSaveBadge('Saved locally');
  } else {
    state.resumes = [];
  }
  renderAll();
}

async function init() {
  const shareToken = extractShareTokenFromLocation();
  if (shareToken) {
    state.view = 'viewer';
    state.viewerLoading = true;
    renderAll();
    try {
      const decoded = await decodeResumeShareToken(shareToken);
      state.viewerResume = normalizeDoc('shared', { ...decoded, shareEnabled: false, shareUrl: '' });
    } catch (err) {
      state.viewerError = err?.message || 'This share link is invalid or corrupted.';
    } finally {
      state.viewerLoading = false;
      renderAll();
    }
    return;
  }

  await initSession();
}

init();
