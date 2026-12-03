import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { authenticateGroupware } from './groupwareAuth.js';

const env = { GROUPWARE_AUTH_DATABASE: 'ERP_GW', GROUPWARE_AUTH_CORPORATION_CODE: '10' };
const password = 'Test-password';
const row = { useYn: '1', lockYn: '0', passwordHash: createHash('sha512').update(password).digest('hex') };

test('queries only configured groupware corporation with bound employee login ID, never the submitted email', async () => {
  const inputs = {};
  let query = '';
  const request = {
    input(name, _type, value) { inputs[name] = value; return this; },
    async query(sql) { query = sql; return { recordset: [row] }; },
  };
  const result = await authenticateGroupware({ externalEmpId: '00001', email: 'other@example.com' }, password, {
    env, getPool: async () => ({ request: () => request }),
  });
  assert.deepEqual(result, { ok: true });
  assert.deepEqual(inputs, { loginId: '00001', corporationCode: '10' });
  assert.match(query, /FROM \[ERP_GW\]\.dbo.COMM_USER/);
  assert.match(query, /u.LOGIN_ID = @loginId AND c.CORPORATION_CODE = @corporationCode/);
  assert.ok(!query.includes(password));
});

test('outage or invalid configuration returns unavailable without accepting a local password', async () => {
  const getPool = async () => { throw new Error('DB unavailable'); };
  for (const config of [env, {}]) {
    assert.deepEqual(await authenticateGroupware({ externalEmpId: '00001' }, '123456', { env: config, getPool }), {
      ok: false, status: 503, code: 'GROUPWARE_UNAVAILABLE',
    });
  }
});

test('wrong groupware password rejects authentication', async () => {
  const request = { input() { return this; }, async query() { return { recordset: [row] }; } };
  const result = await authenticateGroupware({ externalEmpId: '00001' }, '123456', { env, getPool: async () => ({ request: () => request }) });
  assert.equal(result.ok, false);
  assert.equal(result.status, 401);
});
