import { describe, expect, it } from 'vitest'
import { normalizeRuleType } from '../ruleTypes'

describe('normalizeRuleType', () => {
  it('matches Go rule type names with config names', () => {
    const pairs: Array<[string, string]> = [
      ['DomainSuffix', 'DOMAIN-SUFFIX'],
      ['IPCIDR', 'IP-CIDR'],
      ['Match', 'MATCH'],
      ['SrcGeoIP', 'SRC-GEOIP'],
      ['WineProcessNameRegex', 'WINE-PROCESS-NAME-REGEX'],
      ['FlatpakApp', 'FLATPAK-APP'],
      ['SystemdUnit', 'SYSTEMD-UNIT'],
      ['SubRules', 'SUB-RULE'],
    ]
    for (const [goName, configName] of pairs)
      expect(normalizeRuleType(goName)).toBe(normalizeRuleType(configName))
  })
})
