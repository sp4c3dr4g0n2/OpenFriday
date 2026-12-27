// Friday guarda e cambia la propria mappa neurale.
import { Tr } from '../lingua.js';
import * as rete from '../rete.js';
import { piatto } from '../util.js';
const S = d => ({ type: 'string', description: d });
/** I modelli dicono i nomi, non i codici: "Visione", "cerca_web", "Prisma". Se il nome indica una cosa sola, è quella. */
function chi(nome) {
  const n = piatto(nome || '').trim(), l = rete.tutti(); const x = l.find(p => p.id === nome || p.id === 'strumento:' + nome || p.id === 'skill:' + nome) || (/^(friday|jarvis|ultron|coordinatore|coordinator|centro|center|core)$/.test(n) ? { id: rete.CENTRO } : null) || l.find(p => piatto(p.nome) === n); if (x) return x.id;
  const v = l.filter(p => n.length > 2 && (piatto(p.nome).includes(n) || piatto(p.id).includes(n))); if (v.length === 1) return v[0].id; throw new Error(v.length ? Tr`"${nome}" può essere: ${v.slice(0, 8).map(p => p.nome).join(', ')}. Usa il nome esatto` : Tr`Nella mappa non c'è "${nome}". Guardala con cosa="guarda"`);
}
const forza = f => f >= 0.6 ? Tr('forte') : f >= 0.35 ? Tr('medio') : Tr('sottile');
export default [
  { name: 'rete', classe: 'lettura', description: Tr('La tua mappa neurale, solo tua: ogni agente ha la sua. Ci sono i moduli di base, gli strumenti, le skill e i moduli, con i fili che dicono chi lavora con chi. Un filo parte-strumento permette a quella parte di usarlo, un filo tra due parti permette loro di farsi domande, un modulo collegato a te è una parte nuova che puoi far lavorare. Critico e Visione sono di riserva: entrano nella mappa se li colleghi. Guarda la mappa, tira o togli un filo, crea, ritocca o togli un modulo, annulla l\'ultimo cambiamento. alla_base la riporta ai quattro moduli di partenza e toglie tutto il resto: solo se l\'utente lo chiede. Usalo quando l\'utente lo chiede o quando un collegamento ti sarebbe davvero utile più volte.'),
    parameters: { type: 'object', properties: { cosa: { type: 'string', enum: ['guarda', 'collega', 'scollega', 'crea_modulo', 'ritocca_modulo', 'togli_modulo', 'annulla', 'alla_base'] }, da: S(Tr('Nome del primo pezzo, per collega e scollega. Per guarda: il pezzo che interessa')), a: S(Tr('Nome del secondo pezzo')), nome: S(Tr('Nome del modulo, una parola')), compito: S(Tr('Per crea_modulo: istruzioni complete su che cosa sa fare e come deve lavorare. Per ritocca_modulo: quelle nuove')), modello: S(Tr('Facoltativo: il modello con cui deve lavorare, come servizio:nome, oppure auto')), con: { type: 'array', items: { type: 'string' }, description: Tr('Per crea_modulo: gli strumenti e le parti a cui collegarlo. Se non lo dici, li sceglie il programma dal compito') }, perche: S(Tr('Il motivo, in poche parole: lo legge l\'utente')) }, required: ['cosa'] },
    // Se ha appena letto testi altrui, cambiare come è fatto il cervello passa dal consenso come ogni scrittura.
    classePer: (g, a) => a.cosa !== 'guarda' && g.nonFidato ? 'scrittura' : 'lettura',
    async esegui({ cosa, da, a, nome, compito, modello, con, perche }) {
      const n = rete.nomeDi; if (cosa === 'guarda') { const f = rete.fili().sort((x, y) => y.f - x.f), riga = x => `${n(x.a)} — ${n(x.b)}: ${forza(x.f)}${x.bloccato ? Tr(', bloccato dall\'utente') : ''}`; if (da) { const id = chi(da), l = f.filter(x => x.a === id || x.b === id); return l.length ? `${n(id)}\n${l.map(riga).join('\n')}` : Tr`${n(id)} non è collegato a niente`; } const m = rete.moduli(), s = m.filter(x => rete.sciolto(x.id)); return Tr`${f.length} fili. I più forti:\n${f.slice(0, 40).map(riga).join('\n')}` + (m.length ? Tr`\nModuli: ${m.map(x => `${x.nome} (${x.compito.slice(0, 120)})`).join('; ')}` : '') + (s.length ? Tr`\nSciolti, da collegare o togliere: ${s.map(x => x.nome).join(', ')}` : ''); }
      if (cosa === 'collega') { const x = chi(da), y = chi(a), r = rete.collega(x, y, 'friday', perche); return r.gia ? Tr`${n(x)} e ${n(y)} sono già collegati` : Tr`Fatto: ${r.effetto}. Il filo parte sottile e si rinforza se serve.`; }
      if (cosa === 'scollega') { const x = chi(da), y = chi(a); return rete.scollega(x, y, 'friday', perche) ? Tr`Tolto il filo tra ${n(x)} e ${n(y)}` : Tr`${n(x)} e ${n(y)} non erano collegati`; }
      if (cosa === 'crea_modulo') { const l = Array.isArray(con) && con.length ? [...new Set([rete.CENTRO, ...con.map(chi)])] : rete.suggerisci(compito || nome).map(x => x.id), m = rete.crea({ nome, compito, modello, con: l }, 'friday', perche); return Tr`Creato il modulo "${m.nome}", collegato a: ${l.map(n).join(', ')}. Dalla prossima richiesta si può usare in consulta_regioni.`; }
      if (cosa === 'ritocca_modulo') { const id = chi(da || nome), m = rete.ritocca(id, { nome: da && nome || undefined, compito: compito || undefined, modello: modello || undefined }, 'friday', perche); return Tr`Cambiato il modulo "${m.nome}"`; }
      if (cosa === 'togli_modulo') { const id = chi(nome || da), c = n(id); rete.togli(id, 'friday', perche); return Tr`Tolto "${c}"`; }
      if (cosa === 'annulla') { const u = rete.cambiamenti(20).find(x => !x.annullata && x.cosa.fa !== 'annulla'); if (!u) throw new Error(Tr('Non c\'è niente da annullare')); rete.annulla(u.id); return Tr('Rimessa com\'era prima dell\'ultimo cambiamento'); }
      if (cosa === 'alla_base') { const m = await import('../entropia/motore.js'), r = await m.base(); return r.agenti[0].salvata ? Tr('Fatto: restano i quattro moduli di base. La rete di prima è da parte, si riprende dalla scheda Entropia, pagina Mappa.') : Tr('Era già alla base: non c\'era niente da togliere.'); }
      throw new Error(Tr('Non so che cosa fare: ') + cosa);
    } },
];
