// Antrenör girişini hızlandırır: son gelen bilgiler cihazda PIN ile şifreli tutulur.
// Aktivasyon kodları saklanmaz.
const KEY = 'yt_coach_cache_v1';
const enc = new TextEncoder();

const b64 = bytes => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
const unb64 = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));

async function keyFor_(pin, salt) {
  const base = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 200000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export async function saveCoachCache(pin, data) {
  try {
    const clean = { ...data, athletes: (data.athletes || []).map(({ activationCode, ...rest }) => rest) };
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const sealed = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyFor_(pin, salt), enc.encode(JSON.stringify(clean)));
    localStorage.setItem(KEY, JSON.stringify({ s: b64(salt), i: b64(iv), d: b64(new Uint8Array(sealed)) }));
  } catch (_) {}
}

// PIN yanlışsa ya da kayıt yoksa null döner
export async function openCoachCache(pin) {
  try {
    const box = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!box) return null;
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.i) }, await keyFor_(pin, unb64(box.s)), unb64(box.d));
    return JSON.parse(new TextDecoder().decode(plain));
  } catch (_) {
    return null;
  }
}

export function clearCoachCache() {
  try { localStorage.removeItem(KEY); } catch (_) {}
}
