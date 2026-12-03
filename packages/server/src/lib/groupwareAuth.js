import { getPartnerPool, sql } from './partnerMssql.js';
import { checkGroupwareRows, groupwareAuthConfig } from './groupwarePassword.js';

export async function authenticateGroupware(user, password, { getPool = getPartnerPool, env = process.env } = {}) {
  try {
    const { database, corporationCode } = groupwareAuthConfig(env);
    const pool = await getPool();
    const result = await pool.request()
      .input('loginId', sql.VarChar(100), String(user.externalEmpId).trim())
      .input('corporationCode', sql.VarChar(100), corporationCode)
      .query(`SELECT TOP (2) u.LOGIN_PASSWORD AS passwordHash, u.USE_YN AS useYn,
                     u.USER_LOCK_YN AS lockYn
                FROM [${database}].dbo.COMM_USER u
                JOIN [${database}].dbo.COMM_CORPORATION c
                  ON c.COMM_CORPORATION_ID = u.COMM_CORPORATION_ID
               WHERE u.LOGIN_ID = @loginId AND c.CORPORATION_CODE = @corporationCode`);
    return checkGroupwareRows(result.recordset, password);
  } catch {
    // Database errors can contain connection details. Return no credential or SQL data.
    console.error('[groupware-auth] authentication source unavailable');
    return { ok: false, status: 503, code: 'GROUPWARE_UNAVAILABLE' };
  }
}
