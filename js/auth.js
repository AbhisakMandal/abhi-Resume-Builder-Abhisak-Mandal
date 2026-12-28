// Free Google Identity Services (GIS) OAuth 2.0 authentication (zero Firebase).
// Uses official https://accounts.google.com/gsi/client popup flow.

import {
  DRIVE_APP_DATA_SCOPE,
  GOOGLE_OAUTH_SCOPES,
  getGoogleClientId,
  isValidGoogleClientId,
} from './config.js';

const SESSION_KEY = 'abhi_google_session_v1';
const TOKEN_SESSION_KEY = 'abhi_google_token_session_v1';

let memoryToken = null;
let memoryTokenExpiresAt = 0;

function restoreTokenFromTabSession() {
  if (memoryToken && Date.now() < memoryTokenExpiresAt - 15000) {
    return memoryToken;
  }
  try {
    const raw = sessionStorage.getItem(TOKEN_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.token && Number(parsed.expiresAt) > Date.now() + 15000) {
      memoryToken = parsed.token;
      memoryTokenExpiresAt = Number(parsed.expiresAt);
      return memoryToken;
    }
    sessionStorage.removeItem(TOKEN_SESSION_KEY);
  } catch {
    // Ignore sessionStorage failures
  }
  return null;
}

function saveTokenInTabSession(token, expiresInSeconds) {
  const expiresAt = Date.now() + Math.max(60, Number(expiresInSeconds) || 3600) * 1000;
  memoryToken = token;
  memoryTokenExpiresAt = expiresAt;
  try {
    sessionStorage.setItem(TOKEN_SESSION_KEY, JSON.stringify({ token, expiresAt }));
  } catch {
    // Keep token in memory only if storage is restricted
  }
}

export function clearAccessToken() {
  memoryToken = null;
  memoryTokenExpiresAt = 0;
  try {
    sessionStorage.removeItem(TOKEN_SESSION_KEY);
  } catch {
    // Ignore
  }
}

export function getActiveAccessToken() {
  return restoreTokenFromTabSession();
}

export function isTokenValid() {
  return Boolean(getActiveAccessToken());
}

export function loadSavedUserSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.uid) return null;
    return {
      uid: String(parsed.uid),
      displayName: String(parsed.displayName || ''),
      email: String(parsed.email || ''),
      photoURL: typeof parsed.photoURL === 'string' && parsed.photoURL.startsWith('https://')
        ? parsed.photoURL
        : '',
      hasDriveScope: Boolean(parsed.hasDriveScope),
    };
  } catch {
    return null;
  }
}

function saveUserSession(user) {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(user));
  } catch {
    // Ignore
  }
}

export function clearUserSession() {
  clearAccessToken();
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore
  }
}

export function hasGoogleClientConfigured() {
  return isValidGoogleClientId(getGoogleClientId());
}

function waitForGoogleGsi(timeoutMs = 7000) {
  if (globalThis.google?.accounts?.oauth2) {
    return Promise.resolve(globalThis.google);
  }
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const timer = setInterval(() => {
      if (globalThis.google?.accounts?.oauth2) {
        clearInterval(timer);
        resolve(globalThis.google);
        return;
      }
      if (Date.now() - start >= timeoutMs) {
        clearInterval(timer);
        const err = new Error('Google Sign-In script could not load. Check your connection or ad-blocker and try again.');
        err.code = 'gsi-load-failed';
        reject(err);
      }
    }, 100);
  });
}

function scopeIncludesDrive(response) {
  try {
    if (globalThis.google?.accounts?.oauth2?.hasGrantedAllScopes) {
      return globalThis.google.accounts.oauth2.hasGrantedAllScopes(response, DRIVE_APP_DATA_SCOPE);
    }
  } catch {
    // Fallback to string inspection below
  }
  return String(response?.scope || '').includes(DRIVE_APP_DATA_SCOPE);
}

async function fetchGoogleUserProfile(accessToken) {
  const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    const err = new Error('Could not read your Google profile.');
    err.code = res.status === 401 ? 'unauthorized' : 'profile-failed';
    throw err;
  }
  const data = await res.json();
  if (!data?.sub) {
    const err = new Error('Invalid Google account response.');
    err.code = 'profile-failed';
    throw err;
  }
  return {
    uid: String(data.sub),
    displayName: String(data.name || data.given_name || data.email || 'Google User'),
    email: String(data.email || ''),
    photoURL: typeof data.picture === 'string' && data.picture.startsWith('https://')
      ? data.picture
      : '',
  };
}

/**
 * Opens Google's official OAuth 2.0 popup directly (no Firebase).
 * @param {{ prompt?: 'select_account' | 'consent' | '' , loginHint?: string }} options
 * @returns {Promise<{ user: object, accessToken: string, hasDriveScope: boolean }>}
 */
export async function signInWithGoogleOAuth(options = {}) {
  const clientId = getGoogleClientId();
  if (!isValidGoogleClientId(clientId)) {
    const err = new Error('Google OAuth Client ID is not configured yet.');
    err.code = 'missing-client-id';
    throw err;
  }

  const googleObj = await waitForGoogleGsi();

  const tokenResponse = await new Promise((resolve, reject) => {
    const client = googleObj.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: GOOGLE_OAUTH_SCOPES,
      hint: options.loginHint || undefined,
      callback: (resp) => {
        if (resp?.error) {
          const err = new Error(resp.error_description || resp.error || 'Google Sign-In failed.');
          err.code = resp.error;
          reject(err);
          return;
        }
        resolve(resp);
      },
      error_callback: (errObj) => {
        const type = errObj?.type || 'oauth-error';
        const err = new Error(
          type === 'popup_closed'
            ? 'Google Sign-In window was closed.'
            : type === 'popup_failed_to_open'
              ? 'Browser blocked the Google Sign-In popup. Allow popups for this site and try again.'
              : 'Google Sign-In could not complete.'
        );
        err.code = type;
        reject(err);
      },
    });

    client.requestAccessToken({
      prompt: options.prompt ?? 'select_account',
    });
  });

  const accessToken = tokenResponse.access_token;
  if (!accessToken) {
    const err = new Error('No access token returned by Google.');
    err.code = 'no-token';
    throw err;
  }

  saveTokenInTabSession(accessToken, tokenResponse.expires_in);
  const hasDriveScope = scopeIncludesDrive(tokenResponse);
  const profile = await fetchGoogleUserProfile(accessToken);
  const user = { ...profile, hasDriveScope };
  saveUserSession(user);

  return { user, accessToken, hasDriveScope };
}

export async function signOutGoogleOAuth() {
  const token = getActiveAccessToken();
  clearUserSession();
  if (token && globalThis.google?.accounts?.oauth2?.revoke) {
    await new Promise((resolve) => {
      try {
        globalThis.google.accounts.oauth2.revoke(token, () => resolve());
      } catch {
        resolve();
      }
    });
  }
}
