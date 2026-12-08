import type { ServerSchemaDocument } from '~/types/schema'
import { describe, expect, it } from 'vitest'
import { isServerSchemaDocument } from '~/types/schema'
import {
  configGeneralKeys,
  configSectionSchema,
  defaultForSchema,
  resolveConfigSchema,
} from '../configSchema'
import { setServerConfigSchema } from '../serverConfigSchema'
import fixtureJson from './fixtures/mihomo-schema.json'

// A trimmed copy of the /schema document a real mihomo serves (proxy,
// proxy-group and listener unions with their realistic `required` arrays,
// plus tunnels, external-controller-cors, geox-url and tun).
const fixture = fixtureJson as unknown as ServerSchemaDocument

describe('mihomo /schema snapshot', () => {
  const config = fixture.config
  const proxies = config.properties!.proxies!
  const proxyGroups = config.properties!['proxy-groups']!
  const listeners = config.properties!.listeners!

  it('passes the document validation', () => {
    expect(isServerSchemaDocument(fixture)).toBe(true)
  })

  it('keeps tunnels out of general and the cors/geox objects in it', () => {
    setServerConfigSchema(config)
    const keys = configGeneralKeys()
    expect(keys).not.toContain('tunnels')
    expect(keys).toContain('external-controller-cors')
    expect(keys).toContain('geox-url')
    expect(configSectionSchema('tunnels').type).toBe('array')
  })

  it('resolves a partial proxy by its discriminator, not the first variant', () => {
    setServerConfigSchema(config)
    // proxy.direct requires ['type', 'name']; a new draft has neither yet.
    const direct = resolveConfigSchema(proxies.items, { type: 'direct' })
    expect(direct.properties?.type?.const).toBe('direct')
    expect(direct.required).toEqual(['type', 'name'])

    const vmess = resolveConfigSchema(proxies.items, {
      type: 'vmess',
      name: 'n1',
    })
    expect(vmess.properties?.type?.const).toBe('vmess')
    expect(vmess.properties).toHaveProperty('uuid')
  })

  it('resolves proxy-group and listener unions the same way', () => {
    setServerConfigSchema(config)
    const group = resolveConfigSchema(proxyGroups.items, {
      type: 'url-test',
      name: 'g',
    })
    expect(group.properties?.type?.const).toBe('url-test')
    expect(group.properties).toHaveProperty('interval')

    const listener = resolveConfigSchema(listeners.items, {
      type: 'tunnel',
    })
    expect(listener.properties?.type?.const).toBe('tunnel')
    expect(listener.properties).toHaveProperty('target')
  })

  it('clones non-primitive defaults from the server schema', () => {
    setServerConfigSchema(config)
    const dnsHijack = config.properties!.tun!.properties!['dns-hijack']!
    expect(defaultForSchema(dnsHijack)).toEqual(['0.0.0.0:53'])
  })
})
