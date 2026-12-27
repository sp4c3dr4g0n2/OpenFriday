// Il paracadute della finestra: le versioni riscritte di questa cartella prendono il posto di quelle del pacchetto. Se con loro la finestra non si apre, la volta dopo restano fuori.
const { app } = require('electron'), { sovrapponi, accettate, acceso, caduto } = require('../server/rinnovo/sopra.js');
let testi = new Map(); try { testi = accettate('guscio'); sovrapponi(testi); } catch {}
if (testi.size) { app.on('browser-window-created', (_, w) => w.webContents.once('did-finish-load', () => setTimeout(() => acceso('guscio'), 15e3).unref())); app.on('will-quit', () => { if (process.uptime() > 15) acceso('guscio'); }); }
try { require('./main.cjs'); } catch (e) { if (!testi.size || !caduto('guscio', e)) throw e; app.relaunch(); app.exit(1); }
