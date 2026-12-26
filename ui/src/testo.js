import { Tr } from './lingua.js';
import { marked } from 'marked'; import DOMPurify from 'dompurify'; import hljs from 'highlight.js/lib/core';
import js from 'highlight.js/lib/languages/javascript'; import ts from 'highlight.js/lib/languages/typescript'; import py from 'highlight.js/lib/languages/python'; import sh from 'highlight.js/lib/languages/bash'; import json from 'highlight.js/lib/languages/json'; import css from 'highlight.js/lib/languages/css'; import xml from 'highlight.js/lib/languages/xml'; import rust from 'highlight.js/lib/languages/rust'; import cpp from 'highlight.js/lib/languages/cpp'; import sql from 'highlight.js/lib/languages/sql'; import yaml from 'highlight.js/lib/languages/yaml';
import { h, icona, avviso } from './dom.js';
for (const [n, l] of Object.entries({ javascript: js, typescript: ts, python: py, bash: sh, json, css, xml, rust, cpp, sql, yaml })) hljs.registerLanguage(n, l); hljs.registerAliases(['sh', 'shell'], { languageName: 'bash' });
marked.setOptions({ gfm: true, breaks: true });
export function rendi(e, testo, finito) {
  testo = testo.replace(/ ?\[W\d+(?:\s*[,;]\s*W?\d+)*\]/g, ''); // codici delle pagine: diventano collegamenti quando la risposta è finita
  // Le immagini remote sono escluse: un testo malevolo potrebbe usarle per far uscire dati.
  e.innerHTML = DOMPurify.sanitize(marked.parse(testo), { FORBID_TAGS: ['img', 'style', 'form', 'input', 'svg', 'iframe', 'video', 'audio'], FORBID_ATTR: ['style', 'class', 'id'], ADD_ATTR: [] }); let i = 0; const lingue = [...testo.matchAll(/^\s*```([\w+-]+)?.*$/gm)].filter((_, k) => k % 2 === 0).map(m => m[1]);
  for (const a of e.querySelectorAll('a')) { a.target = '_blank'; a.rel = 'noopener noreferrer'; if (/^\d{1,2}$/.test(a.textContent)) { a.classList.add('rimando'); a.title = a.hostname.replace(/^www\./, ''); } }
  for (const c of e.querySelectorAll('pre > code')) { const l = lingue[i++]; if (finito) { if (l && hljs.getLanguage(l)) c.innerHTML = hljs.highlight(c.textContent, { language: l }).value; c.parentElement.before(h('div.barra-codice', {}, h('span', {}, l || Tr('testo')), h('button', { title: Tr('Copia'), 'aria-label': Tr('Copia'), onclick: () => navigator.clipboard.writeText(c.textContent).then(() => avviso(Tr('Copiato'))) }, icona('copia')))); } }
  for (const t of e.querySelectorAll('table')) { const w = h('div.scorri'); t.replaceWith(w); w.append(t); }
}
