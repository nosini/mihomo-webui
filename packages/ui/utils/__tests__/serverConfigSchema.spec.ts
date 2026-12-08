import type { ConfigJsonSchema } from '../configSchema'
import { afterEach, describe, expect, it } from 'vitest'
import { isServerSchemaDocument } from '~/types/schema'
import {
  activeConfigSchema,
  configGeneralKeys,
  configSchemaSource,
  configSectionSchema,
  resolveConfigSchema,
} from '../configSchema'
import { setServerConfigSchema } from '../serverConfigSchema'

// A cut-down document in the shape mihomo's GET /schema serves.
const serverConfig: ConfigJsonSchema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  type: 'object',
  properties: {
    'mixed-port': { type: 'integer', 'x-runtime': true },
    mode: { type: 'string', enum: ['direct', 'global', 'rule'] },
    'lan-allowed-ips': { type: 'array', items: { type: 'string' } },
    authentication: { type: 'array', items: { type: 'string' } },
    dns: {
      type: 'object',
      properties: { enable: { type: 'boolean' } },
    },
    proxies: { type: 'array', items: { $ref: '#/$defs/proxy' } },
  },
  $defs: {
    proxy: {
      oneOf: [{ $ref: '#/$defs/proxy.ss' }, { $ref: '#/$defs/proxy.direct' }],
      'x-discriminator': 'type',
    },
    'proxy.ss': {
      type: 'object',
      properties: { type: { const: 'ss' }, cipher: { type: 'string' } },
      required: ['type', 'name'],
    },
    'proxy.direct': {
      type: 'object',
      properties: { type: { const: 'direct' } },
      required: ['type', 'name'],
    },
  },
}

describe('server config schema', () => {
  afterEach(() => setServerConfigSchema(null))

  it('falls back to the bundled schema', () => {
    expect(configSchemaSource()).toBe('bundled')
    expect(configGeneralKeys()).toContain('mixed-port')
  })

  it('replaces the bundled schema when set', () => {
    setServerConfigSchema(serverConfig)
    expect(configSchemaSource()).toBe('server')
    expect(activeConfigSchema()).toBe(serverConfig)
  })

  it('treats scalar top-level keys as general', () => {
    setServerConfigSchema(serverConfig)
    expect(configGeneralKeys()).toEqual([
      'mixed-port',
      'mode',
      'lan-allowed-ips',
    ])
    expect(configSectionSchema('dns').properties).toHaveProperty('enable')
    expect(configSectionSchema('authentication').type).toBe('array')
  })

  it('resolves $defs references and picks the proxy type by its value', () => {
    setServerConfigSchema(serverConfig)
    const item = configSectionSchema('proxies').items!
    expect(
      resolveConfigSchema(item, { type: 'ss', cipher: 'aes-128-gcm' })
        .properties,
    ).toHaveProperty('cipher')
    // A partial { type: 'direct' } (name not filled in yet) only matches via
    // the x-discriminator, never by falling back to the first variant.
    expect(
      resolveConfigSchema(item, { type: 'direct' }).properties?.type?.const,
    ).toBe('direct')
    expect(
      resolveConfigSchema(item, { type: 'direct' }).properties,
    ).not.toHaveProperty('cipher')
  })

  it('resolves a $ref through prototype keys to an empty schema', () => {
    setServerConfigSchema(serverConfig)
    // A hostile or broken ref like "#/constructor" must not walk the
    // prototype chain of the schema object.
    expect(resolveConfigSchema({ $ref: '#/constructor' })).toEqual({})
    expect(resolveConfigSchema({ $ref: '#/$defs/toString' })).toEqual({})
  })

  it('accepts only known document versions', () => {
    const document = {
      version: 1,
      mihomo: 'test',
      config: serverConfig,
      connections: { columns: [] },
      endpoints: [],
    }
    expect(isServerSchemaDocument(document)).toBe(true)
    expect(isServerSchemaDocument({ ...document, version: 2 })).toBe(false)
    expect(isServerSchemaDocument({})).toBe(false)
    expect(isServerSchemaDocument(null)).toBe(false)
  })
})
