import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { checkGroupwareRows, groupwareAuthConfig, usesGroupwarePassword, verifyGroupwarePassword } from './groupwarePassword.js';

const password = 'Groupware-테스트-Password';
const passwordHash = createHash('sha512').update(password, 'utf8').digest('hex');
const row = { passwordHash, useYn: '1', lockYn: '0' };

test('enabled groupware auth applies to linked employees, leaves local admin and test accounts alone', () => {
  assert.equal(usesGroupwarePassword({ externalEmpId: '00001' }, { GROUPWARE_AUTH_ENABLED: 'true' }), true);
  assert.equal(usesGroupwarePassword({ externalEmpId: '00001' }, {}), false);
  assert.equal(usesGroupwarePassword({ externalEmpId: null }, { GROUPWARE_AUTH_ENABLED: 'true' }), false);
});

test('database identifiers and company scope are mandatory and reject SQL injection', () => {
  assert.deepEqual(groupwareAuthConfig({ GROUPWARE_AUTH_DATABASE: 'ERP_GW', GROUPWARE_AUTH_CORPORATION_CODE: '10' }), { database: 'ERP_GW', corporationCode: '10' });
  for (const database of ['', 'ERP_GW]; DROP TABLE COMM_USER;--', 'ERP.GW']) {
    assert.throws(() => groupwareAuthConfig({ GROUPWARE_AUTH_DATABASE: database, GROUPWARE_AUTH_CORPORATION_CODE: '10' }));
  }
  assert.throws(() => groupwareAuthConfig({ GROUPWARE_AUTH_DATABASE: 'ERP_GW' }));
});

test('SHA-512 password verification accepts groupware UTF-8 hash and rejects wrong, empty or malformed values', () => {
  assert.equal(verifyGroupwarePassword(password, passwordHash), true);
  assert.equal(verifyGroupwarePassword(password, passwordHash.toUpperCase()), true);
  for (const value of ['', '123456', passwordHash.slice(1), null]) assert.equal(verifyGroupwarePassword(password, value), false);
  assert.equal(verifyGroupwarePassword('wrong', passwordHash), false);
  assert.equal(verifyGroupwarePassword('', passwordHash), false);
  assert.equal(verifyGroupwarePassword(passwordHash, passwordHash), false);
});

test('live groupware hash changes immediately replace the accepted password', () => {
  assert.deepEqual(checkGroupwareRows([row], password), { ok: true });
  const nextHash = createHash('sha512').update('new password').digest('hex');
  assert.equal(checkGroupwareRows([{ ...row, passwordHash: nextHash }], password).ok, false);
  assert.equal(checkGroupwareRows([{ ...row, passwordHash: nextHash }], 'new password').ok, true);
});

test('missing, duplicate, disabled, locked and unknown-state accounts fail closed', () => {
  for (const rows of [[], [row, row], [{ ...row, useYn: '0' }], [{ ...row, lockYn: '1' }], [{ ...row, lockYn: null }]]) {
    assert.equal(checkGroupwareRows(rows, password).ok, false);
  }
  assert.equal(checkGroupwareRows([{ ...row, useYn: '0' }], password).status, 403);
  assert.equal(checkGroupwareRows([{ ...row, lockYn: '1' }], password).status, 423);
});
