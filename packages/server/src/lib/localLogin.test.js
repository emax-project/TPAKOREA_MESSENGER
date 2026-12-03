import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { resolveLocalLogin } from './localLogin.js';

const syntheticUser = { id: 'synthetic', email: '00001@tpakorea.local' };
const realUser = { id: 'real', email: 'employee@tpakorea.co.kr' };
const ldapUser = { id: 'ldap', email: '00001@csin.kr' };
const users = [syntheticUser, realUser, ldapUser];
const options = {
  findUserByEmail: async (email) => users.find((user) => user.email === email) || null,
  ldapEnabled: false,
  ldapEmailDomain: 'csin.kr',
  syntheticEmailDomain: 'tpakorea.local',
};

test('TPA bare employee number preserves leading zeros and selects synthetic account', async () => {
  assert.equal(await resolveLocalLogin(' 00001 ', options), syntheticUser);
  assert.equal(await resolveLocalLogin('00001@tpakorea.local', options), syntheticUser);
});

test('existing real email login remains available', async () => {
  assert.equal(await resolveLocalLogin(' EMPLOYEE@TPAKOREA.CO.KR ', options), realUser);
});

test('LDAP installations retain LDAP lookup even if a synthetic domain is configured', async () => {
  assert.equal(await resolveLocalLogin('00001', { ...options, ldapEnabled: true }), ldapUser);
});

test('missing synthetic configuration retains legacy lookup', async () => {
  assert.equal(await resolveLocalLogin('00001', { ...options, syntheticEmailDomain: '' }), ldapUser);
});

test('unknown, blank, and numeric IDs without leading zeros do not match another employee', async () => {
  for (const input of ['unknown', '', '   ', '1', '00001@other.local']) {
    assert.equal(await resolveLocalLogin(input, options), null);
  }
});
