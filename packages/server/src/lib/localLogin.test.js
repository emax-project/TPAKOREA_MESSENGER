import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { resolveLocalLogin } from './localLogin.js';

const syntheticUser = { id: 'synthetic', email: '00001@tpakorea.local' };
const realUser = { id: 'real', email: 'employee@tpakorea.co.kr', externalEmpId: '00021' };
const ldapUser = { id: 'ldap', email: '00001@csin.kr' };
const users = [syntheticUser, realUser, ldapUser];
const options = {
  findUserByEmail: async (email) => users.find((user) => user.email === email) || null,
  findUserByEmployeeId: async (externalEmpId) => users.find((user) => user.externalEmpId === externalEmpId) || null,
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

test('TPA employee number finds an account registered with a real company email', async () => {
  assert.equal(await resolveLocalLogin(' 00021 ', options), realUser);
  assert.equal(await resolveLocalLogin('21', options), null);
});

test('configured TPA employee identity takes precedence over an email-shaped alias', async () => {
  assert.equal(await resolveLocalLogin('00021', {
    ...options,
    findUserByEmail: async () => syntheticUser,
  }), realUser);
});

test('email login, LDAP, and unconfigured installations do not use employee lookup', async () => {
  const findUserByEmployeeId = async () => { throw new Error('unexpected employee lookup'); };
  assert.equal(await resolveLocalLogin(realUser.email, { ...options, findUserByEmployeeId }), realUser);
  assert.equal(await resolveLocalLogin('00001', { ...options, findUserByEmployeeId, ldapEnabled: true }), ldapUser);
  assert.equal(await resolveLocalLogin('00001', { ...options, findUserByEmployeeId, syntheticEmailDomain: '' }), ldapUser);
});

test('a failed employee lookup does not fall back to a different account', async () => {
  await assert.rejects(resolveLocalLogin('00021', {
    ...options,
    findUserByEmployeeId: async () => { throw new Error('database unavailable'); },
  }), /database unavailable/);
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
