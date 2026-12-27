// Telegram e Discord. Risponde solo agli utenti nell'elenco: elenco vuoto = nessuno. Capisce testo, foto, documenti e messaggi vocali.
import { Tr } from './lingua.js';
import fs from 'node:fs'; import path from 'node:path'; import WebSocket from 'ws';
import { cfg, pulisci } from './config.js';
import { conv } from './db.js';
import { bus, emetti } from './bus.js';
import { parla, ferma, attivi } from './agente.js';
import { accogli } from './documenti.js';
import { trascrivi } from './dettatura.js';
import { corri } from './strumenti/file.js';
import { rispondi, sensibile } from './regole.js'; import { immagine } from './ologrammi.js'; import { lascia } from './providers/index.js';
import { azione, dettagli } from './nomi.js';
const stato = { telegram: { stato: 'spento' }, discord: { stato: 'spento' } }; export const statoBot = () => stato;
const segna = (b, s, errore) => { stato[b] = { stato: s, errore: errore && pulisci(errore).slice(0, 200) }; emetti('bot', { bot: b, ...stato[b] }); };
const dormi = ms => new Promise(r => setTimeout(r, ms));
const invii = new Map();                       // conversazione → funzione che risponde in quella chat
/** Divide un testo lungo senza spezzare a metà un blocco di codice. */
export const spezza = (t, n) => { const r = []; n -= 12; while (t.length > n) { let i = t.lastIndexOf('\n', n); if (i < n / 2) i = n; let a = t.slice(0, i); t = t.slice(i).replace(/^\n/, ''); if ((a.match(/```/g) || []).length % 2) { a += '\n```'; t = '```\n' + t; } r.push(a); } if (t) r.push(t); return r; };
/** Markdown → il poco HTML che Telegram accetta. Codice e tabelle restano allineati. */
export function perTelegram(t) {
  const c = x => x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'), pezzi = [], tieni = h => `\u0001${pezzi.push(h) - 1}\u0001`;
  t = t.replace(/```([\w+-]*)\n?([\s\S]*?)```/g, (_, l, x) => tieni(`<pre>${c(x.replace(/\n$/, ''))}</pre>`)).replace(/(?:^\|.*\|[ \t]*(?:\n|$)){2,}/gm, x => tieni(`<pre>${c(x.replace(/^\|[\s|:-]+\|[ \t]*\n/gm, '').trimEnd())}</pre>`) + '\n').replace(/`([^`\n]+)`/g, (_, x) => tieni(`<code>${c(x)}</code>`));
  t = c(t).replace(/^\s{0,3}#{1,6}\s+(.+)$/gm, (_, x) => `<b>${x.replace(/\*\*/g, '')}</b>`).replace(/\*\*(?=\S)([^*\n]+?)\*\*/g, '<b>$1</b>').replace(/(^|[\s(])\*(?=\S)([^*\n]+?)\*(?=[\s).,;:!?]|$)/gm, '$1<i>$2</i>').replace(/(^|[\s(])_(?=\S)([^_\n]+?)_(?=[\s).,;:!?]|$)/gm, '$1<i>$2</i>').replace(/\[([^\]\n]+)\]\((https?:\/\/[^)\s"]+)\)/g, '<a href="$2">$1</a>').replace(/^(\s*)[-*]\s+/gm, '$1• ');
  return t.replace(/\u0001(\d+)\u0001/g, (_, i) => pezzi[i]);
}
/* ---------- un messaggio alla volta per conversazione ---------- */
const code = new Map(), fermate = new Map();
// Chi scrive due frasi di fila riceve due risposte, non un errore.
async function inFila(id, f) { const mio = Date.now(), prima = code.get(id) || Promise.resolve(), n = prima.catch(() => {}).then(async () => { for (let i = 0; attivi.has(id) && i < 1200; i++) await dormi(250); if ((fermate.get(id) || 0) >= mio) return; return f(); }); code.set(id, n); try { return await n; } finally { if (code.get(id) === n) code.delete(id); } }
/** Un vocale diventa testo qui sul PC, con lo stesso riconoscitore della dettatura. */
async function ascolta(b) { const r = await corri('ffmpeg', ['-v', 'error', '-i', 'pipe:0', '-t', '600', '-f', 's16le', '-ar', '16000', '-ac', '1', 'pipe:1'], { ingresso: b, encoding: 'buffer', timeout: 60000, maxBuffer: 64 << 20 }); if (!r.ok) throw new Error(Tr('Non riesco ad ascoltare questo vocale')); return (await trascrivi(Buffer.from(r.out))).trim(); }
/** Allegati di un messaggio, già divisi per ciò che servono: immagini da guardare, documenti da leggere, voce da trascrivere. */
async function apparecchia(allegati, prendi) {
  const r = { images: [], documenti: [], detto: '' }; for (const a of allegati.slice(0, 6)) { if (a.byte > 20e6) throw new Error(Tr`${a.nome || Tr('Il file')} supera 20 MB`); const b = await prendi(a);
    if (/^image\/(jpeg|png|webp)$/.test(a.mime)) r.images.push({ mime: a.mime, data: b.toString('base64') }); else if (/^audio\//.test(a.mime)) r.detto += (r.detto && ' ') + await ascolta(b); else r.documenti.push(await accogli({ nome: a.nome || 'documento', data: b.toString('base64') })); } return r;
}

const DA_CONSEGNARE = /\.(docx|pdf|xlsx|pptx|odt|ods|csv|stl|obj|png|jpe?g|webp|svg|gif|md|txt|zip|ics|mp3|wav|ogg|mp4)$/i;
/** Chi scrive dal telefono non ha davanti il PC: ciò che è stato creato per lui gli arriva nella chat. */
async function consegne(x, consegna, invia) {
  for (const o of x?.ologrammi || []) try { await consegna({ nome: o.titolo.replace(/[\\/:*?"<>|]+/g, ' ') + '.png', dati: immagine(o.id), foto: true, testo: o.titolo }); } catch {}
  for (const f of (x?.file || []).filter(f => DA_CONSEGNARE.test(f) && !sensibile(f)).slice(0, 5)) try { const s = fs.statSync(f); if (s.size > 45e6) { await invia(Tr`${path.basename(f)} è troppo grande per la chat: lo trovi sul PC.`); continue; } await consegna({ nome: path.basename(f), dati: fs.readFileSync(f), foto: /\.(png|jpe?g)$/i.test(f) && s.size < 9e6 }); } catch (e) { if (e.code !== 'ENOENT') await invia(Tr`Non sono riuscito a mandarti ${path.basename(f)}: è sul PC.`).catch(() => {}); }
}

/** Lo stato del PC e dei lavori, senza chiederlo a un modello. */
async function racconto() {
  const { sistema } = await import('./sistema.js'), s = await sistema(), gb = n => (n / 1e9).toFixed(0), { lista, VIVI, STATI } = await import('./obiettivi.js'), o = lista().filter(x => VIVI.includes(x.stato));
  return [Tr`**PC**: processore ${Math.round(s.cpu)}%, memoria ${gb(s.ramUsata)} GB su ${gb(s.ram)}, disco ${gb(s.discoLibero)} GB liberi`, s.gpu && Tr`**Scheda video**: ${s.gpu.uso}%, ${s.gpu.gradi}°C, memoria ${gb(s.gpu.vramUsata)} GB su ${gb(s.gpu.vram)}`, s.modelli.length && Tr`**Modelli aperti**: ${s.modelli.map(m => m.nome).join(', ')}`, attivi.size ? (attivi.size === 1 ? Tr('**Lavori in corso**: uno') : Tr`**Lavori in corso**: ${attivi.size}`) : Tr('**Lavori in corso**: nessuno'), ...o.slice(0, 8).map(x => Tr`**${x.titolo}**: ${STATI[x.stato]}${x.domanda ? Tr`. Chiede: ${x.domanda}` : ''}`)].filter(Boolean).join('\n');
}
/** La Mini App dalla chat: chi è fuori casa la accende, la apre e ci collega il telefono senza passare dal PC. */
async function pagina(testo, invia) {
  const m = await import('./mini.js'), tel = /telefono/.test(testo); let s = m.stato(); if (/^\/spegni_app/.test(testo)) { await m.imposta({ attiva: false }); return invia(Tr('Spenta: l\'indirizzo non esiste più.')); }
  if (tel && /^\/telefono/.test(testo)) { const v = (await import('./voip/index.js')).stato(); await invia(v.stato === 'pronto' && v.tu ? Tr`Il telefono è collegato: chiamo ${v.tu}.` : Tr('Per farti squillare il telefono uso Linphone, un\'app gratuita.\n\n1. Crea due account su https://subscribe.linphone.org/register: uno per te e uno per me.\n2. Installa Linphone ed entra con il tuo.\n3. Apri OpenFriday dal pulsante qui sotto e scrivi lì i due nomi e la password del mio account.\n\nLa password scrivila solo in quella pagina, non in questa chat.')); }
  if (!s.attiva) {
    if (!s.possibile) return invia(Tr('Su questo tipo di PC il collegamento non è disponibile')); if (!/^\/accendi_app/.test(testo)) return invia(Tr`La Mini App è spenta. Se la accendi, il PC ${s.scaricato ? '' : Tr`scarica cloudflared, il programma di collegamento di Cloudflare (${Math.round(s.peso / 1e6)} MB), e `}apre un indirizzo temporaneo in cui entra solo chi è autorizzato in questo bot. Cloudflare gestisce il collegamento e tecnicamente può leggerne il traffico. Si spegne con /spegni_app.`, [[Tr('Accendila'), '/accendi_app' + (tel ? ' telefono' : '')]]);
    await invia(Tr('La accendo: ci vuole circa mezzo minuto.')); await m.imposta({ attiva: true });
  }
  for (let i = 0; i < 300 && !(s = m.stato()).url && s.attiva; i++) await dormi(400); if (!s.url) return invia(s.errore ? Tr`${s.errore}. Riprovo da sola.` : Tr('Il collegamento si sta preparando: riprova tra qualche secondo.'));
  return invia(Tr('Eccola. La trovi sempre anche nel pulsante accanto a dove scrivi.'), [[tel ? Tr('Collega il telefono') : Tr('Apri OpenFriday'), { url: s.url + (tel ? '/?vai=telefono' : '') }]]);
}
async function ricevi(bot, chat, utente, testo, invia, { allegati = [], prendi, consegna, scrivendo = () => {} } = {}) {
  const autorizzato = cfg.bot[bot].utenti.map(String).includes(String(utente));
  if (/^\/(id|start)\b/.test(testo)) return invia(Tr`Il tuo ID è ${utente}.` + (autorizzato ? Tr(' Sei autorizzato.') : Tr(' Aggiungilo in OpenFriday → Impostazioni → Telegram e Discord per potermi parlare.')));
  if (!autorizzato) return;                    // silenzio: un estraneo non deve sapere cosa c'è dietro
  let m, id = `${bot}:${chat}`; if (!conv.leggi(id)) conv.nuova(cfg.agente, bot, id, `${bot === 'telegram' ? 'Telegram' : 'Discord'} · ${chat}`); invii.set(id, invia);
  if ((m = testo.match(/^\/(si|sì|yes|no)\s+(\w+)/i))) return invia(rispondi(m[2], m[1].toLowerCase() !== 'no', false, id) ? Tr('Va bene.') : Tr('Richiesta scaduta o inesistente.'));
  if (/^\/(ferma|stop)\b/.test(testo)) { fermate.set(id, Date.now()); return invia(ferma(id) || code.has(id) ? Tr('Mi fermo.') : Tr('Non stavo facendo nulla.')); }
  if (/^\/(ferma_tutto|riparti)\b/.test(testo)) { const a = await import('./arresto.js'); if (/^\/riparti/.test(testo)) return invia(a.riparti() ? Tr('Si riparte.') : Tr('Non era fermo niente.')); a.arresta(bot); return invia(Tr('Tutto fermo: niente parte più da solo. Per ripartire scrivi /riparti.')); }
  if (/^\/(apri|telefono|accendi_app|spegni_app)\b/.test(testo) && bot === 'telegram') return pagina(testo, invia).catch(e => invia(Tr('Qualcosa è andato storto: ') + pulisci(e.message)));
  if (/^\/stato\b/.test(testo)) return invia(await racconto());
  if (/^\/schermate\b/.test(testo) && consegna) { scrivendo(); try { const [{ schermata }, { monitor }] = await Promise.all([import('./strumenti/desktop.js'), import('./schermi.js')]); for (const k of await monitor()) { const f = await schermata(k.nome, 1920); await consegna({ nome: 'schermo.jpg', dati: Buffer.from(f.data, 'base64'), foto: true, testo: f.che }); } } catch (e) { await invia(Tr('Qualcosa è andato storto: ') + pulisci(e.message)); } return; }
  if (!testo && !allegati.length) return invia(Tr('Capisco testo, foto, documenti e messaggi vocali.'));
  await inFila(id, async () => {
    scrivendo(); const t = setInterval(scrivendo, 4500); try {
      const { detto, images, documenti } = allegati.length ? await apparecchia(allegati, prendi) : { images: [], documenti: [] }; if (detto) await invia(Tr`_Ho sentito: ${detto.replace(/_/g, ' ')}_`); const tutto = [testo, detto].filter(Boolean).join('\n\n'); if (!tutto && !images.length && !documenti.length) return invia(Tr('Nel vocale non ho sentito parole.'));
      await invia((await parla({ conv: id, testo: tutto || (documenti.length ? Tr('Riassumi i punti importanti.') : Tr('Guarda questa immagine.')), images, documenti, origine: bot })) || Tr('(nessuna risposta)')); if (consegna) await consegne(conv.messaggi(id).at(-1)?.extra, consegna, invia);
    } catch (e) { await invia(Tr('Qualcosa è andato storto: ') + pulisci(e.message)); } finally { clearInterval(t); }
  });
}
bus.on('evento', e => { if (e.tipo === 'consenso' && invii.has(e.conv)) invii.get(e.conv)(Tr`Serve il tuo consenso: ${e.motivo}.\n${azione(e.strumento)}\n\`\`\`\n${dettagli(e.args, 1200).replace(/```/g, "'''")}\n\`\`\`\n/si ${e.id}   oppure   /no ${e.id}`, [[Tr('Consenti'), Tr`/si ${e.id}`], [Tr('Rifiuta'), `/no ${e.id}`]]).catch(() => {}); });

const TG = () => process.env.OPENFRIDAY_TELEGRAM || 'https://api.telegram.org';
const apiT = async (token, m, b, s = 60000) => { const r = await (await fetch(`${TG()}/bot${token}/${m}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b), signal: AbortSignal.timeout(s) })).json(); if (!r.ok) throw Object.assign(new Error(r.description || 'errore'), { codice: r.error_code }); return r.result; };
/** Se Telegram non accetta la formattazione, il messaggio parte comunque come testo semplice. */
async function inviaT(token, chat, testo, tasti) {
  const p = spezza(testo, 4000); for (const [i, x] of p.entries()) { const base = { chat_id: chat, link_preview_options: { is_disabled: true }, ...(tasti && i === p.length - 1 ? { reply_markup: { inline_keyboard: [tasti.map(([text, x]) => x.url ? { text, web_app: { url: x.url } } : { text, callback_data: x })] } } : {}) };
    await apiT(token, 'sendMessage', { ...base, text: perTelegram(x), parse_mode: 'HTML' }).catch(e => { if (e.codice !== 400) throw e; return apiT(token, 'sendMessage', { ...base, text: x }); }); }
}
/** Foto, vocali e file: Telegram dà un codice, il contenuto si scarica a parte. */
const allegatiT = m => [m.photo?.length && { file: m.photo.at(-1).file_id, byte: m.photo.at(-1).file_size, mime: 'image/jpeg' }, m.voice && { file: m.voice.file_id, byte: m.voice.file_size, mime: 'audio/ogg' }, m.audio && { file: m.audio.file_id, byte: m.audio.file_size, mime: 'audio/mpeg' }, m.document && { file: m.document.file_id, byte: m.document.file_size, mime: m.document.mime_type || '', nome: m.document.file_name }].filter(Boolean);
async function spedisci(token, chat, { nome, dati, foto, testo }) { const f = new FormData(); f.set('chat_id', String(chat)); if (testo) f.set('caption', testo.slice(0, 1000)); f.set(foto ? 'photo' : 'document', new Blob([dati]), nome); const r = await (await fetch(`${TG()}/bot${token}/${foto ? 'sendPhoto' : 'sendDocument'}`, { method: 'POST', body: f, signal: AbortSignal.timeout(120000) })).json(); if (!r.ok) throw new Error(r.description || 'errore'); }
/** Un file nella chat di una persona autorizzata: serve alla Mini App, che dentro Telegram non può scaricare. */
export async function mandaFile(utente, f) { const { attivo, token, utenti } = cfg.bot.telegram; if (!attivo || !token || !utenti.map(String).includes(String(utente))) throw new Error(Tr('il bot non è configurato')); const s = fs.statSync(f); if (s.size > 45e6) throw new Error(Tr`${path.basename(f)} è troppo grande per la chat: lo trovi sul PC.`); await spedisci(token, utente, { nome: path.basename(f), dati: fs.readFileSync(f), foto: /\.(png|jpe?g)$/i.test(f) && s.size < 9e6 }); return true; }
/** Il pulsante della Mini App nella chat di ogni persona autorizzata; senza indirizzo torna quello dei comandi. */
export async function bottone(url) { const { token, utenti } = cfg.bot.telegram; if (!token) return; const r = await Promise.allSettled(utenti.map(u => apiT(token, 'setChatMenuButton', { chat_id: +u, menu_button: url ? { type: 'web_app', text: 'OpenFriday', web_app: { url } } : { type: 'commands' } }, 8000))), no = r.find(x => x.status === 'rejected'); if (no && r.every(x => x.status === 'rejected')) throw no.reason; }
const menu = api => Promise.allSettled(cfg.bot.telegram.utenti.map(u => api('setMyCommands', { scope: { type: 'chat', chat_id: +u }, commands: [['apri', Tr('Apri OpenFriday qui dentro')], ['telefono', Tr('Collega Linphone, per farti chiamare')], ['stato', Tr('Come sta il PC e che cosa è in corso')], ['schermate', Tr('Fotografa i monitor adesso')], ['ferma', Tr('Ferma la risposta in corso')], ['ferma_tutto', Tr('Ferma tutto finché non riparti')], ['riparti', Tr('Fai ripartire tutto')]].map(([command, description]) => ({ command, description })) }, 15000)));
let corsaT = 0; async function telegram() {
  const mia = ++corsaT, { attivo, token } = cfg.bot.telegram; if (!attivo || !token) return segna('telegram', 'spento');
  const api = (m, b, s) => apiT(token, m, b, s), prendi = async a => { const f = await api('getFile', { file_id: a.file }), r = await fetch(`${TG()}/file/bot${token}/${f.file_path}`, { signal: AbortSignal.timeout(60000) }); if (!r.ok) throw new Error(Tr('Telegram non mi ha dato il file')); return Buffer.from(await r.arrayBuffer()); };
  let da = 0, pausa = 2000; segna('telegram', 'collegamento');
  while (mia === corsaT) try {
    for (const u of await api('getUpdates', { offset: da, timeout: 25, allowed_updates: ['message', 'callback_query'] })) {
      da = u.update_id + 1; const k = u.callback_query, m = u.message || k?.message, chi = (k || m)?.from?.id; if (!m?.chat || !chi) continue; const invia = (t, tasti) => inviaT(token, m.chat.id, t, tasti);
      if (k && !cfg.bot.telegram.utenti.map(String).includes(String(chi))) continue; if (k) api('answerCallbackQuery', { callback_query_id: k.id }).then(() => api('editMessageReplyMarkup', { chat_id: m.chat.id, message_id: m.message_id })).catch(() => {});
      if (!k && !m.text && !m.caption && !allegatiT(m).length && !m.sticker && !m.video && !m.location && !m.contact) continue; // avvisi di servizio
      const consegna = x => spedisci(token, m.chat.id, x);
      ricevi('telegram', m.chat.id, chi, (k ? k.data : m.text || m.caption || '').trim(), invia, { allegati: k ? [] : allegatiT(m), prendi, consegna, scrivendo: () => { api('sendChatAction', { chat_id: m.chat.id, action: 'typing' }).catch(() => {}); } }).catch(() => {});
    }
    if (mia === corsaT && stato.telegram.stato !== 'collegato') { segna('telegram', 'collegato'); menu(api).catch(() => {}); } pausa = 2000;
  } catch (e) { if (mia !== corsaT) return; segna('telegram', 'errore', e.message); if (e.codice === 401 || e.codice === 404) return; await dormi(pausa); pausa = Math.min(pausa * 2, 60000); }
}
let corsaD = 0, wsD; async function discord() {
  const mia = ++corsaD, { attivo, token } = cfg.bot.discord; wsD?.close(); if (!attivo || !token) return segna('discord', 'spento');
  const rest = process.env.OPENFRIDAY_DISCORD || 'https://discord.com/api/v10', gw = process.env.OPENFRIDAY_DISCORD_WS || 'wss://gateway.discord.gg/?v=10&encoding=json'; let pausa = 2000, io; segna('discord', 'collegamento');
  while (mia === corsaD) {
    const cod = await new Promise(ok => {
      const ws = wsD = new WebSocket(gw); let seq = null, batte, vivo = true; const s = x => ws.readyState === 1 && ws.send(JSON.stringify(x));
      ws.on('error', () => {}); ws.on('close', c => { clearInterval(batte); ok(c); });
      ws.on('message', d => {
        const j = JSON.parse(d); if (j.s) seq = j.s;
        if (j.op === 10) { batte = setInterval(() => { if (!vivo) return ws.terminate(); vivo = false; s({ op: 1, d: seq }); }, j.d.heartbeat_interval); s({ op: 2, d: { token, intents: 512 | 4096 | 32768, properties: { os: 'linux', browser: 'openfriday', device: 'openfriday' } } }); }
        if (j.op === 11) vivo = true; if (j.op === 1) s({ op: 1, d: seq }); if (j.op === 7 || j.op === 9) ws.close(4000);
        if (j.t === 'READY') { io = j.d.user.id; pausa = 2000; segna('discord', 'collegato'); }
        if (j.t === 'MESSAGE_CREATE' && !j.d.author.bot && (!j.d.guild_id || j.d.mentions?.some(u => u.id === io))) {
          const ch = j.d.channel_id, testo = j.d.content.replace(new RegExp(`<@!?${io}>`, 'g'), '').trim();
          const via = (dove, b) => fetch(`${rest}/channels/${ch}/${dove}`, { method: 'POST', headers: { authorization: 'Bot ' + token, 'content-type': 'application/json' }, body: b && JSON.stringify(b), signal: AbortSignal.timeout(20000) }), allegati = (j.d.attachments || []).map(a => ({ url: a.url, byte: a.size, nome: a.filename, mime: (a.content_type || '').split(';')[0] }));
          const prendi = async a => { if (!/^https:\/\/(cdn|media)\.discordapp\.(com|net)\//.test(a.url)) throw new Error(Tr('Allegato non valido')); const r = await fetch(a.url, { signal: AbortSignal.timeout(60000) }); if (!r.ok) throw new Error(Tr('Discord non mi ha dato il file')); return Buffer.from(await r.arrayBuffer()); };
          if (testo || allegati.length) ricevi('discord', ch, j.d.author.id, testo, async t => { for (const x of spezza(t, 1950)) { const r = await via('messages', { content: x, allowed_mentions: { parse: [] } }); if (!r.ok) throw new Error('Discord ' + r.status); } }, { allegati, prendi, consegna: async ({ nome, dati, testo }) => { if (dati.length > 9.5e6) throw new Error(Tr('troppo grande')); const f = new FormData(); f.set('payload_json', JSON.stringify({ content: testo || '', allowed_mentions: { parse: [] } })); f.set('files[0]', new Blob([dati]), nome); const r = await fetch(`${rest}/channels/${ch}/messages`, { method: 'POST', headers: { authorization: 'Bot ' + token }, body: f, signal: AbortSignal.timeout(120000) }); if (!r.ok) throw new Error('Discord ' + r.status); }, scrivendo: () => { via('typing').catch(() => {}); } }).catch(() => {});
        }
      });
    });
    if (mia !== corsaD) return;
    if ([4004, 4013, 4014].includes(cod)) return segna('discord', 'errore', cod === 4014 ? Tr('Attiva "Message Content Intent" nel portale sviluppatori di Discord') : Tr('Token non valido'));
    segna('discord', 'riconnessione'); await dormi(pausa); pausa = Math.min(pausa * 2, 60000);
  }
}
/** Messaggio di propria iniziativa, solo alle persone già autorizzate. */
export async function recapita(testo) {
  const { attivo, token, utenti } = cfg.bot.telegram; if (!attivo || !token || !utenti.length) throw new Error(Tr('il bot non è configurato'));
  for (const u of utenti) await inviaT(token, u, testo);
}
/** Ciò che è partito da qui entra nella conversazione: se rispondi "dimmi di più", l'agente sa di che cosa si parla. */
export const ricordaA = testo => { for (const u of cfg.bot.telegram.utenti) { const id = 'telegram:' + u; if (!conv.leggi(id)) conv.nuova(cfg.agente, 'telegram', id, 'Telegram · ' + u); conv.aggiungi(id, 'user', Tr('(briefing programmato)')); conv.aggiungi(id, 'assistant', testo); for (const m of ['singolo', 'auto', 'sempre']) lascia(`${id}:${m}`); } };
export const avvia = quale => { if (!quale || quale === 'telegram') telegram(); if (!quale || quale === 'discord') discord(); };
export const ferma_ = () => { corsaT++; corsaD++; wsD?.close(); };
