// Free cross-device cloud sync using the signed-in user's hidden Google Drive appDataFolder.
// Zero Firebase, zero external database, zero monthly bills.
// Note: Only pass Authorization: Bearer <token> — never mix an API key query param with Bearer auth.

const SYNC_FILENAME = 'abhi_resumes_v1.json';
const DRIVE_FILES_API = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3/files';
const TOMBSTONE_TTL_MS = 90 * 24 * 60 * 60 * 1000;
const MAX_TOMBSTONES = 200;

export function pruneDeletedMap(deletedMap = {}) {
  const cutoff = Date.now() - TOMBSTONE_TTL_MS;
  const entries = Object.entries(deletedMap)
    .filter(([, ts]) => Number(ts) > cutoff)
    .sort((a, b) => Number(b[1]) - Number(a[1]))
    .slice(0, MAX_TOMBSTONES);
  return Object.fromEntries(entries);
}

/**
 * Merges local and remote resume arrays using updatedAtMs and deletion tombstones.
 */
export function mergeResumeCollections(localResumes, localDeleted, remoteResumes, remoteDeleted) {
  const deletedMap = pruneDeletedMap({ ...(localDeleted || {}), ...(remoteDeleted || {}) });
  // Keep whichever tombstone timestamp is newer for each ID
  for (const id of Object.keys({ ...(localDeleted || {}), ...(remoteDeleted || {}) })) {
    const a = Number(localDeleted?.[id] || 0);
    const b = Number(remoteDeleted?.[id] || 0);
    const best = Math.max(a, b);
    if (best > 0) deletedMap[id] = best;
  }

  const byId = new Map();
  const consider = (item) => {
    if (!item || !item.id) return;
    const itemTs = Number(item.updatedAtMs || 0);
    const delTs = Number(deletedMap[item.id] || 0);
    if (delTs >= itemTs) return; // Deleted more recently than last edit
    const prev = byId.get(item.id);
    if (!prev || itemTs >= Number(prev.updatedAtMs || 0)) {
      byId.set(item.id, item);
    }
  };

  for (const r of (Array.isArray(localResumes) ? localResumes : [])) consider(r);
  for (const r of (Array.isArray(remoteResumes) ? remoteResumes : [])) consider(r);

  const merged = Array.from(byId.values()).sort(
    (a, b) => Number(b.updatedAtMs || 0) - Number(a.updatedAtMs || 0)
  );
  return { resumes: merged, deletedIds: pruneDeletedMap(deletedMap) };
}

function classifyDriveError(status, bodyText = '') {
  const err = new Error('Google Drive sync failed.');
  err.status = status;
  if (status === 401) {
    err.code = 'token-expired';
    err.message = 'Google session expired — reconnect to resume cloud sync.';
  } else if (status === 403) {
    if (/accessNotConfigured|has not been used in project|is disabled/i.test(bodyText)) {
      err.code = 'drive-api-disabled';
      err.message = 'Enable the free Google Drive API in Google Cloud Console to turn on cross-device sync.';
    } else if (/insufficientPermissions|insufficient authentication scopes/i.test(bodyText)) {
      err.code = 'missing-drive-scope';
      err.message = 'Grant Google Drive app-data access when signing in to enable cloud sync.';
    } else {
      err.code = 'drive-forbidden';
      err.message = 'Google Drive sync permission denied. Saving locally in this browser.';
    }
  } else if (status === 404) {
    err.code = 'file-not-found';
    err.message = 'Sync file not found.';
  } else {
    err.code = 'drive-error';
    err.message = `Google Drive sync error (HTTP ${status}).`;
  }
  return err;
}

export async function findDriveSyncFile(accessToken) {
  const q = encodeURIComponent(`name='${SYNC_FILENAME}' and trashed=false`);
  const url = `${DRIVE_FILES_API}?spaces=appDataFolder&q=${q}&fields=files(id,name,modifiedTime)&pageSize=5&orderBy=modifiedTime%20desc`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw classifyDriveError(res.status, await res.text().catch(() => ''));
  }
  const data = await res.json();
  return data?.files?.[0]?.id || null;
}

export async function downloadDriveEnvelope(accessToken, fileId) {
  const url = `${DRIVE_FILES_API}/${encodeURIComponent(fileId)}?alt=media`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw classifyDriveError(res.status, await res.text().catch(() => ''));
  }
  const parsed = await res.json();
  return {
    resumes: Array.isArray(parsed?.resumes) ? parsed.resumes : [],
    deletedIds: parsed?.deletedIds && typeof parsed.deletedIds === 'object' ? parsed.deletedIds : {},
    updatedAtMs: Number(parsed?.updatedAtMs || 0),
  };
}

export async function uploadDriveEnvelope(accessToken, envelope, existingFileId = null) {
  const payload = JSON.stringify({
    version: 1,
    updatedAtMs: Date.now(),
    resumes: Array.isArray(envelope.resumes) ? envelope.resumes : [],
    deletedIds: pruneDeletedMap(envelope.deletedIds || {}),
  });

  if (existingFileId) {
    const url = `${DRIVE_UPLOAD_API}/${encodeURIComponent(existingFileId)}?uploadType=media`;
    const res = await fetch(url, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
      },
      body: payload,
    });
    if (!res.ok) {
      throw classifyDriveError(res.status, await res.text().catch(() => ''));
    }
    const data = await res.json().catch(() => ({}));
    return data.id || existingFileId;
  }

  // Create new file in hidden appDataFolder via multipart FormData
  // Do NOT set Content-Type manually so browser injects multipart boundary.
  const metadata = {
    name: SYNC_FILENAME,
    parents: ['appDataFolder'],
    mimeType: 'application/json',
  };
  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', new Blob([payload], { type: 'application/json' }));

  const res = await fetch(`${DRIVE_UPLOAD_API}?uploadType=multipart`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
    body: form,
  });
  if (!res.ok) {
    throw classifyDriveError(res.status, await res.text().catch(() => ''));
  }
  const data = await res.json();
  return data.id || null;
}

export async function pullAndMergeFromDrive(accessToken, localResumes, localDeleted) {
  const fileId = await findDriveSyncFile(accessToken);
  if (!fileId) {
    // Initialize the Drive sync file if local resumes already exist
    if (localResumes.length > 0) {
      const createdId = await uploadDriveEnvelope(accessToken, {
        resumes: localResumes,
        deletedIds: localDeleted,
      }, null);
      return { fileId: createdId, resumes: localResumes, deletedIds: pruneDeletedMap(localDeleted), pushed: true };
    }
    return { fileId: null, resumes: localResumes, deletedIds: pruneDeletedMap(localDeleted), pushed: false };
  }

  const remote = await downloadDriveEnvelope(accessToken, fileId);
  const merged = mergeResumeCollections(localResumes, localDeleted, remote.resumes, remote.deletedIds);
  const localChanged = JSON.stringify(merged.resumes) !== JSON.stringify(remote.resumes)
    || JSON.stringify(merged.deletedIds) !== JSON.stringify(pruneDeletedMap(remote.deletedIds));

  if (localChanged) {
    await uploadDriveEnvelope(accessToken, merged, fileId);
  }
  return { fileId, resumes: merged.resumes, deletedIds: merged.deletedIds, pushed: localChanged };
}
