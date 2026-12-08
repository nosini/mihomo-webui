// The document served by GET /schema on mihomo builds that describe
// themselves (see mihomo's docs/development.md). Stock mihomo returns 404 and
// the UI falls back to the bundled meta-json-schema.
import type { ConfigJsonSchema } from '~/utils/configSchema'

export const SERVER_SCHEMA_VERSION = 1

export interface ServerSchemaColumn {
  key: string
  title: string
  type?: string
  format?: string
}

export interface ServerSchemaEndpoint {
  method: string
  path: string
  title: string
  description?: string
  kind: 'status' | 'action'
  confirm?: boolean
}

export interface ServerSchemaNavItem {
  id: string
  title: string
  icon?: string
  endpoint?: string
  sections?: string[]
}

export interface ServerSchemaDocument {
  version: number
  mihomo: string
  config: ConfigJsonSchema
  connections: { columns: ServerSchemaColumn[] }
  endpoints: ServerSchemaEndpoint[]
  navigation?: ServerSchemaNavItem[]
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isServerSchemaColumn(
  value: unknown,
): value is ServerSchemaColumn {
  return (
    isPlainObject(value) &&
    typeof value.key === 'string' &&
    (value.title === undefined || typeof value.title === 'string') &&
    (value.type === undefined || typeof value.type === 'string') &&
    (value.format === undefined || typeof value.format === 'string')
  )
}

export function isServerSchemaEndpoint(
  value: unknown,
): value is ServerSchemaEndpoint {
  return (
    isPlainObject(value) &&
    typeof value.method === 'string' &&
    typeof value.path === 'string' &&
    typeof value.title === 'string' &&
    (value.kind === 'status' || value.kind === 'action') &&
    (value.description === undefined ||
      typeof value.description === 'string') &&
    (value.confirm === undefined || typeof value.confirm === 'boolean')
  )
}

export function isServerSchemaNavItem(
  value: unknown,
): value is ServerSchemaNavItem {
  return (
    isPlainObject(value) &&
    typeof value.id === 'string' &&
    typeof value.title === 'string' &&
    (value.icon === undefined || typeof value.icon === 'string') &&
    (value.endpoint === undefined || typeof value.endpoint === 'string') &&
    (value.sections === undefined ||
      (Array.isArray(value.sections) &&
        value.sections.every((section) => typeof section === 'string')))
  )
}

// Structural validation of the whole document: a malformed one is rejected so
// every schema-driven view falls back to the bundled behaviour instead of
// crashing on a bad entry.
export function isServerSchemaDocument(
  value: unknown,
): value is ServerSchemaDocument {
  if (!isPlainObject(value)) return false
  const document = value as Partial<ServerSchemaDocument> & {
    endpoints?: unknown
    connections?: { columns?: unknown }
    navigation?: unknown
  }
  return (
    document.version === SERVER_SCHEMA_VERSION &&
    isPlainObject(document.config) &&
    isPlainObject(document.config.properties) &&
    Array.isArray(document.endpoints) &&
    document.endpoints.every(isServerSchemaEndpoint) &&
    isPlainObject(document.connections) &&
    Array.isArray(document.connections.columns) &&
    document.connections.columns.every(isServerSchemaColumn) &&
    (document.navigation === undefined ||
      (Array.isArray(document.navigation) &&
        document.navigation.every(isServerSchemaNavItem)))
  )
}
