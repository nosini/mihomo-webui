<script setup lang="ts">
import type { ServerSchemaEndpoint } from '~/types/schema'
import { useQuery } from '@tanstack/vue-query'
import { useRequest } from '~/composables/useApi'
import { queryKeys, useEndpointScopedKey } from '~/composables/useQueries'
import { flattenJsonEntries } from '~/utils/schemaForm'

defineOptions({ name: 'ServerStatusCard' })

const props = defineProps<{
  endpoint: ServerSchemaEndpoint
  showAll?: boolean
}>()

const { t } = useI18n()

const { data, isLoading, isError } = useQuery({
  queryKey: useEndpointScopedKey([
    ...queryKeys.serverEndpoint,
    props.endpoint.method,
    props.endpoint.path,
  ]),
  queryFn: async () => {
    const path = props.endpoint.path.replace(/^\/+/, '')
    return useRequest().get(path).json<unknown>()
  },
  refetchInterval: 10_000,
})

const expanded = ref(false)
const entries = computed(() => flattenJsonEntries(data.value))
const visibleEntries = computed(() =>
  props.showAll || expanded.value ? entries.value : entries.value.slice(0, 12),
)
</script>

<template>
  <div
    class="flex flex-col gap-2 rounded-lg border border-base-content/10 bg-base-100/60 p-3"
  >
    <div class="min-w-0">
      <h3 class="text-sm font-semibold break-words">{{ endpoint.title }}</h3>
      <p
        v-if="endpoint.description"
        class="mt-0.5 text-xs leading-relaxed opacity-50"
      >
        {{ endpoint.description }}
      </p>
    </div>

    <div v-if="isLoading" class="flex items-center justify-center py-3">
      <span class="loading loading-sm loading-ring text-primary" />
    </div>
    <p v-else-if="isError" class="text-xs text-error">
      {{ t('schemaStatusFailed') }}
    </p>
    <p v-else-if="entries.length === 0" class="text-xs opacity-50">
      {{ t('noData') }}
    </p>
    <dl v-else class="grid grid-cols-1 gap-x-3 gap-y-1 text-xs">
      <template v-for="entry in visibleEntries" :key="entry.key">
        <div class="flex min-w-0 items-start justify-between gap-3">
          <dt class="min-w-0 font-mono break-words opacity-50">
            {{ entry.key }}
          </dt>
          <dd class="min-w-0 text-right break-words">
            {{ entry.value || '-' }}
          </dd>
        </div>
      </template>
    </dl>

    <button
      v-if="!showAll && entries.length > 12"
      class="cursor-pointer self-start border-none bg-transparent p-0 text-xs font-medium text-primary hover:underline"
      @click="expanded = !expanded"
    >
      {{ expanded ? t('schemaShowLess') : t('schemaShowAll') }}
    </button>
  </div>
</template>
