import type { Connection } from '~/types'
import type { ServerSchemaColumn } from '~/types/schema'

// Fields the built-in columns already display (directly or as part of a
// composite column). Schema columns whose key is in this set do not need an
// extra column.
export const BUILTIN_CONNECTION_COLUMN_FIELDS = [
  'metadata.network', // Type
  'metadata.type', // Type
  'metadata.sourceIP', // Source IP / Flow
  'metadata.destinationIP', // Host / Destination / Flow
  'metadata.sourcePort', // Source port / Flow
  'metadata.destinationPort', // Host
  'metadata.inboundIP', // Inbound user (fallback)
  'metadata.inboundName', // Inbound user (fallback)
  'metadata.inboundUser', // Inbound user
  'metadata.host', // Host / Host / Process / Flow
  'metadata.process', // Process / Host / Process
  'metadata.processPath', // Process (fallback)
  'metadata.remoteDestination', // Destination
  'metadata.sniffHost', // Sniff host
  'upload', // Upload / Traffic
  'download', // Download / Traffic
  'start', // Connect time
  'chains', // Chains / Rule / Chains
  'rule', // Rule / Rule / Chains
  'rulePayload', // Rule / Rule / Chains
] as const

const BUILTIN_CONNECTION_COLUMN_FIELD_SET = new Set<string>(
  BUILTIN_CONNECTION_COLUMN_FIELDS,
)

export function isConnectionColumnCovered(key: string): boolean {
  return BUILTIN_CONNECTION_COLUMN_FIELD_SET.has(key)
}

// Schema connection columns that the built-in table does not already show.
export function extraConnectionColumns(
  columns: readonly ServerSchemaColumn[],
): ServerSchemaColumn[] {
  const seen = new Set<string>()
  // An object column such as metadata.outboundDns is shown through its own
  // sub-columns (metadata.outboundDns.server, ...), not as raw JSON.
  const parents = new Set(
    columns.flatMap((column) => {
      const parts = column.key.split('.')
      return parts.slice(1).map((_, i) => parts.slice(0, i + 1).join('.'))
    }),
  )
  return columns.filter((column) => {
    if (!column.key || seen.has(column.key) || parents.has(column.key))
      return false
    seen.add(column.key)
    return !isConnectionColumnCovered(column.key)
  })
}

// Read a value from a connection by dotted path, e.g. metadata.outboundDns.server.
export function connectionValueAt(
  connection: Connection,
  path: string,
): unknown {
  let current: unknown = connection
  for (const part of path.split('.')) {
    if (typeof current !== 'object' || current === null) return undefined
    // Object.hasOwn: a column like "metadata.constructor" must not walk the
    // prototype chain and render a native function into the row.
    if (!Object.hasOwn(current, part)) return undefined
    current = (current as Record<string, unknown>)[part]
  }
  return current
}

// Render an extra column's value: booleans as ✓/blank, arrays joined with ", ".
export function formatConnectionValue(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'boolean') return value ? '✓' : ''
  if (Array.isArray(value)) return value.map(formatConnectionValue).join(', ')
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}
