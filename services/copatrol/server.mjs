import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { pathToFileURL } from 'node:url';

const digest = value => createHash('sha256').update(value).digest('hex');
const secret = () => randomBytes(32).toString('base64url');
const ttl = 15 * 60_000;

function response(res, status, value) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(value));
}

async function payload(req) {
  const parts = [];
  let bytes = 0;
  for await (const part of req) {
    bytes += part.length;
    if (bytes > 2048) return null;
    parts.push(part);
  }
  try {
    const body = JSON.parse(Buffer.concat(parts));
    return body && typeof body === 'object' && !Array.isArray(body) ? body : null;
  } catch { return null; }
}

export function createService({ databasePath = 'copatrol.sqlite', now = Date.now } = {}) {
  const db = new DatabaseSync(databasePath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS identities(token TEXT PRIMARY KEY, id TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS rooms(id TEXT PRIMARY KEY, invite TEXT UNIQUE, expiry INTEGER NOT NULL, state TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS blocks(owner TEXT, blocked TEXT, PRIMARY KEY(owner, blocked));
    CREATE TABLE IF NOT EXISTS reports(room TEXT, owner TEXT, reported TEXT, created INTEGER, PRIMARY KEY(room, owner));
  `);
  const limits = new Map();
  const blocked = db.prepare('SELECT 1 FROM blocks WHERE (owner = ? AND blocked = ?) OR (owner = ? AND blocked = ?)');
  const upsert = db.prepare(`INSERT INTO rooms(id, invite, expiry, state) VALUES (?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET invite = excluded.invite, expiry = excluded.expiry, state = excluded.state`);
  const store = (room, invite = null) => upsert.run(room.id, invite, room.expiresAt, JSON.stringify(room));
  const getRoom = db.prepare('SELECT state, invite FROM rooms WHERE id = ?');
  const getInvite = db.prepare('SELECT state FROM rooms WHERE invite = ?');
  const identity = db.prepare('SELECT id FROM identities WHERE token = ?');
  const insertIdentity = db.prepare('INSERT INTO identities(token, id) VALUES (?, ?)');
  const insertBlock = db.prepare('INSERT OR IGNORE INTO blocks VALUES (?, ?)');
  const insertReport = db.prepare('INSERT OR IGNORE INTO reports VALUES (?, ?, ?, ?)');
  const prune = db.prepare('DELETE FROM rooms WHERE expiry < ?');

  function rate(key, count, time) {
    const minute = Math.floor(time / 60_000);
    const entry = limits.get(key);
    if (!entry || entry.minute !== minute) {
      if (limits.size > 20_000) {
        for (const [id, value] of limits) if (value.minute !== minute) limits.delete(id);
        if (limits.size > 20_000) return false;
      }
      limits.set(key, { minute, count: 1 });
      return true;
    }
    return ++entry.count <= count;
  }

  function publicRoom(room, caller, time) {
    const host = caller === room.host;
    return { id: room.id, role: host ? 'host' : 'guest', joined: Boolean(room.guest),
      ready: host ? room.hostReady : room.guestReady, partnerReady: host ? room.guestReady : room.hostReady,
      minutes: room.minutes, startAt: room.startAt, endAt: room.endAt, closed: room.closed || time >= room.expiresAt,
      expiresAt: room.expiresAt, serverNow: time };
  }

  const fail = (res, status, error) => response(res, status, { error });
  const server = createServer({ requestTimeout: 10_000 }, async (req, res) => {
    if (req.method !== 'POST' || !req.headers['content-type']?.startsWith('application/json')) return fail(res, 405, 'method');
    let time = now();
    const ip = req.socket.remoteAddress;
    if (!rate('ip:' + ip, 240, time)) return fail(res, 429, 'retry-later');
    try {
      const body = await payload(req);
      if (!body) return fail(res, 400, 'invalid');
      time = now();
      if (req.url === '/identity') {
        if (!rate('new:' + ip, 15, time)) return fail(res, 429, 'retry-later');
        const token = secret();
        insertIdentity.run(digest(token), randomUUID());
        return response(res, 201, { token });
      }
      const token = /^Bearer ([a-zA-Z0-9_-]{43})$/.exec(req.headers.authorization || '')?.[1];
      const caller = token && identity.get(digest(token))?.id;
      if (!caller) return fail(res, 401, 'unauthorized');
      if (!rate('user:' + caller, 45, time)) return fail(res, 429, 'retry-later');
      if (req.url === '/invite') {
        if (!rate('invite:' + caller, 6, time)) return fail(res, 429, 'retry-later');
        prune.run(time - 3_600_000);
        if (!Number.isInteger(body.minutes) || body.minutes < 5 || body.minutes > 120) return fail(res, 400, 'duration');
        const code = secret();
        const room = { id: randomUUID(), host: caller, guest: null, hostReady: false, guestReady: false,
          startAt: null, endAt: null, closed: false, expiresAt: time + ttl, minutes: body.minutes };
        store(room, digest(code));
        return response(res, 201, { code, room: publicRoom(room, caller, time) });
      }
      if (req.url === '/join') {
        const code = typeof body.code === 'string' && /^[a-zA-Z0-9_-]{43}$/.test(body.code) && body.code;
        const stored = code && getInvite.get(digest(code));
        if (!stored) return fail(res, 410, 'invite-ended');
        const room = JSON.parse(stored.state);
        if (time >= room.expiresAt || room.closed) return fail(res, 410, 'invite-ended');
        if (room.host === caller) return fail(res, 409, 'same-person');
        if (blocked.get(room.host, caller, caller, room.host)) return fail(res, 410, 'invite-ended');
        room.guest = caller;
        store(room);
        return response(res, 200, { room: publicRoom(room, caller, time) });
      }
      const record = typeof body.id === 'string' && body.id.length === 36 && getRoom.get(body.id);
      const room = record && JSON.parse(record.state);
      if (!room || (room.host !== caller && room.guest !== caller)) return fail(res, 404, 'room-missing');
      const host = caller === room.host;
      const partner = host ? room.guest : room.host;
      if (req.url === '/room') return response(res, 200, { room: publicRoom(room, caller, time) });
      if (['/leave', '/block', '/report'].includes(req.url)) {
        if (partner && req.url === '/block') insertBlock.run(caller, partner);
        if (partner && req.url === '/report') insertReport.run(room.id, caller, partner, time);
        room.closed = true;
        store(room);
        return response(res, 200, { room: publicRoom(room, caller, time) });
      }
      if (room.closed || room.expiresAt <= time) return fail(res, 410, 'room-ended');
      if (req.url === '/ready') {
        if (room.startAt || typeof body.ready !== 'boolean') return fail(res, 409, 'already-started');
        room[host ? 'hostReady' : 'guestReady'] = body.ready;
        store(room, record.invite);
      } else if (req.url === '/start') {
        if (!host || !room.guest || !room.hostReady || !room.guestReady) return fail(res, 409, 'not-ready');
        if (!room.startAt) {
          room.startAt = time + 5_000;
          room.endAt = room.startAt + room.minutes * 60_000;
          room.expiresAt = room.endAt + 5 * 60_000;
          store(room);
        }
      } else return fail(res, 404, 'unknown');
      return response(res, 200, { room: publicRoom(room, caller, time) });
    } catch { return fail(res, 500, 'unavailable'); }
  });
  server.on('close', () => db.close());
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.COPATROL_PORT || 5180);
  const host = process.env.COPATROL_BIND || '127.0.0.1';
  createService({ databasePath: process.env.COPATROL_DATABASE }).listen(port, host, () => {
    console.log(`Co-patrol listening on ${host}:${port}`);
  });
}
