<script setup lang="ts">
import type { ServerSchemaEndpoint } from '~/types/schema'
import { IconPlugConnected, IconServer } from '@tabler/icons-vue'
import { useQueryClient } from '@tanstack/vue-query'
import { toast } from 'vue-sonner'
import { useRequest } from '~/composables/useApi'
import { queryKeys, useServerSchemaQuery } from '~/composables/useQueries'
import { controlErrorMessage } from '~/utils/controlError'
import {
  actionBusyKey,
  isNetworkDropError,
  isRestartEndpoint,
} from '~/utils/serverActions'
import { isActionEndpoint, isStatusEndpoint } from '~/utils/serverEndpoints'

defineOptions({ name: 'ServerSchemaCard' })

const { t } = useI18n()
const queryClient = useQueryClient()
const endpointStore = useEndpointStore()
const { data: serverSchema } = useServerSchemaQuery()

const busy = ref<Record<string, boolean>>({})

const statusEndpoints = computed(() =>
  (serverSchema.value?.endpoints ?? []).filter(isStatusEndpoint),
)
const actionEndpoints = computed(() =>
  (serverSchema.value?.endpoints ?? []).filter(isActionEndpoint),
)

function endpointKey(endpoint: ServerSchemaEndpoint): string {
  return `${endpoint.method}:${endpoint.path}`
}

// mihomo answers /restart before it re-executes itself, so everything cached
// from the old process is stale. Refetching at once would hit the restart
// window, so give the new process a moment first.
function refreshAfterRestart() {
  setTimeout(() => {
    for (const queryKey of [
      queryKeys.serverSchema,
      queryKeys.config,
      queryKeys.version,
      queryKeys.serverEndpoint,
    ]) {
      void queryClient.invalidateQueries({ queryKey })
    }
  }, 2_000)
}

async function runAction(endpoint: ServerSchemaEndpoint) {
  // A schema action only runs with a validated method and path: the request
  // client also exposes non-HTTP properties an unvalidated method could
  // index into.
  if (!isActionEndpoint(endpoint)) return
  const id = actionBusyKey(endpointStore.selectedEndpoint, endpoint)
  if (busy.value[id]) return
  if (
    endpoint.confirm &&
    !confirm(t('schemaActionConfirm', { title: endpoint.title }))
  ) {
    return
  }
  busy.value = { ...busy.value, [id]: true }
  const activeId = endpointStore.selectedEndpoint
  try {
    const method = endpoint.method.toLowerCase() as
      'post' | 'put' | 'patch' | 'delete'
    // Long timeout, no retry: geo updates can take a while and a retried
    // PUT/DELETE would run the action twice.
    await useRequest()[method](endpoint.path.replace(/^\/+/, ''), {
      timeout: 120_000,
      retry: 0,
    })
    // The user may have switched endpoints while the request was in flight;
    // a stale result must not toast or invalidate under the new one.
    if (endpointStore.selectedEndpoint !== activeId) return
    toast.success(t('schemaActionSucceeded', { title: endpoint.title }))
    await queryClient.invalidateQueries({
      queryKey: queryKeys.serverEndpoint,
    })
    if (isRestartEndpoint(endpoint)) refreshAfterRestart()
  } catch (error) {
    if (endpointStore.selectedEndpoint !== activeId) return
    if (isRestartEndpoint(endpoint) && isNetworkDropError(error)) {
      toast.info(t('schemaRestarting'))
      refreshAfterRestart()
    } else {
      toast.error(t('schemaActionFailed', { title: endpoint.title }), {
        description: controlErrorMessage(error),
      })
    }
  } finally {
    busy.value = { ...busy.value, [id]: false }
  }
}
</script>

<template>
  <div
    v-if="serverSchema && (statusEndpoints.length || actionEndpoints.length)"
    class="animate-fade-slide-in rounded-xl border border-base-content/10 bg-base-200 p-4"
  >
    <div class="mb-3 flex items-center gap-2 font-semibold text-base-content">
      <IconServer :size="20" class="text-primary" />
      <h2>{{ t('schemaServer') }}</h2>
    </div>

    <div
      v-if="actionEndpoints.length"
      class="mb-3 flex flex-wrap gap-2 border-b border-base-content/10 pb-3"
    >
      <Button
        v-for="endpoint in actionEndpoints"
        :key="endpointKey(endpoint)"
        class="btn-outline btn-primary btn-sm"
        :loading="busy[actionBusyKey(endpointStore.selectedEndpoint, endpoint)]"
        :title="endpoint.description"
        @click="runAction(endpoint)"
      >
        <IconPlugConnected :size="16" />
        {{ endpoint.title }}
      </Button>
    </div>

    <div class="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
      <ServerStatusCard
        v-for="endpoint in statusEndpoints"
        :key="endpointKey(endpoint)"
        :endpoint="endpoint"
      />
    </div>
  </div>
</template>
