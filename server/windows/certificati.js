// Certificati senza openssl, che su Windows non c'è: la piccola autorità del PC e il certificato che firma, scritti campo per campo (DER, RFC 5280).
import crypto from 'node:crypto';
const lungo = n => n < 128 ? Buffer.from([n]) : (b => Buffer.concat([Buffer.from([0x80 | b.length]), b]))(Buffer.from(n.toString(16).padStart(n > 0xffff ? 6 : n > 0xff ? 4 : 2, '0'), 'hex'));
const T = (tag, ...c) => { const b = Buffer.concat(c); return Buffer.concat([Buffer.from([tag]), lungo(b.length), b]); }, seq = (...c) => T(0x30, ...c), oid = s => { const [a, b, ...r] = s.split('.').map(Number), o = [a * 40 + b]; for (const v of r) { const l = [v & 127]; for (let k = v >> 7; k; k >>= 7) l.unshift(k & 127 | 128); o.push(...l); } return T(6, Buffer.from(o)); };
const int = b => T(2, b[0] & 128 ? Buffer.concat([Buffer.from([0]), b]) : b), bit = (b, vuoti = 0) => T(3, Buffer.from([vuoti]), b), si = T(1, Buffer.from([255])), nome = cn => seq(T(0x31, seq(oid('2.5.4.3'), T(12, Buffer.from(cn))))), data = d => { const s = d.toISOString().replace(/[-:T]/g, '').slice(0, 14) + 'Z'; return d.getUTCFullYear() < 2050 ? T(0x17, Buffer.from(s.slice(2))) : T(0x18, Buffer.from(s)); };
const est = (o, valore, critica) => seq(oid(o), ...(critica ? [si] : []), T(4, valore)), ECDSA = seq(oid('1.2.840.10045.4.3.2')), ip = s => Buffer.from(s.split('.').map(Number)), impronta = spki => crypto.createHash('sha1').update(crypto.createPublicKey({ key: spki, format: 'der', type: 'spki' }).export({ format: 'der', type: 'spki' }).subarray(-65)).digest();
const pem = (t, b) => `-----BEGIN ${t}-----\n${b.toString('base64').match(/.{1,64}/g).join('\n')}\n-----END ${t}-----\n`;
function emetti({ cn, da, chi, chiaveCa, spkiCa, giorni, estensioni }) {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' }), spki = publicKey.export({ format: 'der', type: 'spki' }), n = crypto.randomBytes(16); n[0] = n[0] & 0x7f | 0x10; const ora = new Date(Date.now() - 36e5); ora.setMilliseconds(0);
  const tbs = seq(T(0xa0, int(Buffer.from([2]))), int(n), ECDSA, nome(chi || cn), seq(data(ora), data(new Date(+ora + giorni * 864e5))), nome(cn), spki, T(0xa3, seq(...estensioni, est('2.5.29.14', T(4, impronta(spki))), est('2.5.29.35', seq(T(0x80, impronta(spkiCa || spki)))))));
  return { cert: pem('CERTIFICATE', seq(tbs, ECDSA, bit(crypto.sign('sha256', tbs, chiaveCa || privateKey)))), chiave: privateKey.export({ format: 'pem', type: 'pkcs8' }) };
}
/** L'autorità: vale dieci anni e può garantire solo indirizzi privati e il nome di questo PC. */
export function autorita(pc) {
  const reti = [['10.0.0.0', '255.0.0.0'], ['172.16.0.0', '255.240.0.0'], ['192.168.0.0', '255.255.0.0'], ['169.254.0.0', '255.255.0.0']].map(([a, m]) => seq(T(0x87, ip(a), ip(m)))), nomi = seq(T(0x82, Buffer.from(pc)));
  return emetti({ cn: 'OpenFriday di ' + pc, giorni: 3650, estensioni: [est('2.5.29.19', seq(si, int(Buffer.from([0]))), true), est('2.5.29.15', bit(Buffer.from([0x06]), 1), true), est('2.5.29.30', seq(T(0xa0, ...reti, nomi)), true)] });
}
export function firmato(pc, indirizzi, ca) {
  const x = new crypto.X509Certificate(ca.cert), chi = x.subject.replace(/^CN=/, '');
  return emetti({ cn: pc, chi, chiaveCa: crypto.createPrivateKey(ca.chiave), spkiCa: x.publicKey.export({ format: 'der', type: 'spki' }), giorni: 800, estensioni: [est('2.5.29.19', seq(), true), est('2.5.29.15', bit(Buffer.from([0x80]), 7), true), est('2.5.29.37', seq(oid('1.3.6.1.5.5.7.3.1'))), est('2.5.29.17', seq(T(0x82, Buffer.from(pc)), ...indirizzi.map(i => T(0x87, ip(i)))))] });
}
