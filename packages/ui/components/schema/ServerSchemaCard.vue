<script setup lang="ts">
import type { ServerSchemaEndpoint } from '~/types/schema'
import { IconPlugConnected, IconServer } from '@tabler/icons-vue'
import { toast } from 'vue-sonner'
import { useRequest } from '~/composables/useApi'
import { useServerSchemaQuery } from '~/composables/useQueries'

defineOptions({ name: 'ServerSchemaCard' })

const { t } = useI18n()
const { data: serverSchema } = useServerSchemaQuery()

const busy = ref<Record<string, boolean>>({})

const statusEndpoints = computed(() =>
  (serverSchema.value?.endpoints ?? []).filter(
    (endpoint) =>
      endpoint.kind === 'status' && endpoint.method.toUpperCase() === 'GET',
  ),
)
const actionEndpoints = computed(() =>
  (serverSchema.value?.endpoints ?? []).filter(
    (endpoint) => endpoint.kind === 'action',
  ),
)

function endpointId(endpoint: ServerSchemaEndpoint) {
  return `${endpoint.method}:${endpoint.path}`
}

async function runAction(endpoint: ServerSchemaEndpoint) {
  if (
    endpoint.confirm &&
    !confirm(t('schemaActionConfirm', { title: endpoint.title }))
  ) {
    return
  }
  const id = endpointId(endpoint)
  busy.value = { ...busy.value, [id]: true }
  try {
    const method = endpoint.method.toLowerCase() as
      'get' | 'post' | 'put' | 'patch' | 'delete'
    // A fresh client per request, so it targets the endpoint selected now.
    await useRequest()[method](endpoint.path.replace(/^\/+/, ''))
    toast.success(t('schemaActionSucceeded', { title: endpoint.title }))
  } catch (error) {
    toast.error(t('schemaActionFailed', { title: endpoint.title }), {
      description: error instanceof Error ? error.message : String(error),
    })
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
        :key="endpointId(endpoint)"
        class="btn-outline btn-primary btn-sm"
        :loading="busy[endpointId(endpoint)]"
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
        :key="endpointId(endpoint)"
        :endpoint="endpoint"
      />
    </div>
  </div>
</template>
