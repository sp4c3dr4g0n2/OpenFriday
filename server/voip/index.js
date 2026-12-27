// Il telefono di Friday: un account VoIP suo (Linphone o un altro servizio SIP). Chiama solo il tuo indirizzo, e risponde solo a quello.
import { Tr } from '../lingua.js';
import fs from 'node:fs'; import crypto from 'node:crypto'; import { EventEmitter } from 'node:events';
import { cfg, salva, pulisci, agente as trova } from '../config.js';
import { emetti } from '../bus.js'; import { conv } from '../db.js';
import * as tel from '../chiamate.js';
import { Telefono, indirizzo, persona } from './sip.js'; import { Linea } from './audio.js';
let t = null, corrente = null, esito = null;
const nomeDi = id => trova(id)?.nome || 'Friday', dorme = ms => new Promise(r => setTimeout(r, ms));
const FRASI = { 'nome o password non accettati': Tr('Nome o password non accettati'), 'il server non risponde': Tr('Il server non risponde'), 'connessione caduta': Tr('Connessione caduta: riprovo da sola'), 'connessione chiusa': Tr('Il server ha chiuso la connessione'), 'server non trovato': Tr('Non trovo il server: controlla come è scritto'), 'nessuna risposta dal server': Tr('Il server non risponde'), 'telefono non collegato': Tr('Il telefono di Friday non è ancora collegato'), 'nessun formato audio in comune': Tr('Le due app non hanno un formato audio in comune'), 'audio non cifrato': Tr('L\'app del telefono non accetta l\'audio cifrato'), 'nessuna porta audio libera': Tr('Non c\'è una porta audio libera') };
/** I motivi arrivano dal telefono in parole sue: qui diventano una frase per l'utente. */
const dici = m => FRASI[m] || (/^registrazione rifiutata/.test(m) ? Tr`Il servizio non accetta il collegamento ${m.slice(23)}` : /ENOTFOUND|EAI_AGAIN/.test(m) ? Tr('Non trovo il server: controlla come è scritto') : pulisci(m || ''));
export const stato = () => { const c = cfg.voip; return { attivo: c.attivo, stato: t?.stato || 'spento', errore: t?.errore ? dici(t.errore) : null, io: c.utente ? `${c.utente}@${c.server}` : '', tu: c.tu.replace(/^sip:/, ''), chiude: c.chiude, inLinea: !!corrente, sente: corrente?.l ? { pacchetti: corrente.l.avuti, scartati: Object.values(corrente.l.scarti).reduce((a, b) => a + b, 0), ...(corrente.l.zitta && { perche: MUTA[corrente.l.perche] }) } : null, esito }; };
const cambiato = () => emetti('voip', { voip: stato() }), segna = (testo, bene = false) => { esito = { testo, bene, quando: Date.now() }; cambiato(); };

/** Una telefonata in corso, vista da chi parla: si comporta come la pagina del telefono in casa. */
class Cornetta extends EventEmitter {
  constructor(c, l) { super(); Object.assign(this, { c, l, readyState: 1, telefono: true, soloLui: cfg.voip.chiude !== 'insieme' }); }
  /** Dall'inizio della chiamata non è mai arrivato un suono: chi parla deve saperlo, per dirlo. */
  get sordo() { return !this.l.avuti && Date.now() - this.l.dal > (+process.env.OPENFRIDAY_LINEA_SORDA || 6000) ? MUTA[this.l.perche] : null; }
  send(x) {
    if (this.readyState !== 1) return; if (typeof x !== 'string') return this.l.suona(x); let j; try { j = JSON.parse(x); } catch { return; }
    if (j.tipo === 'interrotto') this.l.zitto(); if (j.tipo === 'fine' && j.motivo) segna(j.motivo); if (j.tipo === 'riconnessione') this.attesa(); if (j.tipo === 'pronto') this.pronta(); if (j.tipo === 'riaggancia' && (j.poi || !this.soloLui)) this.saluta(j.poi);
  }
  /** Mentre Gemini si ricollega la linea resta aperta: due colpetti ogni tanto dicono che c'è ancora qualcuno. */
  attesa() { if (this.colpi || this.readyState !== 1) return; const da = () => { if (!this.l.daDire) { this.l.suona(COLPO); } }; this.colpi = setInterval(da, 4000); this.colpi.unref?.(); }
  pronta() { clearInterval(this.colpi); this.colpi = null; }
  /** Prima finisce la frase, poi riattacca o passa la linea. */
  async saluta(poi) { for (let i = 0; i < 80 && this.l.daDire > 0; i++) await dorme(100); await dorme(350); if (this.readyState !== 1) return; if (!poi) return this.c.chiudi(); this.fine(); parla(this.c, this.l, poi.conv, poi.id); }
  close() { if (this.readyState !== 1) return; this.fine(); this.c.chiudi(); }
  fine() { if (this.readyState !== 1) return; this.readyState = 3; this.pronta(); this.emit('close'); }
}
const COLPO = (() => { const b = Buffer.alloc(24000 * 0.34 * 2 & ~1); for (let i = 0; i < b.length / 2; i++) { const t = i / 24000, u = t < 0.09 ? t : t > 0.2 && t < 0.29 ? t - 0.2 : -1; b.writeInt16LE(u < 0 ? 0 : Math.round(2600 * Math.sin(2 * Math.PI * 440 * t) * Math.sin(Math.PI * u / 0.09)), i * 2); } return b; })();
async function parla(c, l, id, chiamata) {
  const cl = new Cornetta(c, l); let due = []; if (corrente) Object.assign(corrente, { cl, l });
  const sente = p => { due.push(p); if (due.length < 2) return; const b = Buffer.concat(due); due = []; cl.emit('message', b, true); }; l.on('voce', sente); cl.once('close', () => l.off('voce', sente)); cl.on('error', () => {});
  const { voce } = await import('../voce.js'); await voce(cl, id, chiamata, true).catch(e => { console.error(Tr('Voce:'), pulisci(e?.message || e)); c.chiudi(); });
}
const MUTA = { niente: Tr('dal telefono non arriva nessun suono: di solito è la rete del telefono, o il microfono non permesso all\'app'), cifra: Tr('la tua voce arriva ma non si riesce a decifrare'), indirizzo: Tr('la tua voce arriva da un indirizzo diverso da quello dichiarato'), formato: Tr('la tua voce arriva in un formato diverso da quello concordato'), ferma: Tr('la tua voce non arriva più') };
/** La linea è muta. Non si riattacca mai per il silenzio: si chiede al telefono se la chiamata c'è ancora, e si chiude solo se lui dice di no due volte, o se per molto tempo non risponde più nessuno. */
function veglia(c, l) {
  let no = 0, sparito = 0, chiede = false;
  l.on('torna', () => { no = sparito = 0; if (corrente?.c === c) segna(Tr('In linea: ti sento di nuovo'), true); });
  l.on('muta', async () => {
    if (chiede || c.stato !== 'attiva') return; chiede = true; const r = await c.controlla().catch(() => 'boh'); chiede = false; if (c.stato !== 'attiva' || !l.zitta) return;
    if (r === 'finita') { if (++no < 2) return; segna(Tr('Il telefono dice che la chiamata era già chiusa')); return c.chiudi(); } no = 0;
    if (r === 'viva') { sparito = 0; if (!l.inPausa) segna(Tr`In linea, ma ${MUTA[l.perche]}`); return; }
    sparito ||= Date.now(); if (Date.now() - sparito > (+process.env.OPENFRIDAY_LINEA_PERSA || 600e3)) { segna(Tr('Il telefono è irraggiungibile da dieci minuti: ho chiuso la linea')); c.chiudi(); }
  });
}
/** Ciò che vale per ogni telefonata, chiunque l'abbia iniziata. */
function cura(c, l) {
  c.on('cambio', (sdp, rispondi, metodo) => { try { rispondi(sdp ? l.rispondi(sdp) : metodo === 'INVITE' ? l.ripeti() : ''); } catch { rispondi(null); } }); veglia(c, l);
  c.on('fine', codice => {
    if (l.dal) { const s = Math.round((Date.now() - l.dal) / 1000); console.error(`voip: chiamata finita (${codice}) dopo ${s} s; formato ${l.voce?.tipo}${l.sicura ? ' cifrato' : ''}; arrivati ${l.arrivati}, sentiti ${l.avuti}, scartati ${JSON.stringify(l.scarti)}, silenzi colmati ${l.colmati}`); if (!l.avuti && s > 5) segna(Tr`Chiamata finita, ma ${MUTA[l.perche]}`); }
    corrente?.cl?.fine(); l.chiudi(); if (corrente?.c === c) corrente = null; cambiato(); });
}
async function squilla(v) {
  if (corrente || t?.stato !== 'pronto' || !cfg.voip.tu) return; const mia = corrente = { id: v.id }; const prova = async sicura => {
    const l = await new Linea(t.ip).apri(); if (corrente !== mia) return l.chiudi(); const c = mia.c = t.chiama(cfg.voip.tu, l.offerta(sicura), nomeDi(v.agente)); let risposto = false; cura(c, l);
    c.on('squilla', () => segna(Tr('Sta squillando sul telefono'), true));
    c.on('risposta', async sdp => { risposto = true; try { l.accetta(sdp); l.parti(); const r = await tel.rispondi(v.id); if (corrente !== mia) return c.chiudi(); segna(sicura ? Tr('Risposto dal telefono, audio cifrato') : Tr('Risposto dal telefono, audio non cifrato'), true); await parla(c, l, r.conv, v.id); } catch (e) { segna(dici(e.message)); c.chiudi(); } });
    c.on('fine', codice => {
      if (risposto || mia.zitta) return; if (sicura && [406, 415, 488].includes(codice) && cfg.voip.cifra !== 'sempre') { corrente = mia; return prova(false).catch(e => segna(dici(e.message))); }
      if ([486, 600, 603].includes(codice)) { segna(Tr('Rifiutata dal telefono')); return tel.rifiuta(v.id).catch(() => {}); } if (codice === 487 || codice === 200) return;
      segna(codice === 404 ? Tr('Il tuo indirizzo VoIP non esiste: controllalo') : [408, 410, 480].includes(codice) ? Tr('Il tuo telefono non era raggiungibile') : codice === 488 || codice === 415 ? Tr('L\'app del telefono non accetta l\'audio cifrato') : Tr`Il telefono non ha squillato (errore ${codice})`);
    }); }; await prova(true).catch(e => { corrente = null; segna(dici(e.message)); });
}
/** Ha risposto un altro dispositivo, o nessuno: il telefono smette. */
function smetti(id) { if (corrente?.id !== id || corrente.cl || corrente.c?.stato === 'attiva') return; const c = corrente.c; corrente.zitta = true; corrente = null; c?.chiudi(); }
const linea = { squilla, smetti };

async function arriva(c, sdp) {
  const tuo = persona(`<${cfg.voip.tu}>`), da = c.da, chi = (da.utente + '@' + da.dominio).slice(0, 80); if (!cfg.voip.tu || da.utente !== tuo.utente || da.dominio !== tuo.dominio) { c.chiudi(603); return emetti('avviso', { testo: Tr`Telefono: ho rifiutato una chiamata da ${chi}, che non è il tuo indirizzo.` }); }
  if (corrente || !cfg.chiamate.attive || !cfg.provider.gemini.chiave) return c.chiudi(486); const mia = corrente = { id: c.id, c }; c.squilla(); let l;
  try { l = await new Linea(t.ip).apri(); cura(c, l); const r = l.rispondi(sdp); const v = tel.entrata(cfg.agente); c.accetta(r); l.parti(); segna(l.sicura ? Tr('In linea, audio cifrato') : Tr('In linea, audio non cifrato'), true); await parla(c, l, v.conv, v.id); } catch (e) { segna(dici(e.message)); if (corrente === mia) corrente = null; c.chiudi(488); l?.chiudi(); }
}
export function avvia() {
  ferma(); const c = cfg.voip; if (!c.attivo || !c.utente || !c.password) return cambiato(); if (!c.istanza) { c.istanza = crypto.randomUUID(); salva(); }
  let ca; try { ca = process.env.OPENFRIDAY_VOIP_CA && fs.readFileSync(process.env.OPENFRIDAY_VOIP_CA); } catch {}
  t = new Telefono({ utente: c.utente, password: c.password, dominio: c.server, porta: c.porta || undefined, trasporto: c.trasporto, istanza: c.istanza, ca: ca || undefined }); const mio = t;
  t.on('stato', () => { if (t === mio) cambiato(); }); t.on('avviso', e => console.error('voip:', pulisci(e?.message || e))); t.on('chiamata', (k, sdp) => { arriva(k, sdp).catch(e => { console.error('voip:', pulisci(e?.message || e)); k.chiudi(480); }); }); tel.linee.add(linea); t.avvia();
}
export function ferma() { tel.linee.delete(linea); corrente?.c?.chiudi(); corrente = null; const v = t; t = null; v?.ferma(); }
export function imposta(d) {
  const c = cfg.voip, n = { ...c }; if (typeof d.attivo === 'boolean') n.attivo = d.attivo; if (d.server !== undefined) { n.server = String(d.server).trim().toLowerCase() || 'sip.linphone.org'; if (!/^[a-z0-9.-]{3,120}$/.test(n.server)) throw new Error(Tr('Il server non è scritto bene: per esempio sip.linphone.org')); }
  if (d.utente !== undefined) { const u = String(d.utente).trim().replace(/^sips?:/i, ''), [nome, dom] = u.split('@'); if (dom && dom.toLowerCase() !== n.server) { if (!/^[a-z0-9.-]{3,120}$/i.test(dom)) throw new Error(Tr('L\'indirizzo di Friday non è scritto bene')); n.server = dom.toLowerCase(); } if (nome && !indirizzo(nome, n.server)) throw new Error(Tr('L\'indirizzo di Friday non è scritto bene')); n.utente = nome; }
  if (d.password) n.password = String(d.password); if (d.tu !== undefined) { n.tu = d.tu ? indirizzo(d.tu, n.server) : ''; if (d.tu && !n.tu) throw new Error(Tr('Il tuo indirizzo non è scritto bene: per esempio nome@sip.linphone.org')); }
  if (['tls', 'tcp'].includes(d.trasporto)) n.trasporto = d.trasporto; if (d.porta !== undefined) { n.porta = d.porta ? Math.round(+d.porta) : 0; if (n.porta && !(n.porta > 0 && n.porta < 65536)) throw new Error(Tr('La porta va da 1 a 65535')); } if (['possibile', 'sempre'].includes(d.cifra)) n.cifra = d.cifra; if (['tu', 'insieme'].includes(d.chiude)) n.chiude = d.chiude;
  // Su Linphone i nomi sono minuscoli, ma le tastiere dei telefoni mettono la maiuscola da sole.
  if (n.server === 'sip.linphone.org') n.utente = n.utente.toLowerCase(); if (/@sip\.linphone\.org$/.test(n.tu)) n.tu = n.tu.toLowerCase();
  if (n.tu && n.tu === `sip:${n.utente}@${n.server}`) throw new Error(Tr('Servono due account diversi: uno per Friday e uno per te')); if (n.attivo && (!n.utente || !(n.password))) throw new Error(Tr('Prima scrivi nome e password dell\'account di Friday'));
  const riparte = ['attivo', 'server', 'utente', 'password', 'trasporto', 'porta'].some(k => n[k] !== c[k]) || n.attivo && (!t || !!t.errore); Object.assign(c, n); salva(); if (riparte) { esito = null; avvia(); } else cambiato(); return stato();
}
