<script setup lang="ts">
import type { ServerSchemaEndpoint } from '~/types/schema'
import { IconArrowLeft } from '@tabler/icons-vue'
import { useServerSchemaQuery } from '~/composables/useQueries'

const { t } = useI18n()
const route = useRoute()
const { data: serverSchema, isLoading } = useServerSchemaQuery()

const pageId = computed(() => String(route.params.id ?? ''))
const navItem = computed(() =>
  serverSchema.value?.navigation?.find((item) => item.id === pageId.value),
)

// Prefer the endpoint metadata from the document (it carries the description);
// a navigation item may point at a status endpoint the document does not list,
// so fall back to the item's own title and path.
const endpoint = computed<ServerSchemaEndpoint | null>(() => {
  const item = navItem.value
  if (!item?.endpoint) return null
  const match = serverSchema.value?.endpoints.find(
    (candidate) =>
      candidate.path === item.endpoint &&
      candidate.method.toUpperCase() === 'GET',
  )
  return (
    match ?? {
      method: 'GET',
      path: item.endpoint,
      title: item.title,
      kind: 'status',
    }
  )
})

useHead({
  title: computed(() => navItem.value?.title ?? t('serverPageUnavailable')),
})
</script>

<template>
  <div class="flex h-full flex-col gap-4 overflow-x-hidden overflow-y-auto p-2">
    <div v-if="isLoading" class="flex h-64 items-center justify-center">
      <span class="loading loading-lg loading-ring text-primary" />
    </div>

    <ServerStatusCard
      v-else-if="endpoint"
      :key="`${endpoint.method}:${endpoint.path}`"
      :endpoint="endpoint"
      show-all
      class="animate-fade-slide-in"
    />

    <div v-else class="flex h-64 items-center justify-center">
      <div class="flex max-w-sm flex-col items-center gap-3 text-center">
        <p class="text-sm opacity-60">{{ t('serverPageUnavailable') }}</p>
        <NuxtLink to="/overview" class="btn btn-primary btn-sm">
          <IconArrowLeft :size="16" />
          {{ t('overview') }}
        </NuxtLink>
      </div>
    </div>
  </div>
</template>
