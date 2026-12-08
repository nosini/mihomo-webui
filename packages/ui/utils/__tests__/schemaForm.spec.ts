import type { ConfigJsonSchema } from '~/utils/configSchema'
import { describe, expect, it } from 'vitest'
import {
  arrayInputText,
  buildConfigPatch,
  buildRuntimeSections,
  flattenJsonEntries,
  parseArrayInput,
  parseNumberInput,
  schemaSectionLabelKey,
  schemaValuesEqual,
  schemaWidget,
  titleCaseSection,
} from '../schemaForm'

describe('utils/schemaForm', () => {
  describe('schemaWidget', () => {
    it('picks a control from the schema type', () => {
      expect(schemaWidget({ type: 'boolean' })).toBe('boolean')
      expect(schemaWidget({ type: 'string' })).toBe('text')
      expect(schemaWidget({ type: 'string', enum: ['a', 'b'] })).toBe('enum')
      expect(schemaWidget({ type: 'integer', minimum: 0 })).toBe('number')
      expect(schemaWidget({ type: 'number' })).toBe('number')
      expect(schemaWidget({ type: 'array', items: { type: 'string' } })).toBe(
        'array',
      )
      expect(
        schemaWidget({
          type: 'object',
          properties: { a: { type: 'string' } },
        }),
      ).toBe('object')
    })

    it('falls back to JSON for arrays of objects and unknown shapes', () => {
      expect(
        schemaWidget({
          type: 'array',
          items: { type: 'object', properties: { a: { type: 'string' } } },
        }),
      ).toBe('json')
      expect(schemaWidget({ type: 'array', items: { type: 'array' } })).toBe(
        'json',
      )
      expect(schemaWidget({})).toBe('json')
    })
  })

  describe('parseNumberInput', () => {
    it('accepts numbers and integers', () => {
      expect(parseNumberInput('7890', { type: 'integer' })).toEqual({
        value: 7890,
      })
      expect(parseNumberInput(' 1500 ', { type: 'integer' })).toEqual({
        value: 1500,
      })
      expect(parseNumberInput('0.5', { type: 'number' })).toEqual({
        value: 0.5,
      })
    })

    it('rejects values that are not numbers', () => {
      expect(parseNumberInput('abc', { type: 'integer' })).toEqual({
        error: 'not-a-number',
      })
      expect(parseNumberInput('', { type: 'integer' })).toEqual({
        error: 'not-a-number',
      })
    })

    it('rejects fractions for integer fields', () => {
      expect(parseNumberInput('7890.5', { type: 'integer' })).toEqual({
        error: 'not-an-integer',
      })
      expect(parseNumberInput('7890.5', { type: 'number' })).toEqual({
        value: 7890.5,
      })
    })

    it('enforces minimum and maximum', () => {
      expect(parseNumberInput('-1', { type: 'integer', minimum: 0 })).toEqual({
        error: 'below-minimum',
      })
      expect(
        parseNumberInput('70000', { type: 'integer', maximum: 65535 }),
      ).toEqual({ error: 'above-maximum' })
      expect(
        parseNumberInput('65535', {
          type: 'integer',
          minimum: 0,
          maximum: 65535,
        }),
      ).toEqual({ value: 65535 })
    })
  })

  describe('parseArrayInput', () => {
    it('trims lines, drops empty lines and converts integer items', () => {
      expect(parseArrayInput(' 1 \n\n2\n  \n3 ', { type: 'integer' })).toEqual({
        value: [1, 2, 3],
      })
    })

    it('keeps string items as trimmed strings', () => {
      expect(
        parseArrayInput(' example.com \n\n *.example.com ', {
          type: 'string',
        }),
      ).toEqual({ value: ['example.com', '*.example.com'] })
    })

    it('rejects the whole edit when a line is invalid, with its number', () => {
      expect(parseArrayInput('1000\n1001a', { type: 'integer' })).toEqual({
        line: 2,
        error: 'not-a-number',
      })
      expect(
        parseArrayInput('-5\n1000.5\n1001', {
          type: 'integer',
          minimum: 0,
        }),
      ).toEqual({ line: 1, error: 'below-minimum' })
    })

    it('counts blank lines in the reported line number', () => {
      expect(parseArrayInput('1000\n\n1001a', { type: 'integer' })).toEqual({
        line: 3,
        error: 'not-a-number',
      })
    })

    it('keeps every valid line when a later line is invalid', () => {
      // The whole edit is rejected, so no value is returned at all.
      const result = parseArrayInput('1000\n2000\ngarbage', { type: 'integer' })
      expect(result.value).toBeUndefined()
      expect(result.line).toBe(3)
    })

    it('renders an array back to one item per line', () => {
      expect(arrayInputText(['a', 2, false])).toBe('a\n2\nfalse')
      expect(arrayInputText(undefined)).toBe('')
    })
  })

  describe('schemaValuesEqual', () => {
    it('compares primitives by identity and arrays by content', () => {
      expect(schemaValuesEqual('rule', 'rule')).toBe(true)
      expect(schemaValuesEqual(7890, 7890)).toBe(true)
      expect(schemaValuesEqual(7890, 7891)).toBe(false)
      expect(schemaValuesEqual(['a', ''], ['a', ''])).toBe(true)
      expect(schemaValuesEqual(['a'], ['a', ''])).toBe(false)
      expect(schemaValuesEqual(['a', 'b'], ['b', 'a'])).toBe(false)
      expect(schemaValuesEqual(['a'], 'a')).toBe(false)
    })

    it('compares plain objects by content', () => {
      expect(
        schemaValuesEqual(
          { enable: true, stack: 'gvisor' },
          {
            stack: 'gvisor',
            enable: true,
          },
        ),
      ).toBe(true)
      expect(schemaValuesEqual({ enable: true }, { enable: false })).toBe(false)
      expect(schemaValuesEqual({ enable: true }, {})).toBe(false)
    })
  })

  describe('buildConfigPatch', () => {
    it('sends only the changed top-level key', () => {
      expect(buildConfigPatch('mode', 'global', { mode: 'rule' })).toEqual({
        mode: 'global',
      })
    })

    it('carries the current tun.enable with every other tun field', () => {
      expect(
        buildConfigPatch('tun.stack', 'system', {
          tun: { enable: true, stack: 'gvisor' },
        }),
      ).toEqual({ tun: { enable: true, stack: 'system' } })
    })

    it('defaults a missing tun.enable to false instead of dropping it', () => {
      expect(
        buildConfigPatch('tun.device', 'utun9', { tun: { stack: 'gvisor' } }),
      ).toEqual({ tun: { enable: false, device: 'utun9' } })
    })

    it('sends only enable when enabling or disabling TUN', () => {
      expect(
        buildConfigPatch('tun.enable', false, {
          tun: { enable: true, stack: 'gvisor' },
        }),
      ).toEqual({ tun: { enable: false } })
    })
  })

  describe('buildRuntimeSections', () => {
    const schema: ConfigJsonSchema = {
      type: 'object',
      properties: {
        mode: {
          type: 'string',
          'x-section': 'general',
          'x-runtime': true,
        },
        'allow-lan': {
          type: 'boolean',
          'x-section': 'inbound',
          'x-runtime': true,
        },
        'unified-delay': { type: 'boolean', 'x-section': 'general' },
        'not-in-config': {
          type: 'string',
          'x-section': 'general',
          'x-runtime': true,
        },
        tun: {
          type: 'object',
          properties: {
            enable: { type: 'boolean', 'x-runtime': true },
            stack: { type: 'string', 'x-runtime': true },
            mtu: { type: 'integer', 'x-runtime': true },
            'auto-route': { type: 'boolean' },
          },
        },
      },
    }

    it('groups only runtime fields, keeping tun keys the config omitted', () => {
      const sections = buildRuntimeSections(schema, {
        mode: 'rule',
        'allow-lan': true,
        'unified-delay': false,
        tun: { enable: true, stack: 'gvisor' },
      })

      expect(sections.map((section) => section.id)).toEqual([
        'general',
        'inbound',
        'tun',
      ])
      expect(sections[0]!.fields.map((field) => field.name)).toEqual(['mode'])
      expect(sections[1]!.fields.map((field) => field.name)).toEqual([
        'allow-lan',
      ])
      // tun.mtu is missing from GET /configs (omitempty zero) but stays
      // visible with an unset value; non-runtime auto-route is still skipped.
      expect(sections[2]!.fields.map((field) => field.name)).toEqual([
        'tun.enable',
        'tun.stack',
        'tun.mtu',
      ])
      expect(sections[2]!.fields[1]!.value).toBe('gvisor')
      expect(sections[2]!.fields[2]!.value).toBeUndefined()
    })

    it('shows omitted tun fields with the schema default or a zero value', () => {
      const sections = buildRuntimeSections(
        {
          properties: {
            tun: {
              type: 'object',
              properties: {
                enable: { type: 'boolean', 'x-runtime': true },
                'strict-route': { type: 'boolean', 'x-runtime': true },
                mtu: { type: 'integer', 'x-runtime': true },
                'route-address': {
                  type: 'array',
                  items: { type: 'string' },
                  'x-runtime': true,
                },
                'dns-hijack': {
                  type: 'array',
                  items: { type: 'string' },
                  default: ['0.0.0.0:53'],
                  'x-runtime': true,
                },
              },
            },
          },
        },
        // Only enable survived GET /configs; the rest are omitempty zeroes.
        { tun: { enable: false } },
      )

      expect(sections[0]!.fields.map((field) => field.name)).toEqual([
        'tun.enable',
        'tun.strict-route',
        'tun.mtu',
        'tun.route-address',
        'tun.dns-hijack',
      ])
      expect(sections[0]!.fields[1]!.value).toBe(false)
      expect(sections[0]!.fields[2]!.value).toBeUndefined()
      expect(sections[0]!.fields[3]!.value).toEqual([])
      expect(sections[0]!.fields[4]!.value).toEqual(['0.0.0.0:53'])
    })

    it('keeps sections it does not know, after the known ones', () => {
      const sections = buildRuntimeSections(
        {
          properties: {
            'future-option': {
              type: 'boolean',
              'x-runtime': true,
              'x-section': 'future',
            },
            mode: schema.properties!.mode!,
          },
        },
        { 'future-option': true, mode: 'rule' },
      )
      expect(sections.map((section) => section.id)).toEqual([
        'general',
        'future',
      ])
    })

    it('uses a supplied section order and appends unlisted sections', () => {
      const sections = buildRuntimeSections(
        schema,
        {
          mode: 'rule',
          'allow-lan': true,
          tun: { enable: true, stack: 'gvisor' },
        },
        ['tun', 'inbound'],
      )

      expect(sections.map((section) => section.id)).toEqual([
        'tun',
        'inbound',
        'general',
      ])
      expect(sections[0]!.fields.map((field) => field.name)).toEqual([
        'tun.enable',
        'tun.stack',
        'tun.mtu',
      ])
    })

    it('returns nothing without a schema or config', () => {
      expect(buildRuntimeSections(null, { mode: 'rule' })).toEqual([])
      expect(buildRuntimeSections(schema, null)).toEqual([])
    })

    it('skips malformed property entries instead of crashing', () => {
      expect(
        buildRuntimeSections(
          {
            properties: {
              mode: null as unknown as ConfigJsonSchema,
              tun: {
                type: 'object',
                properties: {
                  enable: null as unknown as ConfigJsonSchema,
                  stack: { type: 'string', 'x-runtime': true },
                },
              },
            },
          },
          { tun: { stack: 'gvisor' } },
        ),
      ).toEqual([
        {
          id: 'tun',
          fields: [
            {
              name: 'tun.stack',
              schema: { type: 'string', 'x-runtime': true },
              value: 'gvisor',
            },
          ],
        },
      ])
    })
  })

  describe('schemaSectionLabelKey', () => {
    it('maps known sections to their i18n key', () => {
      expect(schemaSectionLabelKey('general')).toBe('schemaSectionGeneral')
      expect(schemaSectionLabelKey('tun')).toBe('schemaSectionTun')
    })

    it('returns null for unknown sections and never a prototype property', () => {
      expect(schemaSectionLabelKey('future')).toBeNull()
      expect(schemaSectionLabelKey('toString')).toBeNull()
      expect(schemaSectionLabelKey('constructor')).toBeNull()
    })
  })

  describe('titleCaseSection', () => {
    it('title-cases unknown section ids for their heading', () => {
      expect(titleCaseSection('future-section')).toBe('Future Section')
      expect(titleCaseSection('inbound')).toBe('Inbound')
      expect(titleCaseSection('a_b c')).toBe('A B C')
      expect(titleCaseSection('')).toBe('')
    })
  })

  describe('flattenJsonEntries', () => {
    it('flattens nested objects and joins arrays', () => {
      expect(
        flattenJsonEntries({
          version: '1.19',
          build: { arch: 'amd64', tags: ['a', 'b'] },
          features: [],
        }),
      ).toEqual([
        { key: 'version', value: '1.19' },
        { key: 'build.arch', value: 'amd64' },
        { key: 'build.tags', value: 'a, b' },
        { key: 'features', value: '' },
      ])
    })

    it('keeps an empty nested object as a {} row instead of dropping it', () => {
      expect(flattenJsonEntries({ maps: {}, ready: true })).toEqual([
        { key: 'maps', value: '{}' },
        { key: 'ready', value: 'true' },
      ])
      // An empty root payload stays "no data".
      expect(flattenJsonEntries({})).toEqual([])
    })
  })
})
