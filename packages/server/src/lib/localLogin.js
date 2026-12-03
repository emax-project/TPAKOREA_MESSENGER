/** Resolve bare employee IDs against the configured synthetic email domain.
 * LDAP installations retain their existing identifier lookup.
 */
export async function resolveLocalLogin(identifier, {
  findUserByEmail, ldapEnabled, ldapEmailDomain, syntheticEmailDomain,
}) {
  const raw = String(identifier || '').trim();
  if (!raw) return null;
  const candidates = new Set([raw, raw.toLowerCase()]);
  if (!raw.includes('@')) {
    const syntheticDomain = String(syntheticEmailDomain || '').trim().toLowerCase();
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
