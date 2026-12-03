import { createHash, timingSafeEqual } from 'node:crypto';

export const GROUPWARE_PASSWORD_MANAGED = '비밀번호는 그룹웨어에서 변경하거나 초기화해 주세요.';

export function usesGroupwarePassword(user, env = process.env) {
  return String(env.GROUPWARE_AUTH_ENABLED || '').trim().toLowerCase() === 'true'
    && !!String(user?.externalEmpId || '').trim();
}

export function groupwareAuthConfig(env = process.env) {
  const database = String(env.GROUPWARE_AUTH_DATABASE || '').trim();
  const corporationCode = String(env.GROUPWARE_AUTH_CORPORATION_CODE || '').trim();
  if (!/^[a-zA-Z0-9_]+$/.test(database) || !corporationCode) {
    throw new Error('GROUPWARE_AUTH_NOT_CONFIGURED');
  }
  return { database, corporationCode };
}

/** Same UTF-8 SHA-512 hex representation as groupware StringUtil.getSHA512PW. */
export function verifyGroupwarePassword(password, storedHash) {
  if (typeof password !== 'string' || !password || !/^[a-f0-9]{128}$/i.test(storedHash || '')) return false;
  const actual = createHash('sha512').update(password, 'utf8').digest();
  return timingSafeEqual(actual, Buffer.from(storedHash, 'hex'));
}

/** Missing or ambiguous identities never fall back to the old local password. */
export function checkGroupwareRows(rows, password) {
  if (!Array.isArray(rows) || rows.length !== 1) return { ok: false, status: 401, code: 'PASSWORD_MISMATCH' };
  const row = rows[0];
  if (String(row.useYn).trim() !== '1') return { ok: false, status: 403, code: 'GROUPWARE_ACCOUNT_DISABLED' };
  if (String(row.lockYn).trim() !== '0') return { ok: false, status: 423, code: 'GROUPWARE_ACCOUNT_LOCKED' };
  return verifyGroupwarePassword(password, row.passwordHash)
    ? { ok: true }
    : { ok: false, status: 401, code: 'PASSWORD_MISMATCH' };
}
