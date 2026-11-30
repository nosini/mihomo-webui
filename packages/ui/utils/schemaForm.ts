import type { ConfigJsonSchema } from '~/utils/configSchema'

export type SchemaWidget =
  'boolean' | 'enum' | 'number' | 'text' | 'array' | 'object' | 'json'

export interface SchemaFormField {
  name: string
  schema: ConfigJsonSchema
  value: unknown
}

export interface SchemaFormSection {
  id: string
  fields: SchemaFormField[]
}

export interface JsonEntry {
  key: string
  value: string
}

// The order the runtime settings are shown in on the config page.
export const SCHEMA_SECTION_ORDER = [
  'general',
  'inbound',
  'process',
  'dns',
  'tun',
  'sniffer',
  'geodata',
  'controller',
  'advanced',
] as const

const SECTION_I18N_KEYS: Record<string, string> = {
  general: 'schemaSectionGeneral',
  inbound: 'schemaSectionInbound',
  process: 'schemaSectionProcess',
  dns: 'schemaSectionDns',
  tun: 'schemaSectionTun',
  sniffer: 'schemaSectionSniffer',
  geodata: 'schemaSectionGeodata',
  controller: 'schemaSectionController',
  advanced: 'schemaSectionAdvanced',
}

export function schemaSectionLabelKey(section: string): string {
  return SECTION_I18N_KEYS[section] ?? 'schemaSectionAdvanced'
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function schemaType(schema: ConfigJsonSchema | undefined): string | undefined {
  const type = schema?.type
  if (Array.isArray(type))
    return type.find((item) => item !== 'null') ?? type[0]
  return type
}

export function isScalarArray(schema: ConfigJsonSchema | undefined): boolean {
  if (!schema || schemaType(schema) !== 'array' || !schema.items) return false
  const itemType = schemaType(schema.items)
  return (
    itemType !== 'object' &&
    itemType !== 'array' &&
    !schema.items.properties &&
    !schema.items.items
  )
}

// Pick the control that fits a schema. Anything we cannot edit sensibly (an
// array of objects, a map, a union without a usable type) falls back to a
// read-only JSON preview.
export function schemaWidget(
  schema: ConfigJsonSchema | undefined,
): SchemaWidget {
  if (!schema) return 'json'
  const type = schemaType(schema)
  if (type === 'boolean') return 'boolean'
  if (schema.enum?.length) return 'enum'
  if (type === 'integer' || type === 'number') return 'number'
  if (isScalarArray(schema)) return 'array'
  if (
    type === 'object' &&
    schema.properties &&
    Object.keys(schema.properties).length
  ) {
    return 'object'
  }
  if (type === 'string') return 'text'
  return 'json'
}

// One textarea item per line. Blank lines are dropped; integer/number item
// schemas turn the remaining lines into numbers.
export function parseArrayInput(
  text: string,
  itemSchema?: ConfigJsonSchema,
): unknown[] {
  const lines = text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
  const itemType = schemaType(itemSchema)
  if (itemType === 'integer' || itemType === 'number') {
    return lines
      .map((line) => Number(line))
      .filter((value) => Number.isFinite(value))
  }
  return lines
}

export function arrayInputText(value: unknown): string {
  return Array.isArray(value)
    ? value.map((item) => String(item)).join('\n')
    : ''
}

// PATCH /configs body for one field. mihomo reads a missing `tun.enable` as
// false, so every tun field (other than enable itself) carries the current
// enable value along with the changed key.
export function buildConfigPatch(
  name: string,
  value: unknown,
  config: Record<string, unknown> | null | undefined,
): Record<string, unknown> {
  if (name.startsWith('tun.')) {
    const field = name.slice('tun.'.length)
    const currentTun = isRecord(config?.tun) ? config.tun : {}
    const enable = 'enable' in currentTun ? currentTun.enable : false
    if (field === 'enable') return { tun: { enable: value } }
    return { tun: { enable, [field]: value } }
  }
  return { [name]: value }
}

function addField(
  groups: Map<string, SchemaFormField[]>,
  section: string,
  field: SchemaFormField,
) {
  const fields = groups.get(section)
  if (fields) fields.push(field)
  else groups.set(section, [field])
}

// Build the runtime-settings form from the server schema and the values GET
// /configs returned. A field is shown only when it is `x-runtime` and the
// current config actually contains it. TUN is flattened one level. Sections
// follow `sectionOrder` (the server's settings navigation, or the built-in
// order), with any section it does not list appended so nothing is hidden.
export function buildRuntimeSections(
  schema: ConfigJsonSchema | null | undefined,
  config: Record<string, unknown> | null | undefined,
  sectionOrder: readonly string[] = SCHEMA_SECTION_ORDER,
): SchemaFormSection[] {
  if (!schema?.properties || !config) return []
  const groups = new Map<string, SchemaFormField[]>()

  for (const [key, property] of Object.entries(schema.properties)) {
    if (key === 'tun') {
      const currentTun = config.tun
      if (!property.properties || !isRecord(currentTun)) continue
      for (const [tunKey, tunProperty] of Object.entries(property.properties)) {
        if (tunProperty['x-runtime'] !== true) continue
        if (!Object.hasOwn(currentTun, tunKey)) continue
        addField(groups, 'tun', {
          name: `tun.${tunKey}`,
          schema: tunProperty,
          value: currentTun[tunKey],
        })
      }
      continue
    }

    if (property['x-runtime'] !== true) continue
    if (!Object.hasOwn(config, key)) continue
    const section =
      typeof property['x-section'] === 'string'
        ? property['x-section']
        : 'general'
    addField(groups, section, {
      name: key,
      schema: property,
      value: config[key],
    })
  }

  // Sections in the requested order, then any section a newer mihomo
  // introduces, so no runtime setting is left out.
  const known = new Set<string>(sectionOrder)
  const order = [
    ...sectionOrder.filter((section) => groups.has(section)),
    ...[...groups.keys()].filter((section) => !known.has(section)),
  ]
  return order.map((section) => ({
    id: section,
    fields: groups.get(section) ?? [],
  }))
}

function formatJsonValue(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (Array.isArray(value)) return value.map(formatJsonValue).join(', ')
  if (isRecord(value)) return JSON.stringify(value)
  return String(value)
}

// Flatten a status endpoint's JSON into dotted key/value rows. Arrays stay on
// one row, joined with ", "; nested objects become `parent.child` rows.
export function flattenJsonEntries(value: unknown, prefix = ''): JsonEntry[] {
  if (isRecord(value)) {
    return Object.entries(value).flatMap(([key, item]) =>
      flattenJsonEntries(item, prefix ? `${prefix}.${key}` : key),
    )
  }
  if (prefix) return [{ key: prefix, value: formatJsonValue(value) }]
  return value === null || value === undefined
    ? []
    : [{ key: 'value', value: formatJsonValue(value) }]
}
