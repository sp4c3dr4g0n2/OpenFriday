// Un telefono SIP essenziale (RFC 3261) su una sola connessione, cifrata: si registra, chiama, risponde, riaggancia.
import net from 'node:net';
import tls from 'node:tls';
import dns from 'node:dns/promises';
import crypto from 'node:crypto';
import { EventEmitter } from 'node:events';
const caso = (n = 8) => crypto.randomBytes(n).toString('hex'), CORTE = { v: 'via', f: 'from', t: 'to', m: 'contact', i: 'call-id', c: 'content-type', l: 'content-length', s: 'subject', k: 'supported', e: 'content-encoding' };
/** Le virgole dividono i valori, ma non dentro virgolette o parentesi angolari. */
const dividi = v => { const r = []; let q = false, a = 0, p = ''; for (const c of v) { if (c === '"') q = !q; if (!q && c === '<') a++; if (!q && c === '>') a--; if (c === ',' && !q && !a) { r.push(p.trim()); p = ''; } else p += c; } if (p.trim()) r.push(p.trim()); return r; };
const MULTIPLE = new Set(['via', 'route', 'record-route', 'contact']);
export function leggi(testa, corpo = '') {
  const righe = testa.replace(/\r?\n[ \t]+/g, ' ').split(/\r?\n/), prima = righe.shift(), h = {}; for (const r of righe) { const i = r.indexOf(':'); if (i < 1) continue; let k = r.slice(0, i).trim().toLowerCase(); k = CORTE[k] || k; (h[k] ||= []).push(...(MULTIPLE.has(k) ? dividi(r.slice(i + 1)) : [r.slice(i + 1).trim()])); }
  const m = prima.match(/^SIP\/2\.0 (\d{3}) ?(.*)$/), q = !m && prima.match(/^([A-Z]+) (\S+) SIP\/2\.0$/); if (!m && !q) return null; return { ...(m ? { codice: +m[1], frase: m[2] } : { metodo: q[1], uri: q[2] }), h, corpo, uno: k => h[k]?.[0] || '' };
}
/** "Nome" <sip:tizio@dominio;x=y>;tag=z → le sue parti. */
export function persona(v) { const m = String(v).match(/<([^>]+)>(.*)$/), uri = m ? m[1] : String(v).split(';')[0].trim(), u = uri.match(/^(sips?):(?:([^@;?]+)@)?([^;?>:]+|\[[^\]]+\])(?::(\d+))?/i); return { uri, utente: u?.[2] ? decodeURIComponent(u[2]).toLowerCase() : '', dominio: (u?.[3] || '').toLowerCase(), tag: (m ? m[2] : v).match(/;\s*tag=([^;\s]+)/)?.[1] || '', nome: String(v).match(/^\s*"?([^"<]*?)"?\s*</)?.[1] || '' }; }
/** Da ciò che uno scrive ("giulia", "giulia@sip.linphone.org", "sip:giulia@…") a un indirizzo intero. */
export function indirizzo(v, dominio) { const t = String(v || '').trim().replace(/^sips?:/i, '').replace(/^@/, ''); if (!t) return ''; const [u, d = dominio, altro] = t.split('@'); if (altro !== undefined || !/^[\w.+~%!*'()&=$,-]{1,80}$/.test(u) || !/^[a-z0-9.-]{1,120}(:\d+)?$/i.test(d || '')) return ''; return `sip:${u}@${d.toLowerCase()}`; }
const parametri = v => Object.fromEntries([...v.matchAll(/([\w-]+)\s*=\s*(?:"([^"]*)"|([^\s,]+))/g)].map(m => [m[1].toLowerCase(), m[2] ?? m[3]]));
const conto = (a, ...x) => crypto.createHash(a).update(x.join(':')).digest('hex');
/** La password non viaggia mai: si dimostra di conoscerla. */
export function prova(sfide, { metodo, uri, utente, password, n = 1, cn = caso() }) {
  const l = sfide.filter(s => /^digest /i.test(s)).map(s => parametri(s.slice(7))).map(s => ({ ...s, alg: { 'SHA-256': 'sha256', MD5: 'md5' }[(s.algorithm || 'MD5').toUpperCase()] })).filter(s => s.alg && s.nonce).sort((a, b) => b.alg.localeCompare(a.alg)), s = l[0]; if (!s) return null;
  const a1 = conto(s.alg, utente, s.realm, password), a2 = conto(s.alg, metodo, uri), qop = (s.qop || '').split(',').map(x => x.trim()).includes('auth'), nc = n.toString(16).padStart(8, '0'), r = qop ? conto(s.alg, a1, s.nonce, nc, cn, 'auth', a2) : conto(s.alg, a1, s.nonce, a2);
  return `Digest username="${utente}", realm="${s.realm}", nonce="${s.nonce}", uri="${uri}", response="${r}", algorithm=${s.algorithm || 'MD5'}${s.opaque !== undefined ? `, opaque="${s.opaque}"` : ''}${qop ? `, qop=auth, nc=${nc}, cnonce="${cn}"` : ''}`;
}
const SO_FARE = 'INVITE, ACK, CANCEL, BYE, OPTIONS, INFO, UPDATE, NOTIFY, MESSAGE';

/** Una telefonata. Eventi: "squilla", "risposta" (SDP), "cambio" (SDP nuovo, con la funzione per rispondere), "fine" (codice, motivo). */
class Chiamata extends EventEmitter {
  constructor(tel, x) { super(); Object.assign(this, { tel, id: caso(12), mioTag: caso(6), suoTag: '', cseq: crypto.randomInt(1000, 9000), rotta: [], stato: 'nuova' }, x); tel.chiamate.set(this.id, this); }
  richiesta(metodo, corpo, extra = [], attesa) { return this.tel.chiedi({ metodo, uri: this.contatto || this.lui, a: `<${this.lui}>${this.suoTag ? ';tag=' + this.suoTag : ''}`, da: `${this.nome ? `"${this.nome}" ` : ''}<${this.io}>;tag=${this.mioTag}`, id: this.id, cseq: ++this.cseq, corpo, extra: [...this.rotta.map(r => `Route: ${r}`), ...extra] }, attesa ? { attesa } : {}); }
  finita(codice, motivo = '') { if (this.stato === 'finita') return; this.stato = 'finita'; clearInterval(this.ripete); clearTimeout(this.scade); this.tel.chiamate.delete(this.id); this.emit('fine', codice, motivo); }
  /** Riaggancia, annulla o rifiuta, secondo a che punto è. */
  chiudi(codice = 486) {
    if (this.stato === 'finita') return; if (this.entrante && this.stato !== 'attiva') { this.tel.rispondi(this.invito, codice, codice === 603 ? 'Decline' : 'Busy Here', { tag: this.mioTag }); return this.finita(codice, 'rifiutata'); }
    if (this.stato === 'attiva') { this.richiesta('BYE').catch(() => {}); return this.finita(200, 'riagganciata'); }
    // CANCEL vale solo dopo una prima risposta: prima, si annulla appena arriva.
    this.daAnnullare = true; if (this.provvisoria) this.tel.annulla(this); this.scade = setTimeout(() => this.finita(487, 'annullata'), 5000);
  }
  /** Chiede all'altro telefono se questa chiamata esiste ancora: 'viva', 'finita' (lo dice lui), oppure 'boh' se non risponde nessuno. */
  async controlla(attesa = 8000) { if (this.stato !== 'attiva') return this.stato === 'finita' ? 'finita' : 'boh'; const r = await this.richiesta('OPTIONS', '', [], attesa).catch(() => null); return !r ? 'boh' : r.codice === 481 ? 'finita' : r.codice === 408 || r.codice === 480 || r.codice === 404 || r.codice === 430 || r.codice >= 500 ? 'boh' : 'viva'; }
  /** Risponde a una chiamata in arrivo. Il 200 si ripete finché l'altro non conferma. */
  accetta(sdp) { this.stato = 'attiva'; const manda = () => this.tel.rispondi(this.invito, 200, 'OK', { tag: this.mioTag, sdp, contatto: true }); manda(); let t = 500, da = Date.now(); const giro = () => { this.ripete = setTimeout(() => { if (this.stato === 'finita') return; if (Date.now() - da > 32e3) return; /* la conferma si è persa: se di là non c'è nessuno lo dice controlla(), non un orologio */ manda(); t = Math.min(4000, t * 2); giro(); }, t); }; giro(); }
}

export class Telefono extends EventEmitter {
  /** @param {{utente:string,password:string,dominio:string,porta?:number,trasporto?:'tls'|'tcp',nome?:string,istanza:string,ca?:Buffer}} c */
  constructor(c) { super(); this.c = { trasporto: 'tls', ...c }; this.aor = `sip:${c.utente}@${c.dominio}`; this.attese = new Map(); this.chiamate = new Map(); this.regId = caso(12); this.regN = 0; this.pausa = 2000; this.nonceN = new Map(); this.stato = 'spento'; }
  segna(s, errore) { if (this.stato === s && this.errore === errore) return; this.stato = s; this.errore = errore; this.emit('stato', s, errore); }
  async dove() {
    const { dominio: d, porta, trasporto } = this.c; if (porta || net.isIP(d)) return [{ host: d, port: porta || (trasporto === 'tls' ? 5061 : 5060) }];
    const l = await dns.resolveSrv(`${trasporto === 'tls' ? '_sips' : '_sip'}._tcp.${d}`).catch(() => []); return l.length ? l.sort((a, b) => a.priority - b.priority || b.weight - a.weight).map(x => ({ host: x.name, port: x.port })) : [{ host: d, port: trasporto === 'tls' ? 5061 : 5060 }];
  }
  async avvia() { this.vivo = true; this.segna('collegamento'); try { const l = await this.dove(); let e; for (const x of l) try { await this.connetti(x); return await this.registra(); } catch (y) { e = y; this.s?.destroy(); if (y.definitivo || !this.vivo) break; } throw e || new Error('server non trovato'); } catch (e) { this.caduta(e); } }
  connetti({ host, port }) {
    return new Promise((ok, no) => {
      const { trasporto, dominio, ca } = this.c, s = this.s = trasporto === 'tls' ? tls.connect({ host, port, servername: net.isIP(dominio) ? undefined : dominio, ca, ALPNProtocols: undefined }) : net.connect({ host, port }); let b = Buffer.alloc(0); const t = setTimeout(() => s.destroy(new Error('il server non risponde')), 12e3);
      s.on('error', e => { clearTimeout(t); no(e); }); s.once(trasporto === 'tls' ? 'secureConnect' : 'connect', () => { clearTimeout(t); s.setKeepAlive(true, 30e3); s.setNoDelay(true); this.ip = (s.localAddress || '').replace(/^::ffff:/, ''); this.pubblico = null; clearInterval(this.batte); this.batte = setInterval(() => s.writable && s.write('\r\n\r\n'), 28e3); ok(); });
      s.on('close', () => { clearTimeout(t); no(new Error('connessione chiusa')); if (this.s === s && this.stato === 'pronto') this.caduta(new Error('connessione caduta')); });
      // Su una connessione continua i messaggi arrivano attaccati o spezzati: li separa Content-Length.
      s.on('data', d => { b = Buffer.concat([b, d]); if (b.length > 1 << 20) return s.destroy(); for (;;) { let i = 0; while (b[i] === 13 || b[i] === 10) i++; if (i) b = b.subarray(i); const f = b.indexOf('\r\n\r\n'); if (f < 0) return; const testa = b.subarray(0, f).toString('utf8'), n = +(testa.match(/^(?:content-length|l)\s*:\s*(\d+)/im)?.[1] || 0); if (n > 262144) return s.destroy(); if (b.length < f + 4 + n) return; const m = leggi(testa, b.subarray(f + 4, f + 4 + n).toString('utf8')); b = b.subarray(f + 4 + n); if (m) try { m.metodo ? this.entra(m) : this.torna(m); } catch (e) { this.emit('avviso', e); } } });
    });
  }
  caduta(e) {
    clearTimeout(this.rinnova); clearInterval(this.batte); const s = this.s; this.s = null; s?.destroy(); for (const a of this.attese.values()) { clearTimeout(a.timer); a.no(new Error('connessione caduta')); } this.attese.clear(); if (!this.vivo) return; this.segna('errore', e?.message || String(e)); if (e?.definitivo) return;
    clearTimeout(this.riprova); this.riprova = setTimeout(() => this.avvia(), this.pausa); this.pausa = Math.min(this.pausa * 2, 60e3);
  }
  ferma() { this.vivo = false; clearTimeout(this.riprova); clearTimeout(this.rinnova); clearInterval(this.batte); for (const c of [...this.chiamate.values()]) c.chiudi(); const s = this.s; if (this.stato === 'pronto') this.chiedi(this.reg(0)).catch(() => {}); this.segna('spento'); setTimeout(() => { if (this.vivo) return; s?.destroy(); if (this.s === s) this.s = null; for (const a of this.attese.values()) { clearTimeout(a.timer); a.no(new Error('telefono spento')); } this.attese.clear(); }, 400); }
  get mioPosto() { const p = this.pubblico || { ip: this.ip, porta: this.s?.localPort }; return `${p.ip}:${p.porta}`; }
  get contatto() { return `<sip:${encodeURIComponent(this.c.utente)}@${this.mioPosto};transport=${this.c.trasporto}>`; }
  reg(scade = 600) { return { metodo: 'REGISTER', uri: `sip:${this.c.dominio}`, a: `<${this.aor}>`, da: `<${this.aor}>;tag=${this.regTag ||= caso(6)}`, id: this.regId, cseq: ++this.regN, extra: [`Contact: ${this.contatto};+sip.instance="<urn:uuid:${this.c.istanza}>";expires=${scade}`, `Expires: ${scade}`, 'Supported: path, outbound'] }; }
  async registra() {
    let r = await this.chiedi(this.reg()); if (r.codice === 423) r = await this.chiedi(this.reg(+r.uno('min-expires') || 3600));
    if (r.codice >= 300) throw Object.assign(new Error([401, 403, 404, 407].includes(r.codice) ? 'nome o password non accettati' : `registrazione rifiutata (${r.codice} ${r.frase})`), { definitivo: [401, 403, 404, 407].includes(r.codice) });
    // Dietro un router l'indirizzo giusto è quello che vede il server: lo dice lui, e ci si registra di nuovo con quello.
    const v = r.uno('via'), ip = v.match(/;\s*received=([^;\s]+)/)?.[1] || this.ip, porta = +(v.match(/;\s*rport=(\d+)/)?.[1] || this.s?.localPort); if (!this.pubblico && ip && (ip !== this.ip || porta !== this.s?.localPort)) { await this.chiedi(this.reg(0)).catch(() => {}); this.pubblico = { ip: ip.includes(':') && !ip.startsWith('[') ? `[${ip}]` : ip, porta }; return this.registra(); }
    const n = Math.max(60, +(r.h.contact?.join(' ').match(/expires=(\d+)/)?.[1] || r.uno('expires') || 600)); clearTimeout(this.rinnova); this.rinnova = setTimeout(() => this.registra().catch(e => this.caduta(e)), Math.min(n * 0.6, 300) * 1000); this.pausa = 2000; this.segna('pronto');
  }
  componi({ metodo, uri, a, da, id, cseq, corpo = '', extra = [] }, ramo, auth) { return [`${metodo} ${uri} SIP/2.0`, `Via: SIP/2.0/${this.c.trasporto.toUpperCase()} ${this.ip}:${this.s?.localPort};rport;branch=${ramo}`, 'Max-Forwards: 70', `From: ${da}`, `To: ${a}`, `Call-ID: ${id}`, `CSeq: ${cseq} ${metodo}`, ...extra, ...(auth ? [auth] : []), 'User-Agent: OpenFriday', ...(corpo ? ['Content-Type: application/sdp'] : []), `Content-Length: ${Buffer.byteLength(corpo)}`, '', corpo].join('\r\n'); }
  scrivi(t) { if (!this.s?.writable) throw new Error('telefono non collegato'); this.s.write(t); }
  /** Una richiesta e la sua risposta finale. Se il server chiede chi sono, si riprova una volta con la prova. */
  async chiedi(q, { provvisoria, ramo: suRamo, attesa = 32e3 } = {}) {
    let auth; for (let giro = 0; ; giro++) {
      const ramo = 'z9hG4bK' + caso(10); suRamo?.(ramo, q); const r = await new Promise((ok, no) => { const timer = setTimeout(() => { this.attese.delete(ramo); no(new Error('nessuna risposta dal server')); }, attesa); this.attese.set(ramo, { ok, no, timer, provvisoria }); try { this.scrivi(this.componi(q, ramo, auth)); } catch (e) { clearTimeout(timer); this.attese.delete(ramo); no(e); } });
      if (q.metodo === 'INVITE' && r.codice >= 300) this.scrivi(this.componi({ ...q, metodo: 'ACK', a: r.uno('to'), corpo: '', extra: q.extra.filter(x => /^Route:/.test(x)) }, ramo).replace(/;rport;/, ';rport;'));
      const sfida = r.codice === 401 ? 'www-authenticate' : r.codice === 407 ? 'proxy-authenticate' : null; if (!sfida || giro >= 1 && !/stale=true/i.test(r.uno(sfida)) || giro > 2) return r;
      const s = r.h[sfida] || [], nonce = parametri(s[0] || '').nonce || '', n = (this.nonceN.get(nonce) || 0) + 1; if (this.nonceN.size > 50) this.nonceN.clear(); this.nonceN.set(nonce, n); const p = prova(s, { metodo: q.metodo, uri: q.uri, utente: this.c.utente, password: this.c.password, n }); if (!p) return r; auth = `${r.codice === 401 ? 'Authorization' : 'Proxy-Authorization'}: ${p}`; q = { ...q, cseq: q.cseq + 1 }; if (q.metodo === 'REGISTER') this.regN = q.cseq; q.avanza?.(q.cseq);
    }
  }
  torna(r) { const ramo = r.uno('via').match(/;\s*branch=([^;\s]+)/)?.[1], a = this.attese.get(ramo); if (!a) { if (r.codice === 200 && / INVITE$/.test(r.uno('cseq'))) this.chiamate.get(r.uno('call-id'))?.conferma?.(r); return; } if (r.codice < 200) { a.provvisoria?.(r); return; } if (/ CANCEL$/.test(r.uno('cseq'))) return; clearTimeout(a.timer); this.attese.delete(ramo); a.ok(r); }
  rispondi(q, codice, frase, { tag, sdp = '', contatto, extra = [] } = {}) {
    const a = q.uno('to'); try { this.scrivi([`SIP/2.0 ${codice} ${frase}`, ...(q.h.via || []).map(v => `Via: ${v}`), ...(codice < 300 ? (q.h['record-route'] || []).map(v => `Record-Route: ${v}`) : []), `From: ${q.uno('from')}`, `To: ${a}${tag && !persona(a).tag ? ';tag=' + tag : ''}`, `Call-ID: ${q.uno('call-id')}`, `CSeq: ${q.uno('cseq')}`, ...(contatto ? [`Contact: ${this.contatto}`] : []), `Allow: ${SO_FARE}`, ...extra, 'User-Agent: OpenFriday', ...(sdp ? ['Content-Type: application/sdp'] : []), `Content-Length: ${Buffer.byteLength(sdp)}`, '', sdp].join('\r\n')); } catch {}
  }
  annulla(c) { if (c.annullata || !c.ultimoInvito) return; c.annullata = true; const { ramo, q } = c.ultimoInvito; try { this.scrivi(this.componi({ ...q, metodo: 'CANCEL', corpo: '', extra: q.extra.filter(x => /^Route:/.test(x)) }, ramo)); } catch {} }
  /** Fa squillare qualcuno. */
  chiama(verso, sdp, nome = '') {
    const c = new Chiamata(this, { lui: verso, io: this.aor, nome: nome.replace(/["\\\r\n]/g, '') }), q = { metodo: 'INVITE', uri: verso, a: `<${verso}>`, da: `${c.nome ? `"${c.nome}" ` : ''}<${this.aor}>;tag=${c.mioTag}`, id: c.id, cseq: ++c.cseq, corpo: sdp, extra: [`Contact: ${this.contatto}`, `Allow: ${SO_FARE}`], avanza: n => { c.cseq = Math.max(c.cseq, n); } };
    this.chiedi(q, { attesa: 90e3, ramo: (ramo, q) => { c.ultimoInvito = { ramo, q }; c.annullata = c.provvisoria = false; }, provvisoria: r => { c.provvisoria = true; if (c.daAnnullare) return this.annulla(c); if (r.codice >= 180 && !c.haSquillato) { c.haSquillato = true; c.emit('squilla'); } } }).then(r => {
      if (r.codice >= 300) return c.finita(r.codice, r.frase); const cseq = +r.uno('cseq').split(' ')[0]; c.suoTag = persona(r.uno('to')).tag; c.contatto = persona(r.uno('contact')).uri || verso; c.rotta = [...(r.h['record-route'] || [])].reverse();
      c.conferma = x => { const t = persona(x.uno('to')).tag; this.scrivi(this.componi({ metodo: 'ACK', uri: t === c.suoTag ? c.contatto : persona(x.uno('contact')).uri || verso, a: x.uno('to'), da: q.da, id: c.id, cseq, extra: c.rotta.map(r => `Route: ${r}`) }, 'z9hG4bK' + caso(10))); }; c.conferma(r);
      if (c.stato === 'finita' || c.daAnnullare) { c.stato = 'attiva'; clearTimeout(c.scade); c.richiesta('BYE').catch(() => {}); return c.finita(487, 'annullata'); } c.stato = 'attiva'; c.emit('risposta', r.corpo);
    }).catch(e => c.finita(503, e.message)); return c;
  }
  entra(q) {
    const id = q.uno('call-id'), c = this.chiamate.get(id), dentro = !!persona(q.uno('to')).tag;
    if (q.metodo === 'ACK') { if (c) clearTimeout(c.ripete); return; }
    if (q.metodo === 'OPTIONS') return dentro && !c ? this.rispondi(q, 481, 'Call Does Not Exist') : this.rispondi(q, 200, 'OK', { tag: caso(6) });
    if (q.metodo === 'CANCEL') { this.rispondi(q, 200, 'OK', { tag: c?.mioTag }); if (c?.entrante && c.stato === 'nuova') { this.rispondi(c.invito, 487, 'Request Terminated', { tag: c.mioTag }); c.finita(487, 'annullata'); } return; }
    if (q.metodo === 'BYE') { this.rispondi(q, c ? 200 : 481, c ? 'OK' : 'Call Does Not Exist'); return c?.finita(200, 'riagganciata'); }
    if (q.metodo === 'INVITE' || q.metodo === 'UPDATE') {
      if (dentro) { if (!c || c.suoTag && persona(q.uno('from')).tag !== c.suoTag) return this.rispondi(q, 481, 'Call Does Not Exist'); const k = persona(q.uno('contact')).uri; if (k) c.contatto = k; return c.emit('cambio', q.corpo, sdp => this.rispondi(q, sdp === null ? 488 : 200, sdp === null ? 'Not Acceptable Here' : 'OK', { tag: c.mioTag, sdp: sdp || '', contatto: true }), q.metodo) || this.rispondi(q, 488, 'Not Acceptable Here'); }
      if (q.metodo === 'UPDATE') return this.rispondi(q, 481, 'Call Does Not Exist'); if (c) return; // lo stesso invito, ripetuto
      this.rispondi(q, 100, 'Trying'); const da = persona(q.uno('from')), n = new Chiamata(this, { id, entrante: true, invito: q, lui: da.uri, da, io: persona(q.uno('to')).uri, suoTag: da.tag, contatto: persona(q.uno('contact')).uri || da.uri, rotta: [...(q.h['record-route'] || [])] });
      n.squilla = () => this.rispondi(q, 180, 'Ringing', { tag: n.mioTag, contatto: true }); if (!this.emit('chiamata', n, q.corpo)) n.chiudi(480); return;
    }
    if (['INFO', 'NOTIFY', 'MESSAGE'].includes(q.metodo)) return this.rispondi(q, 200, 'OK', { tag: caso(6) }); this.rispondi(q, 405, 'Method Not Allowed', { tag: caso(6) });
  }
}
