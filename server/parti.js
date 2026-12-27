// Il lavoro del cervello diviso in parti. Ognuna vive per conto suo: si ferma, si corregge, si rifà o cambia modello mentre le altre continuano.
import { Tr } from './lingua.js';
import crypto from 'node:crypto';
import { emetti } from './bus.js';
import { piani as archivio } from './db.js';

export const vivi = new Map();                 // id del piano → piano ancora in memoria
const FINITE = new Set(['fatta', 'fallita', 'ferma']), finita = p => FINITE.has(p.stato), firma = p => `${p.v}:${p.stato}`;
export const MASSIMO = 16;
/** "Trova i prezzi del treno per Roma, con…" → un titolo breve, se il coordinatore non ne ha dato uno. */
export const titoloDa = t => { const r = String(t || '').replace(/\s+/g, ' ').trim().split(/[.:;\n]/)[0]; return r.length <= 44 ? r : r.slice(0, 44).replace(/\s+\S*$/, '') + '…'; };

export class Piano {
  /** `fai(parte, piano)` svolge una parte e restituisce { testo, modello, fonti, debole }. */
  constructor({ conv, agente, origine = 'app', richiesta = '', giro, fai, msg = null, id = crypto.randomBytes(5).toString('hex') }) {
    Object.assign(this, { id, conv, agente, origine, richiesta, giro, fai, msg, parti: [], note: [], inizio: Date.now(), attese: [], ctl: new AbortController(), coda: Promise.resolve() }); vivi.set(id, this);
    if (giro?.segnale) { if (giro.segnale.aborted) this.ctl.abort(giro.segnale.reason); else giro.segnale.addEventListener('abort', () => this.abbandona(giro.segnale.reason), { once: true }); }
  }
  get inCorso() { return this.parti.some(p => !finita(p)); }
  /** Quelle che la risposta deve aspettare. I controlli di sottofondo la seguono, non la trattengono. */
  get mancano() { return this.parti.filter(p => !finita(p) && !p.sfondo); }
  /** Risultati arrivati dopo l'ultima volta che il coordinatore ha guardato. */
  get novita() { return this.parti.filter(p => finita(p) && p.vista !== firma(p)); }
  vedi(l) { for (const p of l) p.vista = firma(p); }
  aggiungi(l) {
    const da = this.parti.length, nuove = l.slice(0, MASSIMO - da).map((c, i) => ({ n: da + i, regione: c.regione, titolo: (c.titolo || '').trim().slice(0, 60) || titoloDa(c.compito), compito: c.compito, dopo: (c.dopo || []).filter(n => Number.isInteger(n) && n >= 0 && n < i).map(n => n + da), scelto: c.scelto || null, ...(c.auto ? { auto: true } : {}), ...(c.sfondo ? { sfondo: true } : {}), note: [], stato: 'attesa', v: 0, esito: '', fonti: [], modello: null, riserva: null, da: null, a: null }));
    this.parti.push(...nuove); return nuove;
  }
  parte(n) { const p = this.parti[n]; if (!p) throw new Error(Tr('Questa parte non esiste più')); return p; }
  aValle(p) { const r = new Set(), giu = n => { for (const x of this.parti) if (x.dopo.includes(n) && !r.has(x)) { r.add(x); giu(x.n); } }; giu(p.n); return [...r]; }
  pubblicaParte(p, intera) {
    return { n: p.n, regione: p.regione, titolo: p.titolo, dopo: p.dopo, stato: p.stato, modello: p.modello, scelto: p.scelto, riserva: p.riserva, note: p.note, ...(p.errore ? { errore: p.errore } : {}), ...(p.debole ? { debole: p.debole } : {}), ...(p.prima ? { rifatta: true } : {}), ...(p.sfondo ? { sfondo: true } : {}), ...(p.conferma != null ? { conferma: p.conferma } : {}), da: p.da, ms: p.a && p.da ? p.a - p.da : null, ...(intera ? { compito: p.compito, esito: p.esito, fonti: p.fonti, motivo: p.motivo } : { compito: p.compito.slice(0, 300), quante: p.fonti.length }) };
  }
  pubblica(intero) { return { id: this.id, conv: this.conv, msg: this.msg, fase: this.fase || null, parti: this.parti.map(p => this.pubblicaParte(p, intero)) }; }
  dice(p) { emetti('parte', { conv: this.conv, piano: this.id, msg: this.msg, parte: this.pubblicaParte(p) }); }
  annuncia() { emetti('piano', { conv: this.conv, agente: this.agente, giro: this.giro?.id, piano: this.pubblica() }); }
  segna(fase) { this.fase = fase; emetti('piano.fase', { conv: this.conv, piano: this.id, msg: this.msg, fase }); }
  avanza() {
    if (this.ctl.signal.aborted) return;
    for (const p of this.parti) if (p.stato === 'attesa' && !p.sfondo && p.dopo.every(n => finita(this.parti[n]))) this.lancia(p);
    this.controlla();
  }
  /** I controlli leggono la risposta, quindi partono quando è scritta e completa. */
  ricontrolla() { if (this.msg && !this.mancano.length && !this.ctl.signal.aborted) for (const p of this.parti) if (p.sfondo && p.stato === 'attesa') this.lancia(p); }
  controlla() { for (const a of [...this.attese]) if (a.pronta()) { this.attese.splice(this.attese.indexOf(a), 1); a.ok(); } if (!this.mancano.length) this.finite?.(); }
  async lancia(p) {
    const v = ++p.v; Object.assign(p, { stato: 'corre', da: Date.now(), a: null, errore: null, riserva: null, motivo: null, debole: null, ctl: new AbortController() }); this.dice(p);
    try {
      const r = await this.fai(p, this); if (p.v !== v) return;
      Object.assign(p, { stato: 'fatta', esito: r.testo, fonti: r.fonti || [], modello: r.modello || p.modello, debole: r.debole || null, conferma: r.conferma ?? null, errori: r.errori || null, prima: null });
    } catch (e) { if (p.v !== v) return; if (this.ctl.signal.aborted) p.stato = 'ferma'; else this.indietro(p, 'fallita', String(e.message || e).slice(0, 300)); }
    p.a ||= Date.now(); this.dice(p); this.avanza();
  }
  /** Se una parte rifatta non arriva in fondo, torna quella di prima: un tentativo andato male non deve costare ciò che c'era già. */
  indietro(p, stato, errore) { if (p.prima) Object.assign(p, p.prima, { prima: null, stato: 'fatta', vista: firma({ v: p.v, stato: 'fatta' }), errore: errore ? Tr('Il nuovo tentativo non è riuscito, resta quella di prima: ') + errore : null }); else Object.assign(p, { stato, errore }); }
  /** Segnale della singola parte: cade se la si rifà, se la si ferma o se si abbandona tutto. */
  segnale(p) { return AbortSignal.any([this.ctl.signal, p.ctl.signal]); }
  /** Rifà una parte e quelle che ne usavano il risultato. Le altre non si toccano. */
  rifai(p, { nota, modello } = {}) {
    if (nota) p.note.push(String(nota).trim().slice(0, 1500)); if (modello) p.scelto = modello === 'auto' ? null : modello;
    const toccate = [p, ...this.aValle(p)];
    for (const x of toccate) if (x.stato !== 'attesa') {
      if (x.stato === 'fatta') x.prima = { esito: x.esito, fonti: x.fonti, modello: x.modello, riserva: x.riserva, debole: x.debole, da: x.da, a: x.a };
      x.v++; x.ctl?.abort(new Error(Tr('Parte rifatta'))); Object.assign(x, { stato: 'attesa', da: null, a: null, errore: null }); this.dice(x);
    }
    this.avanza(); return toccate;
  }
  ferma(p) { if (finita(p)) return; p.v++; p.ctl?.abort(new Error(Tr('Parte fermata'))); this.indietro(p, 'ferma', null); p.a ||= Date.now(); this.dice(p); this.avanza(); }
  /** Un altro modello per questa parte: se sta lavorando riparte subito, se aspetta vale da quando comincia. */
  cambia(p, modello) { if (p.stato === 'attesa') { p.scelto = modello === 'auto' ? null : modello; this.dice(p); return [p]; } return this.rifai(p, { modello }); }
  /**
   * Aspetta che finiscano tutte. Dopo `ms` bastano quelle pronte, purché ce ne sia almeno una: le altre continuano da sole.
   * Se però mancano solo parti appena cominciate, di solito le conclusioni, aspetta ancora un terzo del tempo: una risposta che cambia idea dopo tre secondi è peggio di una che arriva tre secondi dopo.
   */
  aspetta(ms = 0) {
    if (!this.mancano.length) return Promise.resolve(true);
    return new Promise((ok, no) => {
      let scaduto = false, t; const via = () => { clearTimeout(t); no(this.ctl.signal.reason || new Error(Tr('Interrotto'))); }; if (this.ctl.signal.aborted) return via();
      this.attese.push({ pronta: () => !this.mancano.length || scaduto && this.parti.some(p => p.stato === 'fatta'), ok: () => { clearTimeout(t); this.ctl.signal.removeEventListener('abort', via); ok(!this.mancano.length); } });
      this.ctl.signal.addEventListener('abort', via, { once: true }); const scade = () => { scaduto = true; this.controlla(); }, quasi = () => { const l = this.mancano; return l.every(p => p.stato === 'corre') ? Math.min(...l.map(p => p.da)) + ms / 3 - Date.now() : 0; };
      if (ms) t = setTimeout(() => { const resto = quasi(); if (resto > 0 && resto < Infinity) t = setTimeout(scade, resto); else scade(); }, ms);
    });
  }
  abbandona(motivo) { if (this.ctl.signal.aborted) return; this.ctl.abort(motivo || new Error(Tr('Interrotto'))); for (const p of this.parti) if (!finita(p)) { p.v++; this.indietro(p, 'ferma', null); p.a ||= Date.now(); this.dice(p); } this.salva(); vivi.delete(this.id); }
  salva() { if (this.msg) archivio.salva(this.msg, { id: this.id, conv: this.conv, agente: this.agente, origine: this.origine, richiesta: this.richiesta, note: this.note, parti: this.parti.map(({ ctl, prima, noto, ...p }) => p) }); }
  /** Dal salvataggio. Ciò che era a metà quando il programma si è chiuso risulta fermo, pronto da rifare. */
  static riapri(msg, fai) {
    const gia = [...vivi.values()].find(p => p.msg === msg); if (gia) return gia; const d = archivio.leggi(msg); if (!d) throw new Error(Tr('Non ho più i dettagli di questo lavoro'));
    const p = new Piano({ ...d, fai, msg }); p.note = d.note || []; p.parti = d.parti.map(x => ({ ...x, stato: finita(x) ? x.stato : 'ferma' })); p.vedi(p.parti); return p;
  }
}
/** Il lavoro ancora aperto in una conversazione, se c'è. */
export const inCorso = conv => [...vivi.values()].findLast(p => p.conv === conv && p.inCorso && !p.ctl.signal.aborted);
export const fermaPiani = (conv, motivo) => { let n = 0; for (const p of [...vivi.values()]) if ((!conv || p.conv === conv) && p.inCorso) { p.abbandona(motivo || new Error(Tr('Interrotto'))); n++; } return n; };
