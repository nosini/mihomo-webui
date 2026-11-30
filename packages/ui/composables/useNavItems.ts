import { buildNavItems } from '~/utils/navigation'
import { useControlInfo } from './useControlInfo'
import { useServerSchemaQuery } from './useQueries'

// One navigation source for the desktop sidebar and the mobile bottom nav. The
// server's /schema navigation wins when present; otherwise the built-in order
// applies. See utils/navigation.ts for the mapping.
export function useNavItems() {
  const { t } = useI18n()
  const { hasAgent, hasFeature } = useControlInfo()
  const { data: serverSchema } = useServerSchemaQuery()

  return computed(() =>
    buildNavItems(serverSchema.value?.navigation ?? null, {
      profiles: hasFeature('profiles'),
      agent: hasAgent.value,
      t: (key) => t(key),
    }),
  )
}
