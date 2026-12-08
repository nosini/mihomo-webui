import type { Connection } from '~/types'
import { describe, expect, it } from 'vitest'
import {
  connectionValueAt,
  extraConnectionColumns,
  formatConnectionValue,
  isConnectionColumnCovered,
} from '../schemaColumns'

function connection(overrides: Record<string, unknown> = {}): Connection {
  return {
    id: 'conn-1',
    upload: 12,
    download: 34,
    start: '2026-01-01T00:00:00Z',
    chains: ['DIRECT'],
    rule: 'MATCH',
    rulePayload: '',
    metadata: {
      network: 'tcp',
      type: 'Socks5',
      sourceIP: '192.168.1.2',
      destinationIP: '1.1.1.1',
      sourcePort: 4321,
      destinationPort: 443,
      host: 'example.com',
      process: 'curl',
      processPath: '/usr/bin/curl',
      inboundUser: '',
      inboundName: '',
      inboundIP: '',
      remoteDestination: '',
      sniffHost: '',
      outboundDns: {
        server: 'https://dns.example/dns-query',
        cached: true,
      },
      flatpakApp: 'org.example.App',
    },
    ...overrides,
  } as unknown as Connection
}

describe('utils/schemaColumns', () => {
  it('recognises keys the built-in columns already display', () => {
    for (const key of [
      'metadata.host',
      'metadata.process',
      'metadata.sourceIP',
      'metadata.destinationIP',
      'metadata.destinationPort',
      'metadata.inboundUser',
      'upload',
      'download',
      'chains',
      'rule',
      'rulePayload',
    ]) {
      expect(isConnectionColumnCovered(key)).toBe(true)
    }
    expect(isConnectionColumnCovered('metadata.flatpakApp')).toBe(false)
    expect(isConnectionColumnCovered('metadata.outboundDns.server')).toBe(false)
  })

  it('offers only schema columns the built-ins do not cover, without duplicates', () => {
    const extra = extraConnectionColumns([
      { key: 'metadata.host', title: 'Host' },
      { key: 'metadata.process', title: 'Process' },
      { key: 'metadata.flatpakApp', title: 'Flatpak app' },
      { key: 'metadata.outboundDns', title: 'Outbound DNS' },
      { key: 'metadata.outboundDns.server', title: 'Answering nameserver' },
      { key: 'metadata.inboundPort', title: 'Inbound port' },
      { key: 'metadata.flatpakApp', title: 'Flatpak app' },
    ])

    expect(extra.map((column) => column.key)).toEqual([
      'metadata.flatpakApp',
      'metadata.outboundDns.server',
      'metadata.inboundPort',
    ])
  })

  it('reads dotted paths and returns undefined when one is missing', () => {
    const conn = connection()
    expect(connectionValueAt(conn, 'metadata.outboundDns.server')).toBe(
      'https://dns.example/dns-query',
    )
    expect(connectionValueAt(conn, 'metadata.flatpakApp')).toBe(
      'org.example.App',
    )
    expect(connectionValueAt(conn, 'metadata.outboundDns.missing')).toBe(
      undefined,
    )
    expect(connectionValueAt(conn, 'metadata.host.length')).toBeUndefined()
  })

  it('never walks the prototype chain on server-supplied keys', () => {
    const conn = connection()
    expect(connectionValueAt(conn, 'metadata.constructor')).toBeUndefined()
    expect(connectionValueAt(conn, 'chains.forEach')).toBeUndefined()
    expect(connectionValueAt(conn, '__proto__.polluted')).toBeUndefined()
    expect(connectionValueAt(conn, 'rule.toString')).toBeUndefined()
  })

  it('formats booleans, arrays and empty values for a cell', () => {
    expect(formatConnectionValue(true)).toBe('✓')
    expect(formatConnectionValue(false)).toBe('')
    expect(formatConnectionValue(['a', 'b'])).toBe('a, b')
    expect(formatConnectionValue(42)).toBe('42')
    expect(formatConnectionValue(null)).toBe('')
    expect(formatConnectionValue(undefined)).toBe('')
  })
})
