import { build } from 'esbuild'; import fs from 'node:fs'; import path from 'node:path';
// I moduli in comune col motore, dentro la pagina, prendono i testi dal dizionario della pagina.
const lingua = { name: 'lingua', setup(b) { b.onResolve({ filter: /(^|\/)lingua\.js$/ }, () => ({ path: path.resolve('ui/src/lingua.js') })); } }; const usati = new Set(), costruisci = async o => { const r = await build({ bundle: true, minify: true, outdir: 'ui/dist', plugins: [lingua], metafile: true, ...o }); for (const f of Object.keys(r.metafile.inputs)) if (/^(server|ui\/src)\//.test(f)) usati.add(f); };
fs.rmSync('ui/dist', { recursive: true, force: true }); fs.mkdirSync('ui/dist', { recursive: true });
await costruisci({ entryPoints: { app: 'ui/src/main.js' }, format: 'esm', target: 'chrome120', legalComments: 'none' });
await costruisci({ entryPoints: { globo: 'ui/src/globo.js' }, format: 'esm', target: 'chrome120' });
await costruisci({ entryPoints: { plancia: 'ui/src/plancia.js' }, format: 'esm', target: 'chrome120', legalComments: 'none' });
await costruisci({ entryPoints: { plancia: 'ui/plancia.css' } });
await costruisci({ entryPoints: { mini: 'ui/src/mini.js' }, format: 'esm', target: ['chrome100', 'safari15.4'], legalComments: 'none' });
await costruisci({ entryPoints: { mini: 'ui/mini.css' }, loader: { '.woff2': 'file' }, assetNames: 'f/[name]' });
await costruisci({ entryPoints: { voce: 'ui/src/voce-effetto.js' }, format: 'esm', target: 'chrome120' });
await costruisci({ entryPoints: { app: 'ui/style.css' }, loader: { '.woff2': 'file' }, assetNames: 'f/[name]' });
fs.copyFileSync('ui/index.html', 'ui/dist/index.html'); fs.copyFileSync('ui/mini.html', 'ui/dist/mini.html'); fs.copyFileSync('ui/globo.html', 'ui/dist/globo.html'); fs.copyFileSync('ui/plancia.html', 'ui/dist/plancia.html'); fs.copyFileSync('ui/src/worklet.js', 'ui/dist/worklet.js'); fs.copyFileSync('ui/icona.svg', 'ui/dist/icona.svg');
for (const [n, l] of [['icona-192', '256x256'], ['icona-512', '512x512']]) fs.copyFileSync(`desktop/icone/${l}.png`, `ui/dist/${n}.png`); fs.copyFileSync('ui/src/sw.js', 'ui/dist/sw.js');
fs.writeFileSync('ui/dist/app.webmanifest', JSON.stringify({ id: '/', name: 'OpenFriday', short_name: 'Friday', lang: 'it', start_url: '/', scope: '/', display: 'standalone', background_color: '#05070a', theme_color: '#05070a', icons: [{ src: '/icona-192.png', sizes: '256x256', type: 'image/png' }, { src: '/icona-512.png', sizes: '512x512', type: 'image/png' }, { src: '/icona.svg', sizes: 'any', type: 'image/svg+xml' }], shortcuts: [{ name: 'Nuova chat', url: '/?azione=nuova' }, { name: 'Chiama Friday', url: '/?azione=parla' }], share_target: { action: '/condividi', method: 'POST', enctype: 'multipart/form-data', params: { title: 'title', text: 'text', url: 'url', files: [{ name: 'file', accept: ['image/*', 'application/pdf', 'text/*', '.docx', '.md', '.csv'] }] } } }));
console.log('Interfaccia pronta');
