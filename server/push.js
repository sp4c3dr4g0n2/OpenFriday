// Notifiche sul telefono anche ad app chiusa (Web Push). Il contenuto è cifrato: chi lo consegna non può leggerlo.
import { Tr } from './lingua.js';
import crypto from 'node:crypto'; import fs from 'node:fs'; import path from 'node:path'; import { CASA } from './config.js';
const F = path.join(CASA, 'push.json'), b64 = b => Buffer.from(b).toString('base64url'); let d; try { d = JSON.parse(fs.readFileSync(F, 'utf8')); } catch {}
const scrivi = () => fs.writeFileSync(F, JSON.stringify(d), { mode: 0o600 });
const chiavi = () => { if (!d) { const { privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' }); d = { jwk: privateKey.export({ format: 'jwk' }), iscritti: [] }; scrivi(); } return d; };
export const chiavePubblica = () => { const { x, y } = chiavi().jwk; return b64(Buffer.concat([Buffer.from([4]), Buffer.from(x, 'base64url'), Buffer.from(y, 'base64url')])); };
// Solo i servizi di notifica dei browser: un indirizzo qualunque farebbe chiamare al PC siti scelti da altri.
const SERVIZI = /^(fcm\.googleapis\.com|([\w-]+\.)*push\.services\.mozilla\.com|([\w-]+\.)*push\.apple\.com|([\w-]+\.)*notify\.windows\.com)$/;
export function iscrivi({ endpoint, keys }) { const u = new URL(endpoint); if (u.protocol !== 'https:' || !SERVIZI.test(u.hostname) && u.origin !== process.env.OPENFRIDAY_PUSH_PROVA) throw new Error(Tr('Servizio di notifica non riconosciuto')); if (Buffer.from(keys?.p256dh || '', 'base64url').length !== 65 || Buffer.from(keys?.auth || '', 'base64url').length !== 16) throw new Error(Tr('Iscrizione non valida')); chiavi(); d.iscritti = [...d.iscritti.filter(x => x.endpoint !== endpoint), { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } }].slice(-12); scrivi(); return true; }
export const togli = endpoint => { if (d) { d.iscritti = d.iscritti.filter(x => x.endpoint !== endpoint); scrivi(); } return true; }; export const quanti = () => d?.iscritti.length || 0;
/** RFC 8291 con aes128gcm (RFC 8188), un solo blocco. */
export function cifra(testo, { p256dh, auth }, { chiave, sale = crypto.randomBytes(16) } = {}) {
  const e = crypto.createECDH('prime256v1'); chiave ? e.setPrivateKey(chiave) : e.generateKeys(); const loro = Buffer.from(p256dh, 'base64url'), mia = e.getPublicKey(), H = (s, k, i, n) => Buffer.from(crypto.hkdfSync('sha256', k, s, i, n));
  const ikm = H(Buffer.from(auth, 'base64url'), e.computeSecret(loro), Buffer.concat([Buffer.from('WebPush: info\0'), loro, mia]), 32), c = crypto.createCipheriv('aes-128-gcm', H(sale, ikm, Buffer.from('Content-Encoding: aes128gcm\0'), 16), H(sale, ikm, Buffer.from('Content-Encoding: nonce\0'), 12));
  const corpo = Buffer.concat([c.update(Buffer.concat([Buffer.from(testo), Buffer.from([2])])), c.final(), c.getAuthTag()]), t = Buffer.alloc(5); t.writeUInt32BE(4096); t[4] = 65; return Buffer.concat([sale, t, mia, corpo]);
}
const gettone = aud => { const c = `${b64('{"typ":"JWT","alg":"ES256"}')}.${b64(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'https://localhost/openfriday' }))}`; return `${c}.${b64(crypto.sign('sha256', Buffer.from(c), { key: crypto.createPrivateKey({ key: chiavi().jwk, format: 'jwk' }), dsaEncoding: 'ieee-p1363' }))}`; };
export async function manda({ titolo, testo = '', apri = '', tipo, id, ttl = 3600 }) {
  if (!d?.iscritti.length) return 0; let n = 0; const m = JSON.stringify({ titolo: String(titolo).slice(0, 120), testo: String(testo).replace(/[*#`]/g, '').slice(0, 600), apri, tipo, id });
  await Promise.all(d.iscritti.map(async s => { try { const r = await fetch(s.endpoint, { method: 'POST', headers: { ttl: String(ttl), urgency: 'high', 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', authorization: `vapid t=${gettone(new URL(s.endpoint).origin)}, k=${chiavePubblica()}` }, body: cifra(m, s.keys), signal: AbortSignal.timeout(10000), redirect: 'error' }); if (r.ok) n++; else if ([404, 410].includes(r.status)) togli(s.endpoint); } catch {} })); return n;
}
