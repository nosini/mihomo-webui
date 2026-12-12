import type { ServerSchemaEndpoint } from '~/types/schema'
import { describe, expect, it } from 'vitest'
import {
  declaredStatusEndpoint,
  isActionEndpoint,
  isStatusEndpoint,
  isValidEndpointPath,
} from '../serverEndpoints'

function endpoint(
  method: string,
  path: string,
  kind: 'status' | 'action',
): ServerSchemaEndpoint {
  return { method, path, title: path, kind }
}

describe('utils/serverEndpoints', () => {
  describe('isValidEndpointPath', () => {
    it('accepts plain controller-relative paths', () => {
      expect(isValidEndpointPath('/process-lookup')).toBe(true)
      expect(isValidEndpointPath('/configs/geo')).toBe(true)
      expect(isValidEndpointPath('/a/b-c/d')).toBe(true)
    })

    it('rejects paths that are not controller-relative', () => {
      expect(isValidEndpointPath('process-lookup')).toBe(false)
      expect(isValidEndpointPath('')).toBe(false)
      expect(isValidEndpointPath('//process-lookup')).toBe(false)
      expect(isValidEndpointPath('/a//b')).toBe(false)
      expect(isValidEndpointPath('/%2f/foo')).toBe(false)
      expect(isValidEndpointPath('/a/%2F/b')).toBe(false)
    })

    it('rejects schemes, so an absolute URL cannot be smuggled in', () => {
      expect(isValidEndpointPath('http://evil.example')).toBe(false)
      expect(isValidEndpointPath('/http://evil.example')).toBe(false)
      expect(isValidEndpointPath('/%68ttp://evil.example')).toBe(false)
      expect(isValidEndpointPath('/a%3a//evil.example')).toBe(false)
    })

    it('rejects traversal segments, including percent-encoded ones', () => {
      expect(isValidEndpointPath('/..')).toBe(false)
      expect(isValidEndpointPath('/../other-app/admin')).toBe(false)
      expect(isValidEndpointPath('/a/./b')).toBe(false)
      expect(isValidEndpointPath('/%2e%2e/admin')).toBe(false)
      expect(isValidEndpointPath('/a/%2e/b')).toBe(false)
      expect(isValidEndpointPath('/a/%2f..%2fb')).toBe(false)
    })

    it('rejects query, fragment, whitespace, backslash and bad escapes', () => {
      expect(isValidEndpointPath('/a?x=1')).toBe(false)
      expect(isValidEndpointPath('/a#b')).toBe(false)
      expect(isValidEndpointPath('/a b')).toBe(false)
      expect(isValidEndpointPath('/a%20b')).toBe(false)
      expect(isValidEndpointPath('/a\\b')).toBe(false)
      expect(isValidEndpointPath('/a%5cb')).toBe(false)
      expect(isValidEndpointPath('/a%zz')).toBe(false)
    })
  })

  describe('isActionEndpoint', () => {
    it('accepts declared actions with write methods', () => {
      expect(isActionEndpoint(endpoint('POST', '/configs/geo', 'action'))).toBe(
        true,
      )
      expect(isActionEndpoint(endpoint('put', '/a', 'action'))).toBe(true)
      expect(isActionEndpoint(endpoint('PATCH', '/a', 'action'))).toBe(true)
      expect(isActionEndpoint(endpoint('DELETE', '/a', 'action'))).toBe(true)
    })

    it('rejects non-action kinds, non-HTTP or read methods, bad paths', () => {
      expect(isActionEndpoint(endpoint('GET', '/a', 'action'))).toBe(false)
      expect(isActionEndpoint(endpoint('POST', '/a', 'status'))).toBe(false)
      // Methods that exist on the request client but are not HTTP verbs.
      expect(isActionEndpoint(endpoint('toString', '/a', 'action'))).toBe(false)
      expect(isActionEndpoint(endpoint('create', '/a', 'action'))).toBe(false)
      expect(isActionEndpoint(endpoint('POST', '/../evil', 'action'))).toBe(
        false,
      )
    })
  })

  describe('isStatusEndpoint', () => {
    it('accepts declared status endpoints with the get method', () => {
      expect(
        isStatusEndpoint(endpoint('GET', '/process-lookup', 'status')),
      ).toBe(true)
      expect(isStatusEndpoint(endpoint('get', '/a', 'status'))).toBe(true)
    })

    it('rejects actions, write methods and bad paths', () => {
      expect(isStatusEndpoint(endpoint('POST', '/a', 'status'))).toBe(false)
      expect(isStatusEndpoint(endpoint('GET', '/a', 'action'))).toBe(false)
      expect(isStatusEndpoint(endpoint('GET', '/../evil', 'status'))).toBe(
        false,
      )
    })
  })

  describe('declaredStatusEndpoint', () => {
    const endpoints = [
      endpoint('GET', '/status', 'status'),
      endpoint('POST', '/upgrade', 'action'),
    ]

    it('resolves the matching declared status endpoint', () => {
      expect(declaredStatusEndpoint(endpoints, '/status')).toBe(endpoints[0])
    })

    it('returns null for undeclared paths instead of synthesizing one', () => {
      expect(declaredStatusEndpoint(endpoints, '/not-listed')).toBeNull()
      expect(declaredStatusEndpoint(undefined, '/status')).toBeNull()
      expect(declaredStatusEndpoint(endpoints, undefined)).toBeNull()
    })

    it('does not promote an action endpoint to a status page', () => {
      expect(declaredStatusEndpoint(endpoints, '/upgrade')).toBeNull()
    })
  })
})
