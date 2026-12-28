// Serverless shareable resume links — 100% free, zero Firebase, zero backend required.
// Encodes a compressed snapshot right inside the URL hash (#share=z1.<base64url>),
// which never hits server URI length limits and works on GitHub Pages forever.

function bytesToBase64Url(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function compressDeflateRaw(bytes) {
  if (typeof CompressionStream === 'undefined') return null;
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  const buf = await new Response(stream).arrayBuffer();
  return new Uint8Array(buf);
}

async function decompressDeflateRaw(bytes) {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('This browser does not support compressed share links.');
  }
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  const buf = await new Response(stream).arrayBuffer();
  return new Uint8Array(buf);
}

export function extractShareTokenFromLocation() {
  const hash = location.hash || '';
  if (hash.startsWith('#')) {
    const hashParams = new URLSearchParams(hash.slice(1));
    const fromHash = hashParams.get('share');
    if (fromHash) return fromHash;
  }
  const searchParams = new URLSearchParams(location.search || '');
  const fromQuery = searchParams.get('share');
  if (fromQuery) return fromQuery;
  return null;
}

export async function encodeResumeShareToken(cleanSnapshot) {
  const enc = new TextEncoder();
  const rawBytes = enc.encode(JSON.stringify(cleanSnapshot));
  try {
    const compressed = await compressDeflateRaw(rawBytes);
    if (compressed && compressed.length < rawBytes.length) {
      return `z1.${bytesToBase64Url(compressed)}`;
    }
  } catch {
    // Fallback to uncompressed encoding below
  }
  return `j1.${bytesToBase64Url(rawBytes)}`;
}

export function buildShareUrlFromToken(token) {
  const base = `${location.origin}${location.pathname}`;
  return `${base}#share=${encodeURIComponent(token)}`;
}

export async function decodeResumeShareToken(token) {
  const raw = String(token || '').trim();
  if (!raw) throw new Error('Share link is empty.');

  if (raw.startsWith('z1.')) {
    const compressed = base64UrlToBytes(raw.slice(3));
    const inflated = await decompressDeflateRaw(compressed);
    const json = new TextDecoder().decode(inflated);
    return JSON.parse(json);
  }

  if (raw.startsWith('j1.')) {
    const bytes = base64UrlToBytes(raw.slice(3));
    const json = new TextDecoder().decode(bytes);
    return JSON.parse(json);
  }

  // Helpful message if someone opens an old Firebase share link (?share=sh_xxx)
  if (/^sh_[a-zA-Z0-9_-]+$/.test(raw)) {
    throw new Error('This is a legacy Firebase share link from the previous version. Ask the sender for an updated abhi. link.');
  }

  throw new Error('This share link is invalid or incomplete.');
}
