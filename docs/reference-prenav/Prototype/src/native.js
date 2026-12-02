// Bridge to the native iOS app (WKWebView message handler "native").
// In a normal browser these calls do nothing, so the prototype still runs on a Mac.
const handler = () => window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.native;
let rid = 0;
const pending = new Map();
window.__nativeReply = (id, payload) => { const r = pending.get(id); if (r) { pending.delete(id); r(payload); } };

export const native = {
  get ios() { return !!handler(); },
  post(msg) { try { const h = handler(); if (h) h.postMessage(msg); } catch (e) { /* not in the app */ } },
  // ask the app something and wait for its answer
  request(type, data = {}, timeout = 15000) {
    if (!this.ios) return Promise.resolve(null);
    return new Promise(res => {
      const id = ++rid; pending.set(id, res);
      this.post({ type, rid: id, ...data });
      setTimeout(() => { if (pending.has(id)) { pending.delete(id); res({ status: 'timeout' }); } }, timeout);
    });
  },
  // local notification that fires even if the app is in the background or the phone is locked
  schedule(id, seconds, title, body) { this.post({ type: 'schedule', id, seconds: Math.max(1, Math.round(seconds)), title, body }); },
  cancel(id) { this.post({ type: 'cancel', id }); },
  keepAwake(on) { this.post({ type: 'keepAwake', on: !!on }); },
  haptic(kind = 'light') { this.post({ type: 'haptic', kind }); },
  // App Store (StoreKit 2 in the app)
  products(ids) { return this.request('products', { ids }); },
  purchase(id) { return this.request('purchase', { id }, 180000); },
  restore() { return this.request('restore', {}, 60000); },
};
