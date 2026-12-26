// Serve solo per notifiche e condivisione: le pagine arrivano sempre fresche dal PC.
self.importScripts?.('/lingua.js'); const Tr = t => globalThis.__L?.d?.[t] ?? t;
self.addEventListener('install', () => self.skipWaiting()); self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
// Una chiamata si ripete sullo stesso avviso, così il telefono suona più volte; quando finisce, l'avviso lascia il posto all'esito.
self.addEventListener('push', e => { let d = {}; try { d = e.data.json(); } catch {} e.waitUntil((async () => {
  const visibile = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).some(c => c.visibilityState === 'visible'), base = { body: d.testo || '', icon: '/icona-192.png', badge: '/icona-192.png' }, in_corso = await self.registration.getNotifications({ tag: 'chiamata' });
  if (visibile) { if (d.tipo === 'finita' || d.tipo === 'persa') in_corso.forEach(n => n.close()); return; }
  if (d.tipo === 'chiamata') return self.registration.showNotification(d.titolo, { ...base, tag: 'chiamata', renotify: true, requireInteraction: true, vibrate: [400, 150, 400, 150, 400, 600, 400, 150, 400], data: { chiamata: d.id }, actions: [{ action: 'apri', title: Tr('Apri') }, { action: 'rifiuta', title: Tr('Rifiuta') }] });
  if (d.tipo === 'finita') return self.registration.showNotification(d.titolo, { ...base, tag: 'chiamata', silent: true, data: d.apri || '' });
  await self.registration.showNotification(d.titolo || 'OpenFryday', { ...base, data: d.apri || '', tag: d.tipo === 'persa' ? 'chiamata' : d.apri || undefined, renotify: d.tipo === 'persa' });
})()); });
self.addEventListener('notificationclick', e => { e.notification.close(); const x = e.notification.data, id = typeof x === 'string' ? x : '', squilla = x?.chiamata; e.waitUntil((async () => {
  if (squilla && e.action === 'rifiuta') { await fetch('/api/rifiuta', { method: 'POST', headers: { 'x-fryday': '1', 'content-type': 'application/json' }, body: JSON.stringify({ id: squilla }) }).catch(() => {}); return; }
  const [c] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true }); if (c) { await c.focus(); if (id) c.postMessage({ apri: id }); if (squilla) c.postMessage({ squilla }); } else await self.clients.openWindow('/' + (id ? '?chat=' + encodeURIComponent(id) : '')); })()); });
// Link, testi e file condivisi da altre app del telefono: si tengono qui finché la pagina non li raccoglie.
self.addEventListener('fetch', e => { const u = new URL(e.request.url); if (e.request.method !== 'POST' || u.pathname !== '/condividi') return; e.respondWith((async () => { const f = await e.request.formData(), c = await caches.open('condivisi'); for (const k of await c.keys()) await c.delete(k); await c.put('/c/testo', new Response([f.get('title'), f.get('text'), f.get('url')].filter(Boolean).join('\n'))); let i = 0; for (const x of f.getAll('file').slice(0, 6)) await c.put('/c/file-' + i++, new Response(x, { headers: { 'content-type': x.type || 'application/octet-stream', 'x-nome': encodeURIComponent(x.name || 'file') } })); return Response.redirect('/?condiviso', 303); })()); });
