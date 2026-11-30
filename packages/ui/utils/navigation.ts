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
  return (name && SERVER_ICONS[name]) || IconApi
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

// Build the sidebar/mobile navigation from the server's list. When it does not
// advertise one (older mihomo, or no /schema), keep the dashboard's own order.
// Data usage is dashboard-only, so it is inserted after connections regardless
// of whether the server listed it; agent pages always stay at the end.
export function buildNavItems(
  navigation: ServerSchemaNavItem[] | null | undefined,
  options: NavOptions,
): NavItem[] {
  const agentItems = agentNavItems(options)

  if (!navigation) {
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

  for (const item of navigation) {
    const known = Object.hasOwn(KNOWN_NAV_ITEMS, item.id)
      ? KNOWN_NAV_ITEMS[item.id]
      : undefined
    if (known) {
      items.push({
        href: known.href,
        name: options.t(known.nameKey),
        icon: known.icon,
      })
      continue
    }
    if (!item.endpoint) continue
    items.push({
      href: `/server/${encodeURIComponent(item.id)}`,
      name: item.title,
      icon: serverIcon(item.icon),
    })
  }

  const connectionsIndex = items.findIndex(
    (item) => item.href === '/connections',
  )
  if (connectionsIndex === -1) {
    items.push(trafficNavItem(options))
  } else {
    items.splice(connectionsIndex + 1, 0, trafficNavItem(options))
  }

  items.push(...agentItems)
  return items
}
