// GET /rules reports rule types by mihomo's Go names (DomainSuffix, IPCIDR,
// SubRules), while the schema's x-rule-types use the config names
// (DOMAIN-SUFFIX, IP-CIDR, SUB-RULE). Compare them without case and dashes.
const ALIASES: Record<string, string> = { SUBRULES: 'SUBRULE' }

export function normalizeRuleType(type: string): string {
  const key = type.toUpperCase().replace(/[^A-Z0-9]/g, '')
  return ALIASES[key] ?? key
}
