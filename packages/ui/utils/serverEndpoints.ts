import type { ServerSchemaEndpoint } from '~/types/schema'

// Methods a schema action may use. The request client also exposes non-HTTP
// properties (create, extend, toString, ...), so a method straight from the
// document must never index into it unvalidated.
const ACTION_METHODS = new Set(['post', 'put', 'patch', 'delete'])

// A controller-relative path. mihomo mounts these under its own prefix, but
// the URL parser resolves the joined string: a scheme, traversal segments, a
// query or a fragment would send the bearer credentials somewhere else.
export function isValidEndpointPath(path: string): boolean {
  if (!path.startsWith('/')) return false
  let decoded: string
  try {
    decoded = decodeURIComponent(path)
  } catch {
    return false
  }
  // Check the decoded form too: %2e, %2f and %5c re-encode the same traps.
  return [path, decoded].every((variant) => {
    if (variant.includes('//') || /[:?#\s\\]/.test(variant)) return false
    return variant.split('/').every((segment) => {
      return segment !== '.' && segment !== '..'
    })
  })
}

export function isActionEndpoint(endpoint: ServerSchemaEndpoint): boolean {
  return (
    endpoint.kind === 'action' &&
    ACTION_METHODS.has(endpoint.method.toLowerCase()) &&
    isValidEndpointPath(endpoint.path)
  )
}

export function isStatusEndpoint(endpoint: ServerSchemaEndpoint): boolean {
  return (
    endpoint.kind === 'status' &&
    endpoint.method.toLowerCase() === 'get' &&
    isValidEndpointPath(endpoint.path)
  )
}

// The status endpoint a navigation item points at, if the document declares
// it as one. An undeclared or non-status path gets no page: the dashboard
// must not auto-poll a path the backend never advertised.
export function declaredStatusEndpoint(
  endpoints: readonly ServerSchemaEndpoint[] | undefined,
  path: string | undefined,
): ServerSchemaEndpoint | null {
  if (!path) return null
  return (
    endpoints?.find(
      (candidate) => candidate.path === path && isStatusEndpoint(candidate),
    ) ?? null
  )
}
