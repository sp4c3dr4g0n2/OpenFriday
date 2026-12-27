// Fermare tutto. Interrompe ciò che è in corso e, finché non dici di ripartire, niente parte da solo: battito, obiettivi, compiti programmati, automazioni, telefonate, modifiche al codice.
// Resta acceso solo ciò che hai chiesto tu e non agisce: i messaggi che scrivi a mano, i promemoria, le registrazioni. Lo stato sopravvive al riavvio.
import { cfg, salva } from './config.js'; import { emetti } from './bus.js'; import { attivi, ferma as fermaChat } from './agente.js'; import { fermaPiani } from './parti.js'; import { chiudiTutte } from './providers/gemini-live.js';
import * as proto from './protocolli.js'; import * as ob from './obiettivi.js'; import * as ricerche from './ricerca.js'; import * as chiamate from './chiamate.js'; import * as nav from './navigatore.js'; import * as memoria from './memoria.js'; import * as migliora from './migliora.js'; import * as esperienza from './esperienza.js'; import * as cantiere from './rinnovo/cantiere.js';
const altri = new Set(); /** Chi fa altro da solo si iscrive qui: `ferma` restituisce quante cose ha interrotto. */ export const conta = (ferma, riprendi) => altri.add({ ferma, riprendi });
export function arresta(perche = 'utente') {
  cfg.fermo = { quando: Date.now(), perche }; salva(); let n = attivi.size + proto.ferma() + ricerche.fermaTutte() + ob.fermaTutto() + cantiere.sospendi() + memoria.interrompi() + migliora.interrompi() + esperienza.interrompi();
  for (const id of [...attivi.keys()]) fermaChat(id); n += fermaPiani(); chiamate.ferma(); chiudiTutte(); for (const s of nav.lista()) nav.chiudi({ chi: s.chi }).catch(() => {}); for (const x of altri) try { n += x.ferma?.() || 0; } catch {}
  emetti('arresto', { fermo: true, n }); return n;
}
export function riparti() { if (!cfg.fermo) return false; cfg.fermo = null; salva(); cantiere.riparti(); for (const x of altri) try { x.riprendi?.(); } catch {} emetti('arresto', { fermo: false }); return true; }
