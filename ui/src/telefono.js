// Ciò che serve quando OpenFriday è aperto da un altro dispositivo: app, notifiche, condivisione.
import { Tr } from './lingua.js';
import { api } from './dom.js';
export const sw = () => 'serviceWorker' in navigator && isSecureContext ? navigator.serviceWorker.register('/sw.js') : Promise.reject(new Error(Tr('Prima va installato il certificato: finché il browser segna la connessione come non sicura, app e notifiche non funzionano')));
const b = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
export async function notifiche(si) {
  const r = await sw(); await navigator.serviceWorker.ready; const v = await r.pushManager?.getSubscription(); if (!si) { if (v) { await api('push_togli', { endpoint: v.endpoint }); await v.unsubscribe(); } return false; }
  if (!r.pushManager) throw new Error(Tr('Questo browser non riceve notifiche. Su iPhone aggiungi prima OpenFriday alla schermata Home')); if (await Notification.requestPermission() !== 'granted') throw new Error(Tr('Notifiche non consentite dal browser'));
  const s = v || await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b((await api('push')).chiave) }); await api('push_iscrivi', s.toJSON()); return true;
}
export const attive = async () => { try { const r = await navigator.serviceWorker?.getRegistration(); return !!await r?.pushManager?.getSubscription(); } catch { return false; } };
export async function condivisi() { const c = await caches.open('condivisi'), t = await (await c.match('/c/testo'))?.text() || '', f = []; for (let i = 0; i < 6; i++) { const r = await c.match('/c/file-' + i); if (!r) break; f.push(new File([await r.blob()], decodeURIComponent(r.headers.get('x-nome')), { type: r.headers.get('content-type') })); } await caches.delete('condivisi'); return { testo: t, file: f }; }
