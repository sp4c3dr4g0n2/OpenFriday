// Chiedere da KRunner (Alt+Spazio): "friday che tempo fa domani", "protocollo cinema". Spento finché non lo accendi: KDE vuole un file suo, e quel file lo scrive e lo toglie solo questo modulo.
import { Tr } from './lingua.js';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import dbus from 'dbus-next'; import { cfg, salva, CASA } from './config.js'; import { connetti, seCade } from './schermi.js'; import { lista as protocolli, riconosci } from './protocolli.js'; import { piatto } from './util.js';
const NOME = 'org.openfriday.krunner', DOVE = '/krunner', posto = () => path.join(process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local/share'), 'krunner/dbusplugins/openfriday.desktop');
const nomi = () => cfg.agenti.map(a => a.nome), senza = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** L'icona dentro il pacchetto non la vede nessun altro programma: se ne tiene una copia fuori. */
const icona = () => { const f = path.join(CASA, 'icona.png'); try { if (!fs.existsSync(f)) fs.writeFileSync(f, fs.readFileSync(new URL('../ui/dist/icona-192.png', import.meta.url))); return f; } catch { return 'openfriday-desktop'; } };
const file = () => Tr`[Desktop Entry]\nName=OpenFriday\nComment=Fai una domanda ai tuoi agenti o avvia un protocollo\nIcon=${icona()}\nType=Service\nX-KDE-ServiceTypes=Plasma/Runner\nX-KDE-PluginInfo-Name=openfriday\nX-KDE-PluginInfo-EnabledByDefault=true\nX-Plasma-API=DBus\nX-Plasma-DBusRunner-Service=${NOME}\nX-Plasma-DBusRunner-Path=${DOVE}\nX-Plasma-Request-Actions-Once=true\nX-Plasma-Runner-Min-Letter-Count=4\n`;
let su, acceso = false, collegato;
/** Risponde solo a chi comincia con il nome di un agente o con "protocollo": le altre ricerche di KRunner restano pulite. */
export function trova(q) {
  q = String(q || '').trim().slice(0, 500); const m = q.match(new RegExp(`^(${nomi().map(senza).join('|')})[\\s,:]+(.{2,})$`, 'isu')), r = [];
  if (m) { const a = cfg.agenti.find(x => piatto(x.nome) === piatto(m[1])), t = m[2].trim(); if (a && t) r.push({ id: `c:${a.id}:${t}`, testo: t, sotto: Tr`Chiedi a ${a.nome}`, forza: 1 }); }
  const p = /^protocoll?o?\b/i.test(q) || / protocol$/i.test(q) || m && /protocol/i.test(m[2]) ? riconosci(q) : null; if (p) r.unshift({ id: 'p:' + p.id, testo: Tr('Protocollo ') + p.nome, sotto: `${p.passi.length} ${p.passi.length === 1 ? Tr('passo') : Tr('passi')}`, forza: 1 });
  else if (/^protocol(lo)?\b/i.test(q)) { const c = piatto(q).replace(/^protocol(lo)?\s*/, ''); r.push(...protocolli().filter(x => piatto(x.nome).startsWith(c)).slice(0, 6).map(x => ({ id: 'p:' + x.id, testo: Tr('Protocollo ') + x.nome, sotto: `${x.passi.length} ${x.passi.length === 1 ? Tr('passo') : Tr('passi')}`, forza: 0.8 }))); }
  return r;
}
export function scegli(id) { const [t, a, ...r] = String(id).split(':'); if (t === 'p') return su?.({ protocollo: +a }); const c = r.join(':'); if (t === 'c' && cfg.agenti.some(x => x.id === a) && c) su?.({ agente: a, chiede: c.slice(0, 500) }); }
class Porta extends dbus.interface.Interface {
  Actions() { return []; }
  Match(q) { try { return trova(q).map(x => [x.id, x.testo, icona(), 100, x.forza, { subtext: new dbus.Variant('s', x.sotto) }]); } catch { return []; } }
  Run(id) { try { scegli(id); } catch {} }
  Teardown() {}
}
Porta.configureMembers({ methods: { Actions: { inSignature: '', outSignature: 'a(sss)' }, Match: { inSignature: 's', outSignature: 'a(sssida{sv})' }, Run: { inSignature: 'ss', outSignature: '' }, Teardown: { inSignature: '', outSignature: '' } } });
let porta; async function apri() { const b = await connetti(); if (collegato === b) return; const n = await b.requestName(NOME, 4); if (n !== 1 && n !== 4) throw new Error(Tr('Un\'altra copia di OpenFriday risponde già a KRunner')); b.export(DOVE, porta ||= new Porta('org.kde.krunner1')); collegato = b; acceso = true; }
async function chiudi() { acceso = false; const b = collegato; collegato = null; if (b) { try { b.unexport(DOVE, porta); await b.releaseName(NOME); } catch {} } }
seCade(() => { if (!acceso) return; collegato = null; setTimeout(() => acceso && apri().catch(() => {}), 6000).unref(); });
export const stato = () => ({ attivo: !!cfg.krunner?.attivo, risponde: !!collegato, installato: fs.existsSync(posto()) });
export async function imposta(si) {
  const f = posto(); if (si) { await apri(); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, file()); } else { await chiudi(); fs.rmSync(f, { force: true }); }
  cfg.krunner = { attivo: !!si }; salva(); return stato();
}
/** All'avvio il file si riscrive solo se l'avevi acceso. */
export async function avvia(f) { su = f; if (!process.env.OPENFRIDAY_HOME) fs.rmSync(path.join(path.dirname(posto()), 'openfryday.desktop'), { force: true }); // il file con il nome di prima
  if (!cfg.krunner?.attivo) return; await apri(); if (!fs.existsSync(posto())) { fs.mkdirSync(path.dirname(posto()), { recursive: true }); fs.writeFileSync(posto(), file()); } }
export const ferma = chiudi;
