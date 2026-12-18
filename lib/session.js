// Signed-cookie session using Web Crypto (works in middleware and API routes).
const enc = new TextEncoder();

function secret() {
  return process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD || 'dev-only-secret';
}

async function sign(data) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret()), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(data));
  let s = '';
  new Uint8Array(sig).forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

export function safeCompare(a, b) {
  return safeEqual(String(a ?? ''), String(b ?? ''));
}

export async function createSession(email) {
  const payload = btoa(JSON.stringify({ e: email, exp: Date.now() + 7 * 24 * 3600 * 1000 }));
  return `${payload}.${await sign(payload)}`;
}

export async function verifySession(token) {
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  if (!safeEqual(sig, await sign(payload))) return null;
  try {
    const data = JSON.parse(atob(payload));
    if (!data.exp || data.exp < Date.now()) return null;
    return data;
  } catch {
    return null;
  }
}
