import type { Component } from 'vue'
import type { ServerSchemaNavItem } from '~/types/schema'
import {
  IconActivity,
  IconApi,
  IconChartAreaLine,
  IconCpu,
  IconFileCode,
  IconFileStack,
  IconGlobe,
  IconHome,
  IconInfoCircle,
  IconNetwork,
  IconRuler,
  IconServer,
  IconServerCog,
  IconSettings,
} from '@tabler/icons-vue'
import { isServerSchemaNavItem } from '~/types/schema'

export interface NavItem {
  href: string
  name: string
  icon: Component
}

export interface NavOptions {
  profiles?: boolean
  agent?: boolean
  t: (key: string) => string
}

interface KnownNavItem {
  href: string
  nameKey: string
  icon: Component
}

// Dashboard pages that mihomo can name in its navigation. Anything else the
// server advertises as a status endpoint is rendered as a generic server page.
const KNOWN_NAV_ITEMS: Record<string, KnownNavItem> = {
  overview: { href: '/overview', nameKey: 'overview', icon: IconHome },
  proxies: { href: '/proxies', nameKey: 'proxies', icon: IconGlobe },
  rules: { href: '/rules', nameKey: 'rules', icon: IconRuler },
  connections: {
    href: '/connections',
    nameKey: 'connections',
    icon: IconNetwork,
  },
  logs: { href: '/logs', nameKey: 'logs', icon: IconFileStack },
  settings: { href: '/config', nameKey: 'config', icon: IconSettings },
}

// The icon names mihomo uses in its navigation. A server icon we do not know
// still gets a page, just with a generic status icon.
const SERVER_ICONS: Record<string, Component> = {
  activity: IconActivity,
  cpu: IconCpu,
  'file-stack': IconFileStack,
  globe: IconGlobe,
  home: IconHome,
  info: IconInfoCircle,
  network: IconNetwork,
  ruler: IconRuler,
  server: IconServer,
  settings: IconSettings,
}

function serverIcon(name: string | undefined): Component {
  // Object.hasOwn: a server icon like "constructor" must not resolve to a
  // prototype property and end up passed to <component :is>.
  if (name && Object.hasOwn(SERVER_ICONS, name)) return SERVER_ICONS[name]!
  return IconApi
}

function agentNavItems(options: NavOptions): NavItem[] {
  const items: NavItem[] = []
  if (options.profiles) {
    items.push({
      href: '/profiles',
      name: options.t('profiles'),
      icon: IconFileCode,
    })
  }
  // Desktop/server only: one entry point for everything the bundled agent
  // manages. Hidden in the plain web dashboard.
  if (options.agent) {
    items.push({
      href: '/control',
      name: options.t('controlCenter'),
      icon: IconServerCog,
    })
  }
  return items
}

function trafficNavItem(options: NavOptions): NavItem {
  return {
    href: '/traffic',
    name: options.t('dataUsage'),
    icon: IconChartAreaLine,
  }
}

// A navigation id doubles as the /server/[id] route parameter. '', '.', '..'
// and ids containing '/' would resolve to another route, so they get no page.
function isSafeServerId(id: string): boolean {
  return id !== '' && id !== '.' && id !== '..' && !id.includes('/')
}

// Build the sidebar/mobile navigation from the server's list. When it does not
// advertise one (older mihomo, no /schema, or an empty list), keep the
// dashboard's own order. Data usage is dashboard-only, so it is inserted after
// connections regardless of whether the server listed it; agent pages always
// stay at the end.
export function buildNavItems(
  navigation: ServerSchemaNavItem[] | null | undefined,
  options: NavOptions,
): NavItem[] {
  const agentItems = agentNavItems(options)

  if (!Array.isArray(navigation) || navigation.length === 0) {
    return [
      ...['overview', 'proxies', 'rules', 'connections'].map((id) => ({
        href: KNOWN_NAV_ITEMS[id]!.href,
        name: options.t(KNOWN_NAV_ITEMS[id]!.nameKey),
        icon: KNOWN_NAV_ITEMS[id]!.icon,
      })),
      trafficNavItem(options),
      ...['logs', 'settings'].map((id) => ({
        href: KNOWN_NAV_ITEMS[id]!.href,
        name: options.t(KNOWN_NAV_ITEMS[id]!.nameKey),
        icon: KNOWN_NAV_ITEMS[id]!.icon,
      })),
      ...agentItems,
    ]
  }

  const items: NavItem[] = []
  const seen = new Set<string>()
  const push = (item: NavItem) => {
    // Duplicate hrefs would collide :key in the sidebar and the bottom nav.
    if (seen.has(item.href)) return
    seen.add(item.href)
    items.push(item)
  }

  for (const item of navigation) {
    if (!isServerSchemaNavItem(item)) continue
    const known = Object.hasOwn(KNOWN_NAV_ITEMS, item.id)
      ? KNOWN_NAV_ITEMS[item.id]
      : undefined
    if (known) {
      push({
        href: known.href,
        name: options.t(known.nameKey),
        icon: known.icon,
      })
      continue
    }
    if (!item.endpoint || !isSafeServerId(item.id)) continue
    push({
      href: `/server/${encodeURIComponent(item.id)}`,
      name: item.title || item.id,
      icon: serverIcon(item.icon),
    })
  }

  const connectionsIndex = items.findIndex(
    (item) => item.href === '/connections',
  )
  const traffic = trafficNavItem(options)
  if (connectionsIndex === -1) {
    push(traffic)
  } else {
    items.splice(connectionsIndex + 1, 0, traffic)
  }

  items.push(...agentItems)
  return items
}
