import type { ProcessLookupHealth } from '~/types'

export type ProcessLookupStatus = 'ok' | 'warning' | 'error' | 'unsupported'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isProcessLookupHealth(
  value: unknown,
): value is ProcessLookupHealth {
  if (!isRecord(value) || typeof value.supported !== 'boolean') {
    return false
  }
  if (!value.supported) {
    return true
  }
  return (
    typeof value.bpfOnly === 'boolean' &&
    typeof value.mapPath === 'string' &&
    isRecord(value.maps) &&
    typeof value.maps.open === 'boolean' &&
    isRecord(value.wine) &&
    typeof value.wine.present === 'boolean' &&
    isRecord(value.cgroups) &&
    typeof value.cgroups.available === 'boolean' &&
    isRecord(value.counters)
  )
}

export function isNotFoundError(err: unknown): boolean {
  if (!isRecord(err) || !isRecord(err.response)) {
    return false
  }
  const status = err.response.status
  return status === 404 || status === 405
}

export function getProcessLookupStatus(
  health: ProcessLookupHealth,
): ProcessLookupStatus {
  if (!health.supported) {
    return 'unsupported'
  }
  if (health.maps.error || (health.bpfOnly && !health.maps.open)) {
    return 'error'
  }
  if (
    (health.mapPath !== '' && !health.maps.open) ||
    !!health.maps.execMapsError ||
    !!health.cgroups.mapError ||
    !!health.cgroups.rootError ||
    health.wine.stale
  ) {
    return 'warning'
  }
  return 'ok'
}

export function formatHeartbeatAge(seconds: number): string {
  if (seconds < 0) {
    return `${seconds}s`
  }
  if (seconds < 60) {
    return `${seconds}s`
  }
  const minutes = Math.floor(seconds / 60)
  const rem = seconds % 60
  return rem > 0 ? `${minutes}m ${rem}s` : `${minutes}m`
}
