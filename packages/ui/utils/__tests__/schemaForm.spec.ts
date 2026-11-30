import type { ConfigJsonSchema } from '~/utils/configSchema'
import { describe, expect, it } from 'vitest'
import {
  arrayInputText,
  buildConfigPatch,
  buildRuntimeSections,
  flattenJsonEntries,
  parseArrayInput,
  schemaWidget,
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

  describe('parseArrayInput', () => {
    it('trims lines, drops empty lines and converts integer items', () => {
      expect(parseArrayInput(' 1 \n\n2\n  \n3 ', { type: 'integer' })).toEqual([
        1, 2, 3,
      ])
    })

    it('keeps string items as trimmed strings', () => {
      expect(
        parseArrayInput(' example.com \n\n *.example.com ', { type: 'string' }),
      ).toEqual(['example.com', '*.example.com'])
    })

    it('renders an array back to one item per line', () => {
      expect(arrayInputText(['a', 2, false])).toBe('a\n2\nfalse')
      expect(arrayInputText(undefined)).toBe('')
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

    it('groups only runtime fields that exist in the current config', () => {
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
      expect(sections[2]!.fields.map((field) => field.name)).toEqual([
        'tun.enable',
        'tun.stack',
      ])
      expect(sections[2]!.fields[1]!.value).toBe('gvisor')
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
      ])
    })

    it('returns nothing without a schema or config', () => {
      expect(buildRuntimeSections(null, { mode: 'rule' })).toEqual([])
      expect(buildRuntimeSections(schema, null)).toEqual([])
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
  })
})
