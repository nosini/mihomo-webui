import type { ServerSchemaNavItem } from '~/types/schema'
import {
  IconApi,
  IconCpu,
  IconHome,
  IconRuler,
  IconServer,
  IconSettings,
} from '@tabler/icons-vue'
import { describe, expect, it } from 'vitest'
import { buildNavItems } from '../navigation'

const t = (key: string) => key
const options = { t, profiles: false, agent: false }

function hrefsAndNames(items: ReturnType<typeof buildNavItems>) {
  return items.map(({ href, name }) => ({ href, name }))
}

function nav(
  id: string,
  extra: Partial<ServerSchemaNavItem> = {},
): ServerSchemaNavItem {
  return { id, title: id, ...extra }
}

describe('utils/navigation', () => {
  it('keeps the dashboard order without a server navigation list', () => {
    expect(hrefsAndNames(buildNavItems(null, options))).toEqual([
      { href: '/overview', name: 'overview' },
      { href: '/proxies', name: 'proxies' },
      { href: '/rules', name: 'rules' },
      { href: '/connections', name: 'connections' },
      { href: '/traffic', name: 'dataUsage' },
      { href: '/logs', name: 'logs' },
      { href: '/config', name: 'config' },
    ])
    expect(buildNavItems(undefined, options)).toEqual(
      buildNavItems(null, options),
    )
  })

  it('uses the server order for known ids and translated dashboard names', () => {
    const items = buildNavItems(
      [
        nav('logs'),
        nav('overview'),
        nav('rules'),
        nav('settings', { title: 'Settings' }),
      ],
      options,
    )

    expect(hrefsAndNames(items)).toEqual([
      { href: '/logs', name: 'logs' },
      { href: '/overview', name: 'overview' },
      { href: '/rules', name: 'rules' },
      { href: '/config', name: 'config' },
      { href: '/traffic', name: 'dataUsage' },
    ])
  })

  it('maps endpoint items to a generic server page with their own title', () => {
    const items = buildNavItems(
      [
        nav('process-lookup', {
          title: 'Process lookup',
          icon: 'cpu',
          endpoint: '/process-lookup',
        }),
        nav('system-status', {
          title: 'System status',
          icon: 'server',
          endpoint: '/system-status',
        }),
        nav('mystery', {
          title: 'Mystery',
          icon: 'not-a-real-icon',
          endpoint: '/mystery',
        }),
      ],
      options,
    )

    expect(hrefsAndNames(items)).toEqual([
      { href: '/server/process-lookup', name: 'Process lookup' },
      { href: '/server/system-status', name: 'System status' },
      { href: '/server/mystery', name: 'Mystery' },
      { href: '/traffic', name: 'dataUsage' },
    ])
    expect(items[0]!.icon).toBe(IconCpu)
    expect(items[1]!.icon).toBe(IconServer)
    expect(items[2]!.icon).toBe(IconApi)
  })

  it('skips ids this dashboard does not know and that have no endpoint', () => {
    const items = buildNavItems(
      [nav('overview', { icon: 'home' }), nav('future-page')],
      options,
    )

    expect(hrefsAndNames(items)).toEqual([
      { href: '/overview', name: 'overview' },
      { href: '/traffic', name: 'dataUsage' },
    ])
    expect(items[0]!.icon).toBe(IconHome)
  })

  it('inserts data usage right after connections when the server lists it', () => {
    const items = buildNavItems(
      [nav('overview'), nav('connections'), nav('logs'), nav('rules')],
      options,
    )

    expect(items.map((item) => item.href)).toEqual([
      '/overview',
      '/connections',
      '/traffic',
      '/logs',
      '/rules',
    ])
  })

  it('puts data usage at the end when the server has no connections item', () => {
    const items = buildNavItems([nav('overview'), nav('logs')], options)

    expect(items.map((item) => item.href)).toEqual([
      '/overview',
      '/logs',
      '/traffic',
    ])
  })

  it('appends the dashboard agent pages after the server items', () => {
    const items = buildNavItems([nav('overview')], {
      t,
      profiles: true,
      agent: true,
    })

    expect(hrefsAndNames(items)).toEqual([
      { href: '/overview', name: 'overview' },
      { href: '/traffic', name: 'dataUsage' },
      { href: '/profiles', name: 'profiles' },
      { href: '/control', name: 'controlCenter' },
    ])
  })

  it('falls back to the dashboard order for an empty navigation list', () => {
    expect(buildNavItems([], options)).toEqual(buildNavItems(null, options))
    expect(buildNavItems({} as never, options)).toEqual(
      buildNavItems(null, options),
    )
  })

  it('deduplicates items that resolve to the same href', () => {
    const items = buildNavItems(
      [nav('overview'), nav('overview'), nav('logs'), nav('logs')],
      options,
    )

    expect(items.map((item) => item.href)).toEqual([
      '/overview',
      '/logs',
      '/traffic',
    ])
  })

  it('skips server pages whose id cannot be a route parameter', () => {
    const items = buildNavItems(
      [
        nav('', { endpoint: '/a' }),
        nav('.', { endpoint: '/a' }),
        nav('..', { endpoint: '/a' }),
        nav('a/b', { endpoint: '/a' }),
        nav('safe-id', { endpoint: '/b' }),
      ],
      options,
    )

    expect(items.map((item) => item.href)).toEqual([
      '/server/safe-id',
      '/traffic',
    ])
  })

  it('never resolves a prototype icon name', () => {
    const items = buildNavItems(
      [
        nav('a', { icon: 'constructor', endpoint: '/a' }),
        nav('b', { icon: 'toString', endpoint: '/b' }),
        nav('c', { icon: '__proto__', endpoint: '/c' }),
      ],
      options,
    )

    for (const item of items.slice(0, 3)) expect(item.icon).toBe(IconApi)
  })

  it('uses the item title, or its id when the title is empty', () => {
    const items = buildNavItems(
      [nav('x', { title: '', endpoint: '/x' }), nav('y', { endpoint: '/y' })],
      options,
    )

    expect(hrefsAndNames(items)).toEqual([
      { href: '/server/x', name: 'x' },
      { href: '/server/y', name: 'y' },
      { href: '/traffic', name: 'dataUsage' },
    ])
  })

  it('uses the dashboard icons for known ids even when the server names another', () => {
    const items = buildNavItems(
      [nav('rules', { icon: 'cpu' }), nav('settings', { icon: 'server' })],
      options,
    )

    expect(items.slice(0, 2).map((item) => item.icon)).toEqual([
      IconRuler,
      IconSettings,
    ])
  })
})
