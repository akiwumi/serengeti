import { native } from './native.js?v=3';

export class CoPatrol {
  room = null;
  code = null;
  offset = 0;
  online = true;
  available = false;
  busy = false;
  #pending;
  #watcher;
  #listener;

  constructor(listener) {
    this.#listener = listener;
  }

  async configure() {
    const result = await native.request('copatrolAvailable');
    this.available = Boolean(result?.available);
  }

  async request(action, parameters) {
    if (!this.available) return null;
    if (this.#pending) await this.#pending;
    if (this.busy) return null;
    this.busy = true;
    try {
      const sent = Date.now();
      this.#pending = native.request('copatrolRequest', { action, parameters }, 18_000);
      const data = await this.#pending;
      this.online = typeof data?.status === 'number';
      if (data?.room) {
        this.room = data.room;
        this.offset = Math.round((sent + Date.now()) / 2 - this.room.serverNow);
      }
      if (data?.code) this.code = data.code;
      return this.online ? data : { error: 'unavailable' };
    } finally {
      this.busy = false;
      this.#pending = null;
    }
  }

  clear() {
    this.stop();
    this.room = null;
    this.code = null;
  }

  watch(id) {
    if (!id || this.#watcher) return;
    const refresh = async () => {
      if (document.hidden || this.busy) return;
      const data = await this.request('room', { id });
      this.#listener(data);
    };
    this.#watcher = setInterval(refresh, 2_500);
    refresh();
  }

  stop() {
    clearInterval(this.#watcher);
    this.#watcher = null;
  }
}
