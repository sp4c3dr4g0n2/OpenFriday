// Guarda dentro il programma appena impacchettato: deve esserci solo ciò che serve, e niente di ciò che sta per caso nella cartella del progetto.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const R = fileURLToPath(new URL('..', import.meta.url)), dove = process.argv[2] || path.join(R, 'release', process.platform === 'win32' ? 'win-unpacked' : 'linux-unpacked'), res = path.join(dove, 'resources');
const AMMESSI = ['desktop', 'server', 'ui', 'test', 'lingue', 'modelli', 'node_modules', 'package.json', 'README.md', 'README.it.md', 'LICENSE', 'NOTICE.md'], UI = ['dist', 'src'];
const f = fs.openSync(path.join(res, 'app.asar'), 'r'), t = Buffer.alloc(16); fs.readSync(f, t, 0, 16, 0); const n = t.readUInt32LE(12), b = Buffer.alloc(n); fs.readSync(f, b, 0, n, 16); fs.closeSync(f); const { files } = JSON.parse(b.toString());
const peso = x => x.files ? Object.values(x.files).reduce((s, y) => s + peso(y), 0) : +x.size || 0, male = [];
for (const k of Object.keys(files)) if (!AMMESSI.includes(k)) male.push(`non deve esserci: ${k}`); for (const k of AMMESSI) if (!files[k]) male.push(`manca: ${k}`); for (const k of Object.keys(files.ui?.files || {})) if (!UI.includes(k)) male.push(`non deve esserci: ui/${k}`);
const onnx = files.node_modules?.files['onnxruntime-node']?.files.bin.files['napi-v6'].files || {}; if (Object.keys(onnx).join() !== process.platform || Object.keys(onnx[process.platform].files).join() !== process.arch) male.push(`librerie di altri sistemi: ${Object.entries(onnx).map(([k, v]) => k + '/' + Object.keys(v.files)).join(', ')}`);
const mega = Math.round(Object.values(files).reduce((s, x) => s + peso(x), 0) / 1e6); if (mega > 250) male.push(`troppo grande: ${mega} MB`);
if (male.length) { console.error(male.join('\n')); process.exit(1); } console.log(`Contenuto a posto: ${mega} MB, ${Object.keys(files).join(', ')}`);
