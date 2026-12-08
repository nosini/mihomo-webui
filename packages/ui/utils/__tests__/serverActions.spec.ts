import type { NormalizedOptions } from 'ky'
import type { ServerSchemaEndpoint } from '~/types/schema'
import { HTTPError, TimeoutError } from 'ky'
import { describe, expect, it } from 'vitest'
import {
  actionBusyKey,
  isNetworkDropError,
  isRestartEndpoint,
} from '../serverActions'

function endpoint(
  method: string,
  path: string,
  extra: Partial<ServerSchemaEndpoint> = {},
): ServerSchemaEndpoint {
  return { method, path, title: path, kind: 'action', ...extra }
}

describe('utils/serverActions', () => {
  it('recognizes the restart endpoint regardless of method case', () => {
    expect(isRestartEndpoint(endpoint('POST', '/restart'))).toBe(true)
    expect(isRestartEndpoint(endpoint('post', '/restart'))).toBe(true)
    expect(isRestartEndpoint(endpoint('GET', '/restart'))).toBe(false)
    expect(isRestartEndpoint(endpoint('POST', '/restart-ui'))).toBe(false)
  })

  it('treats only real HTTP responses as failures, drops as restarts', () => {
    const request = new Request('http://localhost/restart')
    const response = new Response(null, { status: 500 })
    const options = { method: 'POST' } as unknown as NormalizedOptions
    expect(isNetworkDropError(new HTTPError(response, request, options))).toBe(
      false,
    )
    expect(isNetworkDropError(new TimeoutError(request))).toBe(true)
    expect(isNetworkDropError(new TypeError('Failed to fetch'))).toBe(true)
    expect(isNetworkDropError(new Error('boom'))).toBe(true)
  })

  it('scopes the busy key to the endpoint id, method and path', () => {
    expect(actionBusyKey('a', endpoint('POST', '/restart'))).toBe(
      'a:POST:/restart',
    )
    expect(actionBusyKey('b', endpoint('POST', '/restart'))).not.toBe(
      actionBusyKey('a', endpoint('POST', '/restart')),
    )
    expect(actionBusyKey('a', endpoint('POST', '/restart'))).not.toBe(
      actionBusyKey('a', endpoint('PUT', '/restart')),
    )
  })
})
