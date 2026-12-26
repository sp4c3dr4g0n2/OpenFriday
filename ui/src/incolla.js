/** Da una risposta al testo da incollare: via i blocchi di codice, le premesse ("Ecco la versione formale:"), le citazioni, le note finali e il grassetto. */
export function nudo(t) {
  t = String(t || '').trim(); const c = t.match(/^[^`]*```[^\n]*\n([\s\S]*?)\n```[^`]*$/); if (c) return c[1].trim();
  const q = t.match(/(?:^|\n)((?:>[^\n]*(?:\n|$))+)/g); if (q?.length === 1 && q[0].replace(/^\s*>\s?/gm, '').trim().length > t.length * 0.3) t = q[0].replace(/^\s*>[ ]?/gm, '').trim();
  else { t = t.replace(/^(ecco|here|certo|va bene|ho (corretto|tradotto|riscritto))[^\n]{0,110}[:.]\s*\n+/i, '').replace(/^-{3,}\s*\n+/, '').replace(/^\*\*[^*\n]{3,40}\*\*:?\s*\n+/, '').replace(/\n+(\*\*)?(note|nota|modifiche|correzioni( principali)?)(\*\*)?:(\*\*)?\s*\n[\s\S]*$/i, '').replace(/\n+(se (vuoi|desidera|preferisci)|vuoi che|posso (anche )?)[^\n]*$/i, ''); }
  t = t.replace(/\*\*([^*\n]+)\*\*/g, '$1').trim(); const v = t.match(/^["“«]([^"“”«»]*)["”»]$/); return v ? v[1].trim() : t;
}
