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

export function isServerSchemaDocument(
  value: unknown,
): value is ServerSchemaDocument {
  if (typeof value !== 'object' || value === null) return false
  const document = value as Partial<ServerSchemaDocument>
  return (
    document.version === SERVER_SCHEMA_VERSION &&
    typeof document.config === 'object' &&
    document.config !== null &&
    typeof document.config.properties === 'object'
  )
}
