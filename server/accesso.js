// Ogni richiesta deve avere una sessione valida, anche da questo PC: dietro un tunnel tutto sembra arrivare da 127.0.0.1.
import { WIN } from './casa.js'; import { autorita, firmato } from './windows/certificati.js';
import { Tr } from './lingua.js';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import { cfg, salva, gettoneLocale, CASA } from './config.js';
import { emetti } from './bus.js';
const F = path.join(CASA, 'sessioni.json'), DURATA = 30 * 864e5, imp = t => crypto.createHash('sha256').update(t).digest('hex');
let sess = {}; try { sess = JSON.parse(fs.readFileSync(F, 'utf8')); } catch {}
const scrivi = () => { for (const k in sess) if (sess[k].fine < Date.now()) delete sess[k]; fs.writeFileSync(F, JSON.stringify(sess), { mode: 0o600 }); };
const pari = (a, b) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const crea = (locale, da) => { const t = crypto.randomBytes(32).toString('base64url'); sess[imp(t)] = { fine: Date.now() + DURATA, locale, da, dal: Date.now() }; scrivi(); return t; };
const doppio = ip => String(ip || '').replace(/^::ffff:/, ''), num = ip => ip.split('.').reduce((a, b) => a * 256 + +b, 0), V4 = /^\d+(\.\d+){3}$/, PRIVATO = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/;
/** "In casa" = stessa sottorete privata di una scheda di rete vera: restano fuori VPN, container, indirizzi pubblici e reti con più di mille posti, che non sono di casa. */
export const inCasa = (ip, reti = os.networkInterfaces()) => { ip = doppio(ip); return V4.test(ip) && PRIVATO.test(ip) && Object.entries(reti).some(([n, l]) => /^(en|eth|wl)/.test(n) && l.some(i => i.family === 'IPv4' && !i.internal && PRIVATO.test(i.address) && num(i.netmask) >= num('255.255.252.0') && (num(i.address) & num(i.netmask)) === (num(ip) & num(i.netmask)))); };
// Un sito malevolo può far puntare un suo nome al PC: per questo si accettano solo l'indirizzo numerico e il nome del PC.
const ospite = req => { const h = String(req.headers.host || '').replace(/:\d+$/, '').toLowerCase(), n = os.hostname().toLowerCase(); return V4.test(h) || h === n || h === n + '.local'; };
const visti = new Map(); export const visitatori = () => [...visti].map(([ip, t]) => ({ ip, visto: t }));
function aperto(req) {
  const ip = doppio(req.socket.remoteAddress); if (!cfg.remoto.aperto || !req.socket.encrypted || req.headers['x-forwarded-for'] || !ospite(req) || cfg.remoto.bloccati.includes(ip) || !inCasa(ip)) return null;
  visti.set(ip, Date.now()); if (!cfg.remoto.conosciuti.includes(ip)) { cfg.remoto.conosciuti = [...cfg.remoto.conosciuti, ip].slice(-60); salva(); emetti('dispositivo', { ip, qui: indirizzi().some(i => i.ip === ip) }); }
  return { locale: false, aperta: true, da: ip };
}
export const chi = req => { const t = (req.headers.cookie || '').match(/(?:^|;\s*)friday=([\w-]+)/)?.[1]; const s = t && sess[imp(t)]; return s && s.fine > Date.now() ? s : aperto(req); };
export const cookie = (t, tls) => `friday=${t}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${DURATA / 1000}${tls ? '; Secure' : ''}`;
export const esci = req => { const t = (req.headers.cookie || '').match(/(?:^|;\s*)friday=([\w-]+)/)?.[1]; if (t) { delete sess[imp(t)]; scrivi(); } };
export const espelliRemoti = () => { for (const k in sess) if (!sess[k].locale) delete sess[k]; scrivi(); };
export const remoti = () => Object.values(sess).filter(s => !s.locale && s.fine > Date.now()).map(s => ({ da: s.da, dal: s.dal }));
export const entraLocale = (g, da) => typeof g === 'string' && pari(imp(g), imp(gettoneLocale)) ? crea(true, da) : null;

const errori = new Map();
export async function entra(password, ip) {
  const e = errori.get(ip) || { n: 0, fino: 0 }; if (e.fino > Date.now()) throw new Error(Tr('Troppi tentativi: riprova tra qualche minuto'));
  if (!cfg.remoto.password) throw new Error(Tr('Accesso con password non attivo: impostalo dall\'app sul PC'));
  const [sale, h] = cfg.remoto.password.split(':'), k = await new Promise((ok, no) => crypto.scrypt(String(password), Buffer.from(sale, 'hex'), 64, { N: 32768, maxmem: 128 << 20 }, (x, y) => x ? no(x) : ok(y)));
  if (pari(k.toString('hex'), h)) { errori.delete(ip); return crea(false, ip); }
  if (++e.n >= 5) { e.fino = Date.now() + 15 * 60e3; e.n = 0; } errori.set(ip, e); if (errori.size > 5000) errori.clear(); return null;
}
export function impostaPassword(p) {
  if (!p) { cfg.remoto.password = null; if (!cfg.remoto.aperto) cfg.remoto.rete = false; } else { if (p.length < 10) throw new Error(Tr('Servono almeno 10 caratteri')); const s = crypto.randomBytes(16); cfg.remoto.password = s.toString('hex') + ':' + crypto.scryptSync(p, s, 64, { N: 32768, maxmem: 128 << 20 }).toString('hex'); }
  salva(); espelliRemoti();
}
export const indirizzi = () => Object.entries(os.networkInterfaces()).flatMap(([n, l]) => l.filter(i => i.family === 'IPv4' && !i.internal && !/^(virbr|docker|br-|veth)/.test(n)).map(i => ({ rete: n, ip: i.address })));
/**
 * Il PC fa da piccola autorità e firma il proprio certificato: installandola sul telefono spariscono gli avvisi e funzionano app e notifiche.
 * Può garantire solo indirizzi privati e il nome di questo PC, quindi non serve a imitare altri siti neppure se qualcuno la rubasse.
 */
export function certificato() {
  const d = path.join(CASA, 'tls'), F = n => path.join(d, n), ssl = a => execFileSync('openssl', a, { stdio: 'ignore' }), nome = os.hostname().toLowerCase().replace(/[^a-z0-9.-]/g, '') || 'pc', ip = [...new Set(indirizzi().map(i => i.ip).filter(i => PRIVATO.test(i)))].sort(), voluti = JSON.stringify([nome, ip]);
  fs.mkdirSync(d, { recursive: true, mode: 0o700 }); const EC = ['-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:prime256v1', '-nodes'];
  const scrive = (n, t) => fs.writeFileSync(F(n), t, { mode: 0o600 }), senza = WIN; if (senza && !fs.existsSync(F('ca.pem'))) { const a = autorita(nome); scrive('ca-chiave.pem', a.chiave); scrive('ca.pem', a.cert); fs.rmSync(F('nomi.json'), { force: true }); }
  if (!fs.existsSync(F('ca.pem'))) { ssl(['req', '-x509', ...EC, '-days', '3650', '-keyout', F('ca-chiave.pem'), '-out', F('ca.pem'), '-subj', '/CN=OpenFriday di ' + nome, '-addext', 'basicConstraints=critical,CA:TRUE,pathlen:0', '-addext', 'keyUsage=critical,keyCertSign,cRLSign', '-addext', `nameConstraints=critical,permitted;IP:10.0.0.0/255.0.0.0,permitted;IP:172.16.0.0/255.240.0.0,permitted;IP:192.168.0.0/255.255.0.0,permitted;IP:169.254.0.0/255.255.0.0,permitted;DNS:${nome}`]); fs.chmodSync(F('ca-chiave.pem'), 0o600); fs.rmSync(F('nomi.json'), { force: true }); }
  let ora = ''; try { ora = fs.readFileSync(F('nomi.json'), 'utf8'); if (new Date(new crypto.X509Certificate(fs.readFileSync(F('cert.pem'))).validTo) < Date.now() + 30 * 864e5) ora = ''; } catch {}
  if (ora !== voluti && senza) { const c = firmato(nome, ip, { cert: fs.readFileSync(F('ca.pem'), 'utf8'), chiave: fs.readFileSync(F('ca-chiave.pem'), 'utf8') }); scrive('chiave.pem', c.chiave); scrive('cert.pem', c.cert); fs.writeFileSync(F('nomi.json'), voluti); }
  else if (ora !== voluti) {
    fs.writeFileSync(F('est.cnf'), `basicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature\nextendedKeyUsage=serverAuth\nsubjectAltName=${[`DNS:${nome}`, ...ip.map(i => 'IP:' + i)].join(',')}\n`);
    ssl(['req', '-new', ...EC, '-keyout', F('chiave.pem'), '-out', F('richiesta.pem'), '-subj', '/CN=' + nome]); ssl(['x509', '-req', '-in', F('richiesta.pem'), '-CA', F('ca.pem'), '-CAkey', F('ca-chiave.pem'), '-set_serial', '0x' + crypto.randomBytes(15).toString('hex').replace(/^./, '1'), '-days', '800', '-extfile', F('est.cnf'), '-out', F('cert.pem')]);
    fs.chmodSync(F('chiave.pem'), 0o600); for (const f of ['est.cnf', 'richiesta.pem']) fs.rmSync(F(f)); fs.writeFileSync(F('nomi.json'), voluti);
  }
  const L = n => fs.readFileSync(F(n)); return { key: L('chiave.pem'), cert: Buffer.concat([L('cert.pem'), L('ca.pem')]), ca: L('ca.pem'), nomi: voluti, impronta: new crypto.X509Certificate(L('ca.pem')).fingerprint256 };
}
