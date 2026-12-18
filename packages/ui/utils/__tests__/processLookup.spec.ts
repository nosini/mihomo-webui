import type { ProcessLookupHealth } from '~/types'
import { describe, expect, it } from 'vitest'
import {
  formatHeartbeatAge,
  getProcessLookupStatus,
  isNotFoundError,
  isProcessLookupHealth,
} from '../processLookup'

function makeHealth(
  overrides: Partial<ProcessLookupHealth> = {},
): ProcessLookupHealth {
  return {
    supported: true,
    bpfOnly: false,
    mapPath: '/run/mihomo-bpf/conn_owners',
    maps: {
      open: true,
      abiVersion: 2,
      execMapsOpen: true,
    },
    wine: {
      present: true,
      abiVersion: 1,
      heartbeatAgeSeconds: 1,
      stale: false,
    },
    cgroups: {
      available: true,
      mapOpen: true,
      pathsMapOpen: true,
      source: 'bpf',
    },
    counters: {
      bpfHits: 120,
      bpfMisses: 3,
      procFallbacks: 1,
      wineKnown: 14,
      wineUnknown: 0,
      wineStaleRefused: 0,
      cgroupKnown: 90,
      cgroupUnknown: 2,
    },
    ...overrides,
  }
}

describe('utils/processLookup', () => {
  describe('isProcessLookupHealth', () => {
    it('accepts a valid supported snapshot', () => {
      expect(isProcessLookupHealth(makeHealth())).toBe(true)
    })

    it('accepts an unsupported build snapshot', () => {
      expect(
        isProcessLookupHealth({
          supported: false,
          message: 'process lookup BPF reader is not built on this platform',
        }),
      ).toBe(true)
    })

    it('rejects null, primitives, empty objects, and incomplete shapes', () => {
      expect(isProcessLookupHealth(null)).toBe(false)
      expect(isProcessLookupHealth('ok')).toBe(false)
      expect(isProcessLookupHealth({})).toBe(false)
      expect(isProcessLookupHealth({ supported: true })).toBe(false)
      expect(
        isProcessLookupHealth({
          supported: true,
          bpfOnly: false,
          mapPath: '',
          maps: {},
          wine: { present: false },
          cgroups: { available: false },
          counters: {},
        }),
      ).toBe(false)
    })
  })

  describe('isNotFoundError', () => {
    it('returns true for HTTP 404 and 405 errors', () => {
      expect(isNotFoundError({ response: { status: 404 } })).toBe(true)
      expect(isNotFoundError({ response: { status: 405 } })).toBe(true)
    })

    it('returns false for other statuses and non-HTTP errors', () => {
      expect(isNotFoundError({ response: { status: 500 } })).toBe(false)
      expect(isNotFoundError({ response: { status: 401 } })).toBe(false)
      expect(isNotFoundError(new Error('network'))).toBe(false)
      expect(isNotFoundError(null)).toBe(false)
    })
  })

  describe('getProcessLookupStatus', () => {
    it('returns ok when everything is open and fresh', () => {
      expect(getProcessLookupStatus(makeHealth())).toBe('ok')
    })

    it('returns unsupported when supported is false', () => {
      expect(getProcessLookupStatus(makeHealth({ supported: false }))).toBe(
        'unsupported',
      )
    })

    it('returns error when maps report an error or BPF-only mode has a closed map', () => {
      expect(
        getProcessLookupStatus(
          makeHealth({
            maps: {
              open: false,
              abiVersion: 0,
              error: 'ABI mismatch',
              execMapsOpen: false,
            },
          }),
        ),
      ).toBe('error')

      expect(
        getProcessLookupStatus(
          makeHealth({
            bpfOnly: true,
            maps: { open: false, abiVersion: 0, execMapsOpen: false },
          }),
        ),
      ).toBe('error')
    })

    it('returns warning on stale Wine heartbeat, closed non-only map, or secondary errors', () => {
      expect(
        getProcessLookupStatus(
          makeHealth({
            wine: {
              present: true,
              abiVersion: 1,
              heartbeatAgeSeconds: 12,
              stale: true,
            },
          }),
        ),
      ).toBe('warning')

      expect(
        getProcessLookupStatus(
          makeHealth({
            bpfOnly: false,
            maps: { open: false, abiVersion: 0, execMapsOpen: false },
          }),
        ),
      ).toBe('warning')

      expect(
        getProcessLookupStatus(
          makeHealth({
            cgroups: {
              available: false,
              mapOpen: false,
              pathsMapOpen: false,
              source: 'cgroupfs',
              rootError: 'permission denied',
            },
          }),
        ),
      ).toBe('warning')
    })
  })

  describe('formatHeartbeatAge', () => {
    it('formats seconds, minutes and negative clock-ahead ages', () => {
      expect(formatHeartbeatAge(0)).toBe('0s')
      expect(formatHeartbeatAge(4)).toBe('4s')
      expect(formatHeartbeatAge(60)).toBe('1m')
      expect(formatHeartbeatAge(125)).toBe('2m 5s')
      expect(formatHeartbeatAge(-3)).toBe('-3s')
    })
  })
})
