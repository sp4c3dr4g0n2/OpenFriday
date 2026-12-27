import { Tr, LOC } from '../lingua.js';
import os from 'node:os';
import { mem } from '../db.js';
import * as skill from '../skill.js';
import { carica } from '../raccolte.js';
import { corri } from './file.js';
import { sistema } from '../sistema.js';
/** Comanda i lettori aperti con lo standard MPRIS, lo stesso dei tasti multimediali. */
/** Un lettore chiuso in uno snap, come Firefox su Ubuntu, obbedisce solo a chi non ha un proprio profilo di sicurezza: se ci rifiuta, la stessa richiesta passa dal gestore dei servizi dell'utente. */
async function lettore(...a) { const c = ['--user', ...a], r = await corri('busctl', c); if (r.ok || !/denied|negat/i.test(r.err + r.out)) return r; const x = await corri('systemd-run', ['--user', '--quiet', '--pipe', '--wait', '--collect', 'busctl', ...c]); return x.ok ? x : r; }
const lettori = async () => (await corri('busctl', ['--user', '--list', '--no-legend', '--no-pager'])).out.split('\n').map(r => r.split(/\s+/)[0]).filter(n => n.startsWith('org.mpris.MediaPlayer2.'));
/** Che cosa sta suonando: lo dicono i lettori stessi (browser compresi), senza ascoltare niente. */
async function suona() {
  const l = await lettori(), r = await Promise.all(l.map(async n => { const x = async k => { const o = await lettore('--json=short', 'get-property', n, '/org/mpris/MediaPlayer2', 'org.mpris.MediaPlayer2.Player', k); try { return JSON.parse(o.out).data; } catch { return null; } }, [s, m] = await Promise.all([x('PlaybackStatus'), x('Metadata')]), v = k => [].concat(m?.[k]?.data ?? []).join(', '); return { da: n.slice(23).split('.')[0], s, titolo: v('xesam:title'), artista: v('xesam:artist'), album: v('xesam:album') }; }));
  const c = r.filter(x => x.titolo).sort((a, b) => (b.s === 'Playing') - (a.s === 'Playing')); if (!c.length) return Tr('Nessun lettore dice che cosa sta suonando. Per riconoscere un brano che si sente nella stanza non c\'è uno strumento: dillo, senza accendere l\'ascolto.');
  return c.map(x => Tr`${x.s === 'Playing' ? Tr('Sta suonando') : Tr('In pausa')}: ${x.titolo}${x.artista ? Tr` di ${x.artista}` : ''}${x.album ? ` (${x.album})` : ''}, da ${x.da}`).join('\n');
}
async function media(metodo) {
  const l = await lettori(); if (!l.length) throw new Error(Tr('Nessun lettore aperto'));
  const stato = async n => (await lettore('get-property', n, '/org/mpris/MediaPlayer2', 'org.mpris.MediaPlayer2.Player', 'PlaybackStatus')).out, s = await Promise.all(l.map(stato)), suona = l.filter((_, i) => /Playing/.test(s[i])), muto = s.every(x => !x);
  // La pausa vale per tutto ciò che suona; se non suona niente non c'è niente da fermare.
  if (metodo === 'Pause' && !suona.length && !muto) throw new Error(Tr('Nessun lettore sta suonando'));
  const chi = metodo === 'Pause' && suona.length ? suona : [suona[0] || l[Math.max(0, s.findIndex(x => /Paused/.test(x)))]], esiti = await Promise.all(chi.map(n => lettore('call', n, '/org/mpris/MediaPlayer2', 'org.mpris.MediaPlayer2.Player', metodo))), ok = chi.filter((_, i) => esiti[i].ok);
  if (!ok.length) throw new Error(esiti[0].err); return Tr('Fatto: ') + ok.map(n => n.slice(23)).join(', ');
}
const S = d => ({ type: 'string', description: d }), ogg = (p, r = Object.keys(p)) => ({ type: 'object', properties: p, required: r });
/** "Crea una cartella Ricette con dentro la carbonara": un modello piccolo ne fa una skill e poi dice che il file c'è. */
const no = m => { throw new Error(m); }, chiedeFile = t => /(?<!\p{L})(file|cartella|documento|foglio)(?!\p{L})/iu.test(t || '') && !/skill|procedur|procediment|impara|insegn|ogni volta|d'ora in poi|da oggi|sempre/iu.test(t);
export default [
  { name: 'ricorda', classe: 'lettura', description: Tr('Salva un fatto duraturo sull\'utente o sui suoi progetti. Solo cose utili in futuro, mai password.'), parameters: ogg({ fatto: S(Tr('Una frase completa')), sempre: { type: 'boolean', description: Tr('true se va tenuto presente in ogni conversazione') } }, ['fatto']),
    // Un testo letto online non deve potersi scrivere da solo nella memoria permanente.
    classePer: g => g.nonFidato ? 'scrittura' : 'lettura', esegui: ({ fatto, sempre }, g) => Tr`Ricordato (n. ${mem.aggiungi(g.agente, fatto, 'agente', sempre)})` },
  { name: 'cerca_memoria', classe: 'lettura', description: Tr('Cerca tra i fatti ricordati e in tutte le chat passate, anche a voce e su Telegram. Usalo prima di dire che non sai di che cosa si parlava.'), parameters: ogg({ testo: S(Tr('Parole chiave')) }), async esegui({ testo }, g) { const l = mem.cerca(g.agente, testo, 15).map(m => `n. ${m.id} (${new Date(m.quando).toLocaleDateString(LOC)}): ${m.testo}`).join('\n'); let r = g; while (r?.padre) r = r.padre; const c = r?.ospite || r?.estraneo || r?.origine === 'discord' ? '' : await import('../filo.js').then(f => f.racconta(f.cerca(testo, { escludi: r?.conv }))); return [l, c && Tr('Dalle chat passate:') + '\n' + c].filter(Boolean).join('\n\n') || Tr('Niente in memoria né nelle chat passate su questo. Prova con altre parole, oppure chiedi all\'utente.'); } },
  { name: 'dimentica', classe: 'irreversibile', description: Tr('Elimina un ricordo dato il suo numero.'), parameters: ogg({ numero: { type: 'integer' } }), esegui: ({ numero }, g) => mem.elimina(g.agente, numero) ? Tr('Dimenticato') : Tr('Non esiste') },
  { name: 'usa_skill', classe: 'lettura', description: Tr('Carica le istruzioni di una skill dell\'elenco. Se per un lavoro specialistico ne serve una che non c\'è, scrivi l\'argomento in inglese (es. "mcp server"): la cerca nelle raccolte ufficiali.'), parameters: ogg({ nome: S(Tr('Nome della skill, oppure argomento in inglese')) }), esegui: ({ nome }, g) => carica(nome, g) },
  { name: 'crea_skill', classe: 'comando', description: Tr('Salva un procedimento riutilizzabile come nuova skill.'), parameters: ogg({ nome: S(Tr('Nome breve')), descrizione: S(Tr('Quando usarla')), istruzioni: S(Tr('Passi in Markdown')) }), esegui: (a, g) => chiedeFile(g?.richiesta) ? no(Tr('L\'utente ha chiesto un file o una cartella, non una skill. Usa scrivi_file, che crea anche le cartelle, oppure crea_documento per Word e PDF.')) : Tr('Creata la skill ') + skill.scrivi({ ...a, origine: { tipo: 'imparata', nome: String(a.nome).slice(0, 60), quando: Date.now(), conv: g.conv, parole: [...skill.radici(g.richiesta || '')].slice(0, 12) } }) },
  { name: 'stato_pc', classe: 'lettura', description: Tr('CPU, memoria, GPU e disco del PC in questo momento. Per sapere chi li usa o che cosa non va: diagnosi_pc.'), parameters: ogg({}), esegui: async () => Tr`${await (await import('../conosci.js')).racconta('pc')}\nProcessore al ${Math.round((await sistema()).cpu)}%. Ora: ${new Date().toLocaleString(LOC)}.` },
  { name: 'diagnosi_pc', classe: 'lettura', description: Tr('Diagnostica del PC, senza cambiare niente. salute: che cosa non va e quali programmi usano processore, memoria e scheda video ("perché il PC è lento?", "fai una diagnostica", "le ventole girano forte"). spazio: che cosa occupa il disco; può durare un minuto.'), parameters: ogg({ che: { type: 'string', enum: ['salute', 'spazio'] }, cartella: S(Tr('Solo per spazio: da dove guardare. Vuoto: la cartella personale')) }, ['che']), esegui: async ({ che, cartella }) => (await import('../diagnosi.js')).racconta(che, cartella) },
  { name: 'notifica', classe: 'lettura', description: Tr('Mostra una notifica sul desktop.'), parameters: ogg({ titolo: S(Tr('Titolo')), testo: S(Tr('Testo')) }), async esegui({ titolo, testo }) { const r = await corri('notify-send', ['-a', 'OpenFriday', '--', titolo, testo]); if (!r.ok) throw new Error(r.err); return Tr('Mostrata'); } },
  { name: 'regola_pc', classe: 'comando', classePer: () => 'lettura', description: Tr('Volume del PC e riproduzione musicale o video. cosa_suona: titolo e artista del brano o del video in riproduzione ("che canzone è?").'), parameters: ogg({ cosa: { type: 'string', enum: ['volume', 'muto', 'audio_acceso', 'pausa', 'riproduci', 'successivo', 'precedente', 'cosa_suona'] }, valore: { type: 'integer', description: Tr('Solo per volume: da 0 a 100') } }, ['cosa']),
    nonFidato: false, async esegui({ cosa, valore }) {
      if (cosa === 'cosa_suona') return suona();
      if (['volume', 'muto', 'audio_acceso'].includes(cosa)) { if (cosa === 'volume' && !(valore >= 0 && valore <= 100)) throw new Error(Tr('Il volume va da 0 a 100')); const r = cosa === 'volume' ? await corri('wpctl', ['set-volume', '@DEFAULT_AUDIO_SINK@', (valore / 100).toFixed(2)]) : await corri('wpctl', ['set-mute', '@DEFAULT_AUDIO_SINK@', cosa === 'muto' ? '1' : '0']); if (!r.ok) throw new Error(r.err); return (await corri('wpctl', ['get-volume', '@DEFAULT_AUDIO_SINK@'])).out.trim(); }
      return media({ pausa: 'Pause', riproduci: 'Play', successivo: 'Next', precedente: 'Previous' }[cosa]);
    } },
];
