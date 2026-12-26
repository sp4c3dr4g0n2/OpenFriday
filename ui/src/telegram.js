// Il poco che serve di Telegram: chi ha aperto la pagina, e qualche messaggio alla sua finestra. Così non si carica nessuno script da fuori.
const dati = new URLSearchParams(location.hash.slice(1)), P = window.TelegramWebviewProxy, su = new Map(); try { const v = sessionStorage.getItem('tg'); if (dati.get('tgWebAppData')) sessionStorage.setItem('tg', dati.toString()); else if (v) for (const [k, x] of new URLSearchParams(v)) dati.set(k, x); } catch {}
/** I dati firmati da Telegram: il PC li controlla, qui non si leggono nemmeno. */
export const firmati = dati.get('tgWebAppData') || '', dentro = !!firmati || !!P;
export const manda = (tipo, d = {}) => { try { if (P) P.postEvent(tipo, JSON.stringify(d)); else if (window.parent !== window) window.parent.postMessage(JSON.stringify({ eventType: tipo, eventData: d }), 'https://web.telegram.org'); } catch {} };
export const quando = (tipo, f) => su.set(tipo, f);
const arriva = (tipo, d) => { try { su.get(tipo)?.(typeof d === 'string' ? JSON.parse(d) : d || {}); } catch {} };
window.Telegram = { ...(window.Telegram || {}), WebView: { receiveEvent: arriva } }; window.TelegramGameProxy = { receiveEvent: arriva }; window.TelegramGameProxy_receiveEvent = arriva;
addEventListener('message', e => { if (e.source !== window.parent || !/^https:\/\/web[kaz]?\.telegram\.org$/.test(e.origin)) return; try { const j = JSON.parse(e.data); arriva(j.eventType, j.eventData); } catch {} });
export const vibra = (tipo = 'light') => manda('web_app_trigger_haptic_feedback', tipo === 'fatto' ? { type: 'notification', notification_type: 'success' } : { type: 'impact', impact_style: tipo });
export function pronta(fondo) {
  manda('iframe_ready', { reload_supported: false }); manda('web_app_ready'); manda('web_app_expand'); for (const t of ['web_app_set_header_color', 'web_app_set_background_color', 'web_app_set_bottom_bar_color']) manda(t, { color: fondo }); manda('web_app_setup_swipe_behavior', { allow_vertical_swipe: false }); manda('web_app_request_viewport');
}
/** Un indirizzo esterno: Telegram lo apre nel browser, senza chiudere questa pagina. */
export const fuori = url => { if (P || window.parent !== window) manda('web_app_open_link', { url }); else window.open(url, '_blank', 'noopener'); };
export const indietro = si => manda('web_app_setup_back_button', { is_visible: si });
