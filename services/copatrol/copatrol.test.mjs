import test from 'node:test';
import assert from 'node:assert/strict';
import { createService } from './server.mjs';

test('one verified invitation, two participants and a server-issued focus clock', async () => {
  let time = 1_800_000_000_000;
  const service = createService({ now: () => time, databasePath: ':memory:' });
  await new Promise(resolve => service.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${service.address().port}`;
  const request = async (endpoint, data, token) => {
    const response = await fetch(base + endpoint, { method: 'POST', headers: {
      'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}),
    }, body: JSON.stringify(data) });
    return { status: response.status, ...(await response.json()) };
  };
  try {
    const host = (await request('/identity', {})).token;
    const guest = (await request('/identity', {})).token;
    const stranger = (await request('/identity', {})).token;
    const created = await request('/invite', { minutes: 25, subject: 'Secret topic' }, host);
    assert.equal(created.status, 201);
    assert.equal((await request('/join', { code: created.code }, host)).status, 409);
    assert.equal((await request('/room', { id: created.room.id }, stranger)).status, 404);
    const accepted = await request('/join', { code: created.code }, guest);
    assert.equal(accepted.status, 200);
    assert.equal((await request('/join', { code: created.code }, stranger)).status, 410);
    assert.equal((await request('/start', { id: accepted.room.id }, host)).status, 409);
    await request('/ready', { id: accepted.room.id, ready: true }, host);
    await request('/ready', { id: accepted.room.id, ready: true }, guest);
    const started = (await request('/start', { id: accepted.room.id }, host)).room;
    assert.equal(started.endAt - started.startAt, 25 * 60_000);
    assert.equal(JSON.stringify(started).includes('Secret topic'), false);
    const replay = (await request('/start', { id: accepted.room.id }, host)).room;
    assert.equal(replay.endAt, started.endAt);
    await request('/leave', { id: started.id }, guest);
    assert.equal((await request('/room', { id: started.id }, host)).room.closed, true);
    assert.equal((await request('/report', { id: started.id }, host)).status, 200);
    assert.equal((await request('/block', { id: started.id }, guest)).status, 200);
    const blocked = await request('/invite', { minutes: 25 }, host);
    assert.equal((await request('/join', { code: blocked.code }, guest)).status, 410);

    const expired = await request('/invite', { minutes: 10 }, host);
    time += 20 * 60_000;
    assert.equal((await request('/join', { code: expired.code }, guest)).status, 410);
    const revoked = await request('/invite', { minutes: 10 }, host);
    await request('/leave', { id: revoked.room.id }, host);
    assert.equal((await request('/join', { code: revoked.code }, guest)).status, 410);
  } finally { await new Promise(resolve => service.close(resolve)); }
});
