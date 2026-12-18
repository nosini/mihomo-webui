<script setup lang="ts">
import { IconAlertTriangle, IconCpu, IconRefresh } from '@tabler/icons-vue'
import { useProcessLookupQuery } from '~/composables/useQueries'
import {
  formatHeartbeatAge,
  getProcessLookupStatus,
} from '~/utils/processLookup'

const { t } = useI18n()

useHead({ title: computed(() => t('processLookup')) })

const {
  data: health,
  isLoading,
  isFetching,
  isError,
  error,
  refetch,
} = useProcessLookupQuery({ refetchInterval: 5000 })

const status = computed(() =>
  health.value ? getProcessLookupStatus(health.value) : null,
)

const statusBadgeClass = computed(() => {
  switch (status.value) {
    case 'ok':
      return 'bg-success/15 text-success'
    case 'warning':
      return 'bg-warning/15 text-warning'
    case 'error':
      return 'bg-error/15 text-error'
    default:
      return 'bg-base-content/10 text-base-content/70'
  }
})

const statusLabel = computed(() => {
  switch (status.value) {
    case 'ok':
      return t('processLookupStatusOk')
    case 'warning':
      return t('processLookupStatusWarning')
    case 'error':
      return t('processLookupStatusError')
    default:
      return t('processLookupUnsupported')
  }
})

const counterItems = computed(() => {
  if (!health.value?.supported) return []
  const c = health.value.counters
  return [
    { label: t('processLookupBpfHits'), value: c.bpfHits },
    { label: t('processLookupBpfMisses'), value: c.bpfMisses },
    { label: t('processLookupProcFallbacks'), value: c.procFallbacks },
    { label: t('processLookupWineKnown'), value: c.wineKnown },
    { label: t('processLookupWineUnknown'), value: c.wineUnknown },
    { label: t('processLookupWineStaleRefused'), value: c.wineStaleRefused },
    { label: t('processLookupCgroupKnown'), value: c.cgroupKnown },
    { label: t('processLookupCgroupUnknown'), value: c.cgroupUnknown },
  ]
})
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-1">
    <!-- Header -->
    <div
      class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-base-content/10 bg-base-200 p-4"
    >
      <div class="flex items-center gap-3">
        <div
          class="flex h-10 w-10 items-center justify-center rounded-xl text-primary"
          style="
            background: color-mix(
              in oklab,
              var(--color-primary) 15%,
              transparent
            );
          "
        >
          <IconCpu :size="22" />
        </div>
        <div>
          <div class="flex items-center gap-2">
            <h1 class="m-0 text-lg font-bold text-base-content">
              {{ t('processLookup') }}
            </h1>
            <span
              v-if="status"
              class="rounded-full px-2.5 py-0.5 text-xs font-medium"
              :class="statusBadgeClass"
            >
              {{ statusLabel }}
            </span>
          </div>
          <p class="m-0 mt-0.5 text-xs text-base-content/60">
            {{ t('processLookupDescription') }}
          </p>
        </div>
      </div>

      <button
        type="button"
        class="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-base-content/15 bg-base-100 px-3 py-1.5 text-sm font-medium text-base-content transition-colors hover:bg-base-300 disabled:cursor-not-allowed disabled:opacity-50"
        :disabled="isFetching"
        @click="refetch()"
      >
        <IconRefresh
          :size="16"
          :class="{ 'animate-spin [animation-direction:reverse]': isFetching }"
        />
        <span>{{ t('processLookupRefresh') }}</span>
      </button>
    </div>

    <!-- Loading -->
    <div v-if="isLoading" class="flex justify-center py-12">
      <span
        class="h-8 w-8 animate-spin rounded-full border-2 border-base-content/10 border-t-primary"
      />
    </div>

    <!-- Error -->
    <div
      v-else-if="isError"
      class="rounded-xl border border-error/30 bg-error/10 p-4 text-sm text-error"
    >
      {{
        error instanceof Error ? error.message : t('processLookupLoadFailed')
      }}
    </div>

    <!-- Not available on this backend -->
    <div
      v-else-if="!health"
      class="rounded-xl border border-base-content/10 bg-base-200 p-6 text-center text-sm text-base-content/70"
    >
      {{ t('processLookupEndpointUnavailable') }}
    </div>

    <!-- Build without Linux BPF reader -->
    <div
      v-else-if="!health.supported"
      class="rounded-xl border border-base-content/10 bg-base-200 p-6 text-sm text-base-content/80"
    >
      {{ health.message || t('processLookupUnsupported') }}
    </div>

    <!-- Full Status -->
    <template v-else>
      <div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <!-- BPF Maps -->
        <div class="rounded-xl border border-base-content/10 bg-base-200 p-4">
          <h2 class="m-0 mb-3 text-sm font-semibold text-primary">
            {{ t('processLookupBpfMaps') }}
          </h2>
          <div class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            <div class="text-base-content/60">{{ t('processLookupMode') }}</div>
            <div class="min-w-0 font-medium text-base-content">
              {{
                health.bpfOnly
                  ? t('processLookupModeBpfOnly')
                  : t('processLookupModeBpfWithProc')
              }}
            </div>

            <div class="text-base-content/60">
              {{ t('processLookupMapPath') }}
            </div>
            <div class="min-w-0 font-mono text-xs break-all text-base-content">
              {{ health.mapPath || '-' }}
            </div>

            <div class="text-base-content/60">
              {{ t('processLookupOwnerMap') }}
            </div>
            <div class="flex items-center gap-2">
              <span
                class="font-medium"
                :class="health.maps.open ? 'text-success' : 'text-error'"
              >
                {{
                  health.maps.open
                    ? t('processLookupOpen')
                    : t('processLookupClosed')
                }}
              </span>
              <span
                v-if="health.maps.open && health.maps.abiVersion"
                class="rounded bg-base-300 px-1.5 py-0.5 font-mono text-xs text-base-content/70"
              >
                ABI v{{ health.maps.abiVersion }}
              </span>
            </div>

            <div class="text-base-content/60">
              {{ t('processLookupExecMaps') }}
            </div>
            <div
              class="font-medium"
              :class="
                health.maps.execMapsOpen
                  ? 'text-success'
                  : 'text-base-content/70'
              "
            >
              {{
                health.maps.execMapsOpen
                  ? t('processLookupOpen')
                  : t('processLookupClosed')
              }}
            </div>
          </div>

          <div
            v-if="health.maps.error"
            class="mt-3 flex items-start gap-2 rounded-lg border border-error/25 bg-error/10 p-2.5 text-xs text-error"
          >
            <IconAlertTriangle :size="16" class="mt-0.5 shrink-0" />
            <span class="min-w-0 break-all">{{ health.maps.error }}</span>
          </div>
          <div
            v-if="health.maps.execMapsError"
            class="mt-2 flex items-start gap-2 rounded-lg border border-warning/25 bg-warning/10 p-2.5 text-xs text-warning"
          >
            <IconAlertTriangle :size="16" class="mt-0.5 shrink-0" />
            <span class="min-w-0 break-all">{{
              health.maps.execMapsError
            }}</span>
          </div>
        </div>

        <!-- Cgroups -->
        <div class="rounded-xl border border-base-content/10 bg-base-200 p-4">
          <h2 class="m-0 mb-3 text-sm font-semibold text-primary">
            {{ t('processLookupCgroups') }}
          </h2>
          <div class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            <div class="text-base-content/60">{{ t('status') }}</div>
            <div
              class="font-medium"
              :class="
                health.cgroups.available
                  ? 'text-success'
                  : 'text-base-content/70'
              "
            >
              {{
                health.cgroups.available
                  ? t('processLookupAvailable')
                  : t('processLookupUnavailable')
              }}
            </div>

            <div class="text-base-content/60">
              {{ t('processLookupCgroupMap') }}
            </div>
            <div class="text-base-content">
              {{
                health.cgroups.mapOpen
                  ? t('processLookupOpen')
                  : t('processLookupClosed')
              }}
            </div>

            <div class="text-base-content/60">
              {{ t('processLookupCgroupPathsMap') }}
            </div>
            <div class="text-base-content">
              {{
                health.cgroups.pathsMapOpen
                  ? t('processLookupOpen')
                  : t('processLookupClosed')
              }}
            </div>

            <div class="text-base-content/60">
              {{ t('processLookupCgroupSource') }}
            </div>
            <div class="font-mono text-xs text-base-content">
              {{ health.cgroups.source || '-' }}
            </div>

            <template v-if="health.cgroups.root">
              <div class="text-base-content/60">
                {{ t('processLookupCgroupRoot') }}
              </div>
              <div
                class="min-w-0 font-mono text-xs break-all text-base-content"
              >
                {{ health.cgroups.root }}
              </div>
            </template>

            <template v-if="health.cgroups.knownCgroups !== undefined">
              <div class="text-base-content/60">
                {{ t('processLookupKnownCgroups') }}
              </div>
              <div class="text-base-content">
                {{ health.cgroups.knownCgroups.toLocaleString() }}
              </div>
            </template>
          </div>

          <div
            v-if="health.cgroups.mapError"
            class="mt-3 flex items-start gap-2 rounded-lg border border-warning/25 bg-warning/10 p-2.5 text-xs text-warning"
          >
            <IconAlertTriangle :size="16" class="mt-0.5 shrink-0" />
            <span class="min-w-0 break-all">{{ health.cgroups.mapError }}</span>
          </div>
          <div
            v-if="health.cgroups.rootError"
            class="mt-2 flex items-start gap-2 rounded-lg border border-warning/25 bg-warning/10 p-2.5 text-xs text-warning"
          >
            <IconAlertTriangle :size="16" class="mt-0.5 shrink-0" />
            <span class="min-w-0 break-all">{{
              health.cgroups.rootError
            }}</span>
          </div>
        </div>

        <!-- Wine Observer -->
        <div class="rounded-xl border border-base-content/10 bg-base-200 p-4">
          <h2 class="m-0 mb-3 text-sm font-semibold text-primary">
            {{ t('processLookupWine') }}
          </h2>
          <div class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            <div class="text-base-content/60">{{ t('status') }}</div>
            <div class="flex items-center gap-2">
              <span
                class="font-medium"
                :class="
                  !health.wine.present
                    ? 'text-base-content/70'
                    : health.wine.stale
                      ? 'text-warning'
                      : 'text-success'
                "
              >
                {{
                  !health.wine.present
                    ? t('processLookupAbsent')
                    : health.wine.stale
                      ? t('processLookupStale')
                      : t('active')
                }}
              </span>
              <span
                v-if="health.wine.present && health.wine.abiVersion"
                class="rounded bg-base-300 px-1.5 py-0.5 font-mono text-xs text-base-content/70"
              >
                ABI v{{ health.wine.abiVersion }}
              </span>
            </div>

            <template v-if="health.wine.present">
              <div class="text-base-content/60">
                {{ t('processLookupHeartbeatAge') }}
              </div>
              <div class="text-base-content">
                {{
                  health.wine.heartbeatAgeSeconds !== undefined
                    ? formatHeartbeatAge(health.wine.heartbeatAgeSeconds)
                    : '-'
                }}
              </div>
            </template>
          </div>
        </div>

        <!-- Counters -->
        <div class="rounded-xl border border-base-content/10 bg-base-200 p-4">
          <h2 class="m-0 mb-3 text-sm font-semibold text-primary">
            {{ t('processLookupCounters') }}
          </h2>
          <div class="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div
              v-for="item in counterItems"
              :key="item.label"
              class="rounded-lg bg-base-100/70 p-2.5"
            >
              <div class="text-xs text-base-content/60">
                {{ item.label }}
              </div>
              <div
                class="mt-1 font-mono text-base font-semibold text-base-content"
              >
                {{ item.value.toLocaleString() }}
              </div>
            </div>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>
