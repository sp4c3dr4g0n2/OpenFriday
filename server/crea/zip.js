// Word, Excel e PowerPoint sono archivi zip pieni di XML. Questo scrive l'archivio, senza programmi esterni.
import zlib from 'node:zlib';
export const x = t => String(t ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
/** file: [[nome, testo o Buffer], …] */
export function zip(file, quando = new Date()) {
  const ora = quando.getHours() << 11 | quando.getMinutes() << 5 | quando.getSeconds() >> 1, giorno = Math.max(0, quando.getFullYear() - 1980) << 9 | quando.getMonth() + 1 << 5 | quando.getDate(), corpo = [], indice = []; let pos = 0;
  for (const [nome, d] of file) {
    const n = Buffer.from(nome), dati = Buffer.isBuffer(d) ? d : Buffer.from(d), c = zlib.deflateRawSync(dati, { level: 9 }), piu = c.length < dati.length, b = piu ? c : dati, crc = zlib.crc32(dati), testa = Buffer.alloc(30), v = Buffer.alloc(46);
    testa.writeUInt32LE(0x04034b50, 0); testa.writeUInt16LE(20, 4); testa.writeUInt16LE(0x0800, 6); testa.writeUInt16LE(piu ? 8 : 0, 8); testa.writeUInt16LE(ora, 10); testa.writeUInt16LE(giorno, 12); testa.writeUInt32LE(crc, 14); testa.writeUInt32LE(b.length, 18); testa.writeUInt32LE(dati.length, 22); testa.writeUInt16LE(n.length, 26);
    v.writeUInt32LE(0x02014b50, 0); v.writeUInt16LE(20, 4); testa.copy(v, 6, 4, 30); v.writeUInt32LE(pos, 42); corpo.push(testa, n, b); indice.push(v, n); pos += 30 + n.length + b.length;
  }
  const i = Buffer.concat(indice), f = Buffer.alloc(22); f.writeUInt32LE(0x06054b50, 0); f.writeUInt16LE(file.length, 8); f.writeUInt16LE(file.length, 10); f.writeUInt32LE(i.length, 12); f.writeUInt32LE(pos, 16); return Buffer.concat([...corpo, i, f]);
}
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PKG = 'http://schemas.openxmlformats.org/package/2006/';
export const legami = l => `${XML}<Relationships xmlns="${PKG}relationships">${l.map(([id, tipo, dove, fuori]) => `<Relationship Id="${id}" Type="${/^http/.test(tipo) ? tipo : `${REL}/${tipo}`}" Target="${x(dove)}"${fuori ? ' TargetMode="External"' : ''}/>`).join('')}</Relationships>`;
/** Le parti uguali per tutti: tipi, radice, proprietà. */
export function cornice({ tipi, principale, titolo, immagini = [] }) {
  const est = new Set(immagini.map(i => i.est)), ora = new Date().toISOString().slice(0, 19) + 'Z';
  return [['[Content_Types].xml', `${XML}<Types xmlns="${PKG}content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${[...est].map(e => `<Default Extension="${e}" ContentType="image/${e === 'jpg' ? 'jpeg' : e}"/>`).join('')}${tipi.map(([p, t]) => `<Override PartName="${p}" ContentType="application/vnd.openxmlformats-officedocument.${t}+xml"/>`).join('')}<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`],
    ['_rels/.rels', legami([['rId1', 'officeDocument', principale], ['rId2', `${PKG}relationships/metadata/core-properties`, 'docProps/core.xml']])],
    ['docProps/core.xml', `${XML}<cp:coreProperties xmlns:cp="${PKG}metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${x(titolo)}</dc:title><dc:creator>OpenFryday</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${ora}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${ora}</dcterms:modified></cp:coreProperties>`]];
}
