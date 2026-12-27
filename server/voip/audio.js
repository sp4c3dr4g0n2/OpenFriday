// L'audio di una telefonata: pacchetti RTP cifrati (SRTP), Opus se l'altro lo capisce, altrimenti il G.711 delle linee normali.
// Dentro il programma la voce entra a 24 kHz (Gemini) ed esce a 16 kHz, 16 bit, un canale.
import dgram from 'node:dgram';
import crypto from 'node:crypto';
import { EventEmitter } from 'node:events';
import { createRequire } from 'node:module';
const PASSO = 20, CIFRA = 'AES_CM_128_HMAC_SHA1_80', caso = n => crypto.randomBytes(n);

/* ---------- SRTP, RFC 3711 ---------- */
const ctr = (k, iv, d) => { const c = crypto.createCipheriv('aes-128-ctr', k, iv); return Buffer.concat([c.update(d), c.final()]); };
/** Dalla chiave scambiata nella segnalazione si ricavano quelle che si usano davvero: cifra, autentica, sale. */
export function derivate(maestra, sale) { const una = (e, n) => { const iv = Buffer.alloc(16); sale.copy(iv); iv[7] ^= e; return ctr(maestra, iv, Buffer.alloc(n)); }; return { cifra: una(0, 16), firma: una(1, 20), sale: una(2, 14) }; }
export class Srtp {
  constructor(chiave) { const b = Buffer.from(chiave, 'base64'); if (b.length !== 30) throw new Error('chiave SRTP non valida'); Object.assign(this, derivate(b.subarray(0, 16), b.subarray(16))); this.flussi = new Map(); this.giri = 0; this.dubbio = false; }
  /** I conti sono di ogni flusso: un telefono che ne apre uno nuovo a metà chiamata (attesa, cambio di rete, cuffie) riparte da capo con la stessa chiave. */
  flusso(ssrc) { return this.flussi.get(ssrc) || { giri: 0, ultimo: null }; }
  tieni(ssrc, f) { if (!this.flussi.has(ssrc) && this.flussi.size > 15) this.flussi.delete(this.flussi.keys().next().value); this.flussi.set(ssrc, f); this.giri = f.giri; }
  iv(ssrc, indice) { const iv = Buffer.alloc(16); this.sale.copy(iv); const x = Buffer.alloc(16); x.writeUInt32BE(ssrc, 4); x.writeUIntBE(Math.floor(indice / 65536), 8, 4); x.writeUInt16BE(indice % 65536, 12); for (let i = 0; i < 16; i++) iv[i] ^= x[i]; return iv; }
  bollo(p, giri) { const g = Buffer.alloc(4); g.writeUInt32BE(giri); return crypto.createHmac('sha1', this.firma).update(p).update(g).digest().subarray(0, 10); }
  chiudi(p, testa) { const n = p.readUInt16BE(2), ssrc = p.readUInt32BE(8), f = this.flusso(ssrc); if (f.ultimo !== null && n < f.ultimo && f.ultimo - n > 32768) f.giri++; f.ultimo = n; this.tieni(ssrc, f); const c = Buffer.concat([p.subarray(0, testa), ctr(this.cifra, this.iv(ssrc, f.giri * 65536 + n), p.subarray(testa))]); return Buffer.concat([c, this.bollo(c, f.giri)]); }
  /** Un pacchetto manomesso, o di un altro, non passa. */
  apri(p, testa) {
    if (p.length < testa + 10) return null; const n = p.readUInt16BE(2), ssrc = p.readUInt32BE(8), f = this.flusso(ssrc), corpo = p.subarray(0, -10), firma = p.subarray(-10); let g = f.giri; if (f.ultimo !== null) { if (f.ultimo < 32768) { if (n - f.ultimo > 32768) g--; } else if (f.ultimo - 32768 > n) g++; }
    const vera = g => g >= 0 && crypto.timingSafeEqual(this.bollo(corpo, g), firma), daCapo = !vera(g); if (daCapo) { if (!this.dubbio || !g || !vera(g = 0)) return null; } this.dubbio = false; if (daCapo || f.ultimo === null || g > f.giri || g === f.giri && n > f.ultimo) this.tieni(ssrc, { giri: g, ultimo: n });
    return Buffer.concat([corpo.subarray(0, testa), ctr(this.cifra, this.iv(ssrc, g * 65536 + n), corpo.subarray(testa))]);
  }
}

/* ---------- voce compressa ---------- */
const daMu = b => { b = ~b & 255; const e = b >> 4 & 7, m = ((b & 15) << 3) + 132 << e; return b & 128 ? 132 - m : m - 132; }, daA = b => { b ^= 85; const e = b >> 4 & 7; let m = (b & 15) << 4; m = e ? m + 264 << e - 1 : m + 8; return b & 128 ? m : -m; };
const aMu = s => { const n = s < 0 ? 128 : 0; s = Math.min(32635, Math.abs(s)) + 132; const e = 31 - Math.clz32(s) - 7; return ~(n | e << 4 | s >> e + 3 & 15) & 255; }, aA = s => { const n = s >= 0 ? 128 : 0; s = Math.min(32767, s < 0 ? -s - 1 : s); const e = s < 256 ? 0 : 31 - Math.clz32(s) - 7; return (n | e << 4 | s >> (e ? e + 3 : 4) & 15) ^ 85; };
export const g711 = { mu: { da: daMu, a: aMu }, a: { da: daA, a: aA } };
const interi = b => new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~1)));
/** 24 → 8 kHz con la media di tre campioni: toglie gli acuti che a 8 kHz diventerebbero fischi. 8 → 16 kHz per interpolazione. */
const giu3 = x => { const r = new Int16Array(x.length / 3 | 0); for (let i = 0; i < r.length; i++) r[i] = (x[i * 3] + x[i * 3 + 1] + x[i * 3 + 2]) / 3; return r; };
const su2 = (x, prima = 0) => { const r = new Int16Array(x.length * 2); let a = prima; for (let i = 0; i < x.length; i++) { r[i * 2] = (a + x[i]) / 2; r[i * 2 + 1] = a = x[i]; } return r; };
let Opus; const opus = () => Opus ??= createRequire(import.meta.url)('opusscript');
function codec(tipo) {
  if (tipo === 'opus') { const O = opus(), e = new O(24000, 1, O.Application.VOIP), d = new O(16000, 1, O.Application.VOIP); try { e.setBitrate(32000); } catch {} return { scatto: 960, comprimi: p => e.encode(p, 480), espandi: b => Buffer.from(d.decode(b)), chiudi() { e.delete(); d.delete(); } }; }
  const c = g711[tipo === 'pcmu' ? 'mu' : 'a']; let coda = 0; return { scatto: 160, comprimi: p => Buffer.from(Array.from(giu3(interi(p)), x => c.a(x))), espandi(b) { const x = Int16Array.from(b, c.da), y = su2(x, coda); coda = x.at(-1) || 0; return Buffer.from(y.buffer); }, chiudi() {} };
}

/* ---------- ciò che i due capi si dicono sull'audio (SDP) ---------- */
const NOTI = { 'opus/48000': 'opus', 'pcmu/8000': 'pcmu', 'pcma/8000': 'pcma' }, FISSI = { 0: 'pcmu', 8: 'pcma' };
export function leggiSdp(t) {
  let ip, a = null; for (const r of String(t).split(/\r?\n/)) {
    const v = r.slice(2); if (r.startsWith('m=')) { if (a?.audio) break; const [tipo, porta, profilo, ...pt] = v.split(' '); a = { audio: tipo === 'audio' && +porta > 0, porta: +porta, profilo, pt: pt.map(Number), mappa: {}, chiavi: [], verso: 'sendrecv', ip }; continue; }
    if (r.startsWith('c=')) { const x = v.split(' ')[2]?.split('/')[0]; if (a) a.ip = x; else ip = x; continue; } if (!a || !r.startsWith('a=')) continue; let m;
    if ((m = v.match(/^rtpmap:(\d+) ([\w-]+\/\d+)/))) a.mappa[m[1]] = m[2].toLowerCase(); else if ((m = v.match(/^crypto:(\d+) (\S+) inline:([^|\s]+)/))) a.chiavi.push({ n: +m[1], tipo: m[2], chiave: m[3] }); else if (/^(sendrecv|sendonly|recvonly|inactive)$/.test(v)) a.verso = v;
  }
  if (!a?.audio) return null; a.voci = a.pt.map(n => ({ pt: n, tipo: a.mappa[n] ? NOTI[a.mappa[n]] : FISSI[n] })).filter(x => x.tipo); a.sicura = /SAVP/.test(a.profilo); a.chiave = a.chiavi.find(k => k.tipo === CIFRA); return a;
}
const PRIVATO = /^(10\.|127\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|0\.)/;

/** Una linea audio. Eventi: "voce" (PCM 16 kHz ricevuto), "muta" (non arriva niente da un po', ripetuto finché dura), "torna" (arriva di nuovo).
 * Il silenzio non chiude mai la linea: lo decide chi l'ha aperta, dopo aver chiesto all'altro capo se c'è ancora. */
export class Linea extends EventEmitter {
  constructor(ip) { super(); this.ip = ip; this.miaChiave = caso(30).toString('base64'); this.ssrc = caso(4).readUInt32BE(); this.n = caso(2).readUInt16BE() >> 1; this.t = caso(4).readUInt32BE() >>> 1; this.id = Date.now(); this.versione = 0; this.coda = []; this.pronti = Buffer.alloc(0); this.attesa = new Map(); this.finito = false; this.avuti = 0; this.arrivati = 0; this.scarti = { formato: 0, cifra: 0, indirizzo: 0 }; this.colmati = 0; }
  async apri() {
    // RTP vuole una porta pari.
    for (let i = 0; i < 40 && !this.porta; i++) { const s = dgram.createSocket('udp4'), p = 20000 + 2 * crypto.randomInt(20000); await new Promise(r => { s.once('error', () => { s.close(); r(); }); s.bind(p, () => { this.udp = s; this.porta = p; r(); }); }); }
    if (!this.udp) throw new Error('nessuna porta audio libera'); this.udp.removeAllListeners('error'); this.udp.on('error', () => {}); this.udp.on('message', (d, da) => this.arriva(d, da)); return this;
  }
  sdp(voci, sicura, n = 1, profilo = sicura ? 'RTP/SAVP' : 'RTP/AVP') { const pt = voci.map(v => v.pt), R = { opus: 'opus/48000/2', pcmu: 'PCMU/8000', pcma: 'PCMA/8000' }, o = voci.find(v => v.tipo === 'opus');
    return [`v=0`, `o=- ${this.id} ${++this.versione} IN IP4 ${this.ip}`, 's=-', `c=IN IP4 ${this.ip}`, 't=0 0', `m=audio ${this.porta} ${profilo} ${pt.join(' ')}`, ...voci.map(v => `a=rtpmap:${v.pt} ${R[v.tipo]}`), ...(o ? [`a=fmtp:${o.pt} useinbandfec=1;stereo=0;sprop-stereo=0;maxaveragebitrate=32000`] : []), ...(sicura ? [`a=crypto:${n} ${CIFRA} inline:${this.miaChiave}`] : []), 'a=ptime:20', 'a=sendrecv', ''].join('\r\n'); }
  offerta(sicura = true) { this.sicura = sicura; return this.sdp([{ pt: 96, tipo: 'opus' }, { pt: 0, tipo: 'pcmu' }, { pt: 8, tipo: 'pcma' }], sicura); }
  /** L'altro ha risposto alla mia offerta. */
  accetta(testo) { const a = leggiSdp(testo); if (!a?.voci.length) throw new Error('nessun formato audio in comune'); if (this.sicura && !a.chiave) throw new Error('audio non cifrato'); this.stabilisci(a, a.voci[0]); return a; }
  /** L'altro propone: scelgo il formato migliore fra i suoi e rispondo. */
  rispondi(testo) { const a = leggiSdp(testo), v = a && ['opus', 'pcmu', 'pcma'].map(t => a.voci.find(x => x.tipo === t)).find(Boolean); if (!v || a.sicura && !a.chiave) throw new Error('nessun formato audio in comune'); this.sicura = !!a.chiave; this.stabilisci(a, v); return this.sdp([v], this.sicura, a.chiave?.n, a.profilo); }
  /** L'altro chiede com'è fatta la linea senza proporre niente: si ripete ciò che vale già. */
  ripeti() { return this.sdp([this.voce], this.sicura, 1); }
  stabilisci(a, v) {
    // Lo stesso formato e la stessa chiave: è solo un cambio di indirizzo a chiamata in corso, i conti dei pacchetti continuano.
    const uguale = this.voce && this.voce.tipo === v.tipo && this.voce.pt === v.pt && this.suaChiave === a.chiave?.chiave; this.dove = { ip: a.ip, porta: a.porta }; this.fissato = null; this.inPausa = /^(sendonly|inactive)$/.test(a.verso); this.altri = new Map(Object.entries(a.mappa).map(([k, t]) => [+k, NOTI[t]])); if (uguale) { if (this.dentro) this.dentro.dubbio = true; return; }
    this.cod?.chiudi(); this.voce = v; this.cod = codec(v.tipo); this.suaChiave = a.chiave?.chiave; this.fuori = this.sicura ? new Srtp(this.miaChiave) : null; this.dentro = this.sicura ? new Srtp(a.chiave.chiave) : null; this.atteso = null; this.flusso = null; this.attesa.clear();
  }
  parti() { if (this.orologio || this.finito) return; this.via = performance.now(); this.passi = 0; this.dal = this.sentito = this.detta = this.uscita = Date.now(); this.orologio = setInterval(() => this.batti(), 10); }
  /** Un pacchetto ogni 20 ms esatti, anche di silenzio: tiene aperta la strada attraverso il router. */
  batti() { const ora = performance.now(); if (ora - this.via - this.passi * PASSO > 500) this.passi = Math.floor((ora - this.via) / PASSO); while (!this.finito && this.passi * PASSO <= ora - this.via) { this.passi++; this.spedisci(); } const o = Date.now(); this.colma(o); const M = +process.env.OPENFRIDAY_LINEA_MUTA || 20e3; if (!this.finito && o - this.sentito > M && o - this.detta > M) { this.detta = o; this.zitta = true; this.emit('muta', o - this.sentito); } }
  /** Molte app non mandano niente mentre chi parla tace. Chi ascolta però capisce che una frase è finita solo se sente il silenzio dopo: i vuoti diventano silenzio vero. */
  colma(o) { if (this.finito || o - this.uscita < 160) return; const n = Math.min(50, Math.floor((o - this.uscita) / PASSO)); this.uscita = o; this.colmati += n; this.emit('voce', Buffer.alloc(640 * n)); }
  /** Perché la voce dell'altro non si sente, in una parola: non parte, arriva da altri, non si apre, è di un formato ignoto. */
  get perche() { const s = this.scarti; return this.avuti ? 'ferma' : !this.arrivati ? 'niente' : s.cifra >= s.formato && s.cifra >= s.indirizzo ? 'cifra' : s.indirizzo >= s.formato ? 'indirizzo' : 'formato'; }
  spedisci() {
    let p = Buffer.alloc(960); if (this.pronti.length < 960 && this.coda.length) { this.pronti = Buffer.concat([this.pronti, ...this.coda.splice(0)]); } if (this.pronti.length) { this.pronti.copy(p, 0, 0, 960); this.pronti = this.pronti.subarray(960); if (!this.pronti.length && !this.coda.length) this.emit('vuota'); }
    this.n = this.n + 1 & 65535; this.t = (this.t + this.cod.scatto) >>> 0; const h = Buffer.alloc(12); h[0] = 128; h[1] = this.voce.pt; h.writeUInt16BE(this.n, 2); h.writeUInt32BE(this.t, 4); h.writeUInt32BE(this.ssrc, 8); let r = Buffer.concat([h, this.cod.comprimi(p)]); if (this.fuori) r = this.fuori.chiudi(r, 12);
    const d = this.fissato || this.dove; if (d?.ip && d.ip !== '0.0.0.0') this.udp.send(r, d.porta, d.ip, () => {});
  }
  suona(pcm24) { if (!this.finito) this.coda.push(Buffer.from(pcm24)); }
  zitto() { this.coda = []; this.pronti = Buffer.alloc(0); }
  get daDire() { return (this.pronti.length + this.coda.reduce((s, b) => s + b.length, 0)) / 48; }
  arriva(p, da) {
    if (!this.voce || this.finito || p.length < 13 || p[0] >> 6 !== 2 || p[1] >= 192 && p[1] <= 223) return; this.arrivati++; let testa = 12 + 4 * (p[0] & 15); if (p[0] & 16) { if (p.length < testa + 4) return; testa += 4 + 4 * p.readUInt16BE(testa + 2); } const pt = p[1] & 127, noto = pt === this.voce.pt || this.altri?.get(pt) === this.voce.tipo || this.voce.tipo === 'opus' && pt >= 96 && !this.altri?.has(pt); if (!noto || p.length <= testa) return void this.scarti.formato++;
    // Dietro un router l'altro arriva da un indirizzo diverso da quello che dichiara. Senza cifra ci si fida solo se quello dichiarato non è raggiungibile.
    const stesso = da.address === this.dove.ip; if (!this.dentro && !stesso && !PRIVATO.test(this.dove.ip || '0.')) return void this.scarti.indirizzo++; if (this.dentro && !(p = this.dentro.apri(p, testa))) return void this.scarti.cifra++; if (this.fissato && !this.dentro && this.fissato.ip !== da.address) return void this.scarti.indirizzo++;
    let corpo = p.subarray(testa); if (p[0] & 32) corpo = corpo.subarray(0, Math.max(0, corpo.length - corpo.at(-1))); this.sentito = Date.now(); this.avuti++; if (this.zitta) { this.zitta = false; this.emit('torna'); } const ssrc = p.readUInt32BE(8); if (ssrc !== this.flusso) { this.flusso = ssrc; this.atteso = null; this.attesa.clear(); } const n = p.readUInt16BE(2), avanti = this.atteso === null ? 0 : n - this.atteso << 16 >> 16; if (this.atteso === null) this.atteso = n; if (avanti < 0) return; this.fissato = { ip: da.address, porta: da.port }; if (avanti > 200) { this.attesa.clear(); this.atteso = n; }
    // I pacchetti possono arrivare in disordine: se ne aspettano al massimo tre, poi il buco diventa silenzio.
    this.attesa.set(n, corpo); while (this.attesa.size) { const b = this.attesa.get(this.atteso); if (!b && this.attesa.size <= 3) break; this.attesa.delete(this.atteso); this.atteso = this.atteso + 1 & 65535; let pcm; try { pcm = b && this.cod.espandi(b); } catch {} this.uscita = Date.now(); this.emit('voce', pcm || Buffer.alloc(640)); }
  }
  chiudi() { if (this.finito) return; this.finito = true; clearInterval(this.orologio); try { this.udp?.close(); } catch {} try { this.cod?.chiudi(); } catch {} this.zitto(); this.removeAllListeners('voce'); }
}
