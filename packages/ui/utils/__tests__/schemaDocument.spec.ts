import { describe, expect, it } from 'vitest'
import {
  isServerSchemaColumn,
  isServerSchemaDocument,
  isServerSchemaEndpoint,
  isServerSchemaNavItem,
} from '../../types/schema'

const validDocument = {
  version: 1,
  mihomo: '1.19.12',
  config: { type: 'object', properties: { mode: { type: 'string' } } },
  connections: {
    columns: [{ key: 'metadata.network', title: 'Network', type: 'string' }],
  },
  endpoints: [
    {
      method: 'GET',
      path: '/process-lookup',
      title: 'Process lookup',
      kind: 'status',
    },
  ],
  navigation: [{ id: 'settings', title: 'Settings', sections: ['general'] }],
}

describe('types/schema isServerSchemaDocument', () => {
  it('accepts a well-formed document', () => {
    expect(isServerSchemaDocument(validDocument)).toBe(true)
    // navigation is optional, and an empty list is still a document.
    expect(isServerSchemaDocument({ ...validDocument, navigation: [] })).toBe(
      true,
    )
    expect(
      isServerSchemaDocument({ ...validDocument, navigation: undefined }),
    ).toBe(true)
  })

  it('rejects non-documents and unknown versions', () => {
    expect(isServerSchemaDocument(null)).toBe(false)
    expect(isServerSchemaDocument('schema')).toBe(false)
    expect(isServerSchemaDocument({})).toBe(false)
    expect(isServerSchemaDocument({ ...validDocument, version: 2 })).toBe(false)
  })

  it('requires plain objects for config and config.properties', () => {
    expect(isServerSchemaDocument({ ...validDocument, config: null })).toBe(
      false,
    )
    expect(
      isServerSchemaDocument({
        ...validDocument,
        config: { properties: null },
      }),
    ).toBe(false)
    // `[]` is typeof "object" but not a properties map.
    expect(
      isServerSchemaDocument({ ...validDocument, config: { properties: [] } }),
    ).toBe(false)
  })

  it('requires a well-typed endpoints array', () => {
    expect(isServerSchemaDocument({ ...validDocument, endpoints: null })).toBe(
      false,
    )
    expect(isServerSchemaDocument({ ...validDocument, endpoints: {} })).toBe(
      false,
    )
    // An entry without a method would crash every endpoint consumer.
    expect(
      isServerSchemaDocument({
        ...validDocument,
        endpoints: [{ path: '/x', title: 'X', kind: 'action' }],
      }),
    ).toBe(false)
    expect(
      isServerSchemaDocument({
        ...validDocument,
        endpoints: [{ method: 'GET', path: '/x', title: 'X', kind: 'weird' }],
      }),
    ).toBe(false)
  })

  it('requires a well-typed connections.columns array', () => {
    expect(
      isServerSchemaDocument({ ...validDocument, connections: null }),
    ).toBe(false)
    expect(
      isServerSchemaDocument({
        ...validDocument,
        connections: { columns: 'columns' },
      }),
    ).toBe(false)
    // A column without a key cannot be read from a connection.
    expect(
      isServerSchemaDocument({
        ...validDocument,
        connections: { columns: [{ title: 'No key' }] },
      }),
    ).toBe(false)
    expect(
      isServerSchemaDocument({
        ...validDocument,
        connections: { columns: [{ key: 'a.b', title: 7 }] },
      }),
    ).toBe(false)
  })

  it('requires navigation to be an array of well-typed items', () => {
    expect(isServerSchemaDocument({ ...validDocument, navigation: {} })).toBe(
      false,
    )
    expect(
      isServerSchemaDocument({ ...validDocument, navigation: 'settings' }),
    ).toBe(false)
    expect(
      isServerSchemaDocument({
        ...validDocument,
        navigation: [{ title: 'No id' }],
      }),
    ).toBe(false)
    expect(
      isServerSchemaDocument({
        ...validDocument,
        navigation: [
          { id: 'settings', title: 'Settings', sections: 'general' },
        ],
      }),
    ).toBe(false)
  })
})

describe('types/schema entry predicates', () => {
  it('isServerSchemaEndpoint', () => {
    expect(
      isServerSchemaEndpoint({
        method: 'POST',
        path: '/restart',
        title: 'Restart',
        kind: 'action',
        confirm: true,
        description: 'Restart mihomo',
      }),
    ).toBe(true)
    expect(isServerSchemaEndpoint(null)).toBe(false)
    expect(isServerSchemaEndpoint({ method: 'GET', path: '/x' })).toBe(false)
    expect(
      isServerSchemaEndpoint({
        method: 'GET',
        path: '/x',
        title: 'X',
        kind: 'status',
        confirm: 'yes',
      }),
    ).toBe(false)
  })

  it('isServerSchemaColumn', () => {
    expect(isServerSchemaColumn({ key: 'a.b' })).toBe(true)
    expect(isServerSchemaColumn({ key: 'a.b', title: 'AB', type: 1 })).toBe(
      false,
    )
    expect(isServerSchemaColumn({ title: 'no key' })).toBe(false)
  })

  it('isServerSchemaNavItem', () => {
    expect(
      isServerSchemaNavItem({
        id: 'logs',
        title: 'Logs',
        icon: 'file-stack',
        endpoint: '/logs',
        sections: ['general'],
      }),
    ).toBe(true)
    expect(isServerSchemaNavItem({ id: 'x', title: 'X', endpoint: 42 })).toBe(
      false,
    )
    expect(isServerSchemaNavItem('logs')).toBe(false)
  })
})
