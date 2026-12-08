import type { ServerSchemaEndpoint } from '~/types/schema'
import { isHTTPError } from 'ky'

// mihomo flushes the /restart response and then shuts the HTTP server down, so
// the connection can drop mid-flight (proxy reset, TCP teardown). That drop is
// the restart happening, not a failure.
export function isRestartEndpoint(endpoint: ServerSchemaEndpoint): boolean {
  return (
    endpoint.method.toLowerCase() === 'post' && endpoint.path === '/restart'
  )
}

// True when the request never got an HTTP response back (connection drop,
// timeout). ky wraps actual responses in HTTPError.
export function isNetworkDropError(error: unknown): boolean {
  return !isHTTPError(error)
}

// busy entries are scoped to the active endpoint id, so an action in flight on
// one endpoint neither blocks nor unlocks another endpoint's button.
export function actionBusyKey(
  endpointId: string,
  endpoint: Pick<ServerSchemaEndpoint, 'method' | 'path'>,
): string {
  return `${endpointId}:${endpoint.method}:${endpoint.path}`
}
