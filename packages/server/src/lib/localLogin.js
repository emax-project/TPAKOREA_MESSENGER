/** Resolve bare employee IDs before legacy email aliases in configured partner installations.
 * LDAP installations retain their existing identifier lookup.
 */
export async function resolveLocalLogin(identifier, {
  findUserByEmail, findUserByEmployeeId, ldapEnabled, ldapEmailDomain, syntheticEmailDomain,
}) {
  const raw = String(identifier || '').trim();
  if (!raw) return null;
  const syntheticDomain = String(syntheticEmailDomain || '').trim().toLowerCase();
  if (!raw.includes('@') && !ldapEnabled && syntheticDomain && findUserByEmployeeId) {
    // Employees with real company emails have no employee-number email alias.
    // Preserve leading zeros and the exact identity; database errors must propagate.
    const user = await findUserByEmployeeId(raw);
    if (user) return user;
  }
  const candidates = new Set([raw, raw.toLowerCase()]);
  if (!raw.includes('@')) {
    const domains = [
      ...(!ldapEnabled && syntheticDomain ? [syntheticDomain] : []),
      ldapEmailDomain,
    ];
    for (const domain of domains) {
      if (!domain) continue;
      candidates.add(`${raw}@${domain}`);
      candidates.add(`${raw.toLowerCase()}@${domain}`);
    }
  }
  for (const email of candidates) {
    const user = await findUserByEmail(email);
    if (user) return user;
  }
  return null;
}
