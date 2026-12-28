// Free Google OAuth 2.0 configuration (NO Firebase required).
//
// How to get your FREE Google Client ID (2 minutes, no billing/card required):
// 1. Go to https://console.cloud.google.com/ -> create or select a project.
// 2. Enable "Google Drive API" (optional — enables free cross-device cloud sync via hidden appDataFolder).
// 3. Configure OAuth consent screen (External -> fill app name "abhi." + your email).
// 4. Credentials -> Create Credentials -> OAuth client ID -> Application type: "Web application".
// 5. Under "Authorized JavaScript origins", add:
//      https://<your-github-username>.github.io
//      http://localhost:8080   (for local testing)
// 6. Paste the generated Client ID below (looks like 123456789-abc.apps.googleusercontent.com).

export const DEFAULT_GOOGLE_CLIENT_ID = '';

export const CLIENT_ID_STORAGE_KEY = 'abhi_google_client_id_override_v1';

// Non-sensitive Google scopes only:
// - openid, email, profile: user identity for Google Sign-In
// - drive.appdata: private hidden app folder in the user's own Google Drive for free cross-device sync
export const GOOGLE_OAUTH_SCOPES = [
  'openid',
  'email',
  'profile',
  'https://www.googleapis.com/auth/drive.appdata',
].join(' ');

export const DRIVE_APP_DATA_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';

export function getGoogleClientId() {
  try {
    const override = (localStorage.getItem(CLIENT_ID_STORAGE_KEY) || '').trim();
    if (override) return override;
  } catch {
    // Ignore storage access errors
  }
  return (DEFAULT_GOOGLE_CLIENT_ID || '').trim();
}

export function isValidGoogleClientId(clientId) {
  const clean = (clientId || '').trim();
  return clean.endsWith('.apps.googleusercontent.com') && !clean.includes('YOUR_');
}

export function saveClientIdOverride(clientId) {
  const clean = (clientId || '').trim();
  if (clean) {
    localStorage.setItem(CLIENT_ID_STORAGE_KEY, clean);
  } else {
    localStorage.removeItem(CLIENT_ID_STORAGE_KEY);
  }
}
