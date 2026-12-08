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

export function schemaSectionLabelKey(section: string): string | null {
  // Object.hasOwn: a section like "toString" must not resolve to a
  // prototype property and end up passed to t().
  return Object.hasOwn(SECTION_I18N_KEYS, section)
    ? SECTION_I18N_KEYS[section]!
    : null
}

// A section this build does not know still gets a readable heading.
export function titleCaseSection(section: string): string {
  return section
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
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

export type NumberInputError =
  'not-a-number' | 'not-an-integer' | 'below-minimum' | 'above-maximum'

export interface NumberInputResult {
  value?: number
  error?: NumberInputError
}

export interface ArrayInputResult {
  value?: unknown[]
  line?: number
  error?: NumberInputError
}

// Number validation for a single input or array line. `type: integer` fields
// reject fractions; minimum/maximum are enforced so a bad value is never
// patched (PATCH /configs would kill a listener with it).
export function parseNumberInput(
  raw: string,
  schema: ConfigJsonSchema | undefined,
): NumberInputResult {
  // Number('') is 0; an empty entry is not a number.
  if (!raw.trim()) return { error: 'not-a-number' }
  const value = Number(raw)
  if (!Number.isFinite(value)) return { error: 'not-a-number' }
  if (schemaType(schema) === 'integer' && !Number.isInteger(value))
    return { error: 'not-an-integer' }
  if (typeof schema?.minimum === 'number' && value < schema.minimum)
    return { error: 'below-minimum' }
  if (typeof schema?.maximum === 'number' && value > schema.maximum)
    return { error: 'above-maximum' }
  return { value }
}

// One textarea item per line. Blank lines are dropped; integer/number item
// schemas turn the remaining lines into numbers. Any invalid line rejects the
// whole edit (with its 1-based line number) instead of dropping lines.
export function parseArrayInput(
  text: string,
  itemSchema?: ConfigJsonSchema,
): ArrayInputResult {
  // Keep each entry's textarea line number (1-based) for error messages.
  const lines = text
    .split('\n')
    .map((line, index) => ({ text: line.trim(), number: index + 1 }))
    .filter((line) => line.text.length > 0)
  const itemType = schemaType(itemSchema)
  if (itemType !== 'integer' && itemType !== 'number')
    return { value: lines.map((line) => line.text) }
  const values: number[] = []
  for (const line of lines) {
    const result = parseNumberInput(line.text, itemSchema)
    if (result.error) return { line: line.number, error: result.error }
    values.push(result.value!)
  }
  return { value: values }
}

// Equal by content for arrays and plain objects, so an unchanged edit (e.g.
// a trailing blank line in an array textarea) does not emit a spurious PATCH.
export function schemaValuesEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length)
      return false
    return a.every((item, index) => schemaValuesEqual(item, b[index]))
  }
  if (isRecord(a) && isRecord(b)) {
    const keys = Object.keys(a)
    if (keys.length !== Object.keys(b).length) return false
    return keys.every(
      (key) => Object.hasOwn(b, key) && schemaValuesEqual(a[key], b[key]),
    )
  }
  return false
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

// GET /configs omits `omitempty` zero values, so a tun.* field that was
// turned off or cleared would vanish from the form with no way back. Show
// such fields with the schema default or a type-appropriate zero value.
export function missingRuntimeValue(schema: ConfigJsonSchema): unknown {
  if (schema.default !== undefined) return schema.default
  switch (schemaType(schema)) {
    case 'boolean':
      return false
    case 'string':
      return ''
    case 'array':
      return []
    default:
      // Numbers stay unset: the input renders blank instead of a fake 0.
      return undefined
  }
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
    if (!isRecord(property)) continue
    if (key === 'tun') {
      const currentTun = config.tun
      if (!property.properties || !isRecord(currentTun)) continue
      for (const [tunKey, tunProperty] of Object.entries(property.properties)) {
        if (!isRecord(tunProperty)) continue
        if (tunProperty['x-runtime'] !== true) continue
        addField(groups, 'tun', {
          name: `tun.${tunKey}`,
          schema: tunProperty,
          value: Object.hasOwn(currentTun, tunKey)
            ? currentTun[tunKey]
            : missingRuntimeValue(tunProperty),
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
// one row, joined with ", "; nested objects become `parent.child` rows, and an
// empty nested object keeps its row as "{}".
export function flattenJsonEntries(value: unknown, prefix = ''): JsonEntry[] {
  if (isRecord(value)) {
    if (prefix && Object.keys(value).length === 0)
      return [{ key: prefix, value: '{}' }]
    return Object.entries(value).flatMap(([key, item]) =>
      flattenJsonEntries(item, prefix ? `${prefix}.${key}` : key),
    )
  }
  if (prefix) return [{ key: prefix, value: formatJsonValue(value) }]
  return value === null || value === undefined
    ? []
    : [{ key: 'value', value: formatJsonValue(value) }]
}
