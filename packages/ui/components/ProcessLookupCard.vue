<script setup lang="ts">
import { IconArrowRight, IconCpu, IconRefresh } from '@tabler/icons-vue'
import { useProcessLookupQuery } from '~/composables/useQueries'
import {
  formatHeartbeatAge,
  getProcessLookupStatus,
} from '~/utils/processLookup'

const { t } = useI18n()

const {
  data: health,
  isFetching,
  refetch,
} = useProcessLookupQuery({ refetchInterval: 10000 })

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
</script>

<template>
  <div
    v-if="health"
    class="rounded-xl border border-base-content/10 bg-base-200 p-4"
  >
    <div class="mb-3.5 flex items-center justify-between gap-3">
      <div class="flex items-center gap-2">
        <div
          class="flex h-8 w-8 items-center justify-center rounded-lg text-primary"
          style="
            background: color-mix(
              in oklab,
              var(--color-primary) 15%,
              transparent
            );
          "
        >
          <IconCpu :size="18" />
        </div>
        <h3 class="m-0 text-[0.9375rem] font-semibold text-base-content">
          {{ t('processLookup') }}
        </h3>
        <span
          class="rounded-full px-2 py-0.5 text-xs font-medium"
          :class="statusBadgeClass"
        >
          {{ statusLabel }}
        </span>
      </div>
      <div class="flex items-center gap-1.5">
        <NuxtLink
          to="/process-lookup"
          class="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-primary no-underline transition-colors hover:bg-primary/10"
        >
          <span>{{ t('details') }}</span>
          <IconArrowRight :size="14" />
        </NuxtLink>
        <button
          type="button"
          class="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-base-content/10 bg-transparent text-base-content/60 transition-all duration-200 hover:bg-base-300 hover:text-base-content disabled:cursor-not-allowed disabled:opacity-50"
          :disabled="isFetching"
          :aria-label="t('processLookupRefresh')"
          @click="refetch()"
        >
          <IconRefresh
            :size="16"
            :class="{
              'animate-spin [animation-direction:reverse]': isFetching,
            }"
          />
        </button>
      </div>
    </div>

    <p v-if="!health.supported" class="m-0 text-sm text-base-content/70">
      {{ health.message || t('processLookupUnsupported') }}
    </p>

    <div v-else class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div class="rounded-lg bg-base-100/70 p-3">
        <div class="text-xs text-base-content/60">
          {{ t('processLookupBpfMaps') }}
        </div>
        <div class="mt-1 flex items-center gap-2 text-sm font-semibold">
          <span :class="health.maps.open ? 'text-success' : 'text-error'">
            {{
              health.maps.open
                ? t('processLookupOpen')
                : t('processLookupClosed')
            }}
          </span>
          <span
            v-if="health.maps.open && health.maps.abiVersion"
            class="text-xs font-normal text-base-content/60"
          >
            ABI v{{ health.maps.abiVersion }}
          </span>
        </div>
        <div class="mt-1 text-xs text-base-content/60">
          {{
            health.bpfOnly
              ? t('processLookupModeBpfOnly')
              : t('processLookupModeBpfWithProc')
          }}
        </div>
      </div>

      <div class="rounded-lg bg-base-100/70 p-3">
        <div class="text-xs text-base-content/60">
          {{ t('processLookupCgroups') }}
        </div>
        <div class="mt-1 flex items-center gap-2 text-sm font-semibold">
          <span
            :class="
              health.cgroups.available ? 'text-success' : 'text-base-content/60'
            "
          >
            {{
              health.cgroups.available
                ? t('processLookupAvailable')
                : t('processLookupUnavailable')
            }}
          </span>
          <span
            v-if="health.cgroups.source"
            class="font-mono text-xs font-normal text-base-content/60"
          >
            {{ health.cgroups.source }}
          </span>
        </div>
        <div class="mt-1 text-xs text-base-content/60">
          {{
            t('processLookupKnownUnknown', {
              known: health.counters.cgroupKnown.toLocaleString(),
              unknown: health.counters.cgroupUnknown.toLocaleString(),
            })
          }}
        </div>
      </div>

      <div class="rounded-lg bg-base-100/70 p-3">
        <div class="text-xs text-base-content/60">
          {{ t('processLookupWine') }}
        </div>
        <div class="mt-1 flex items-center gap-2 text-sm font-semibold">
          <span
            :class="
              !health.wine.present
                ? 'text-base-content/60'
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
            v-if="
              health.wine.present &&
              health.wine.heartbeatAgeSeconds !== undefined
            "
            class="text-xs font-normal text-base-content/60"
          >
            {{ formatHeartbeatAge(health.wine.heartbeatAgeSeconds) }}
          </span>
        </div>
        <div class="mt-1 text-xs text-base-content/60">
          {{
            t('processLookupKnownUnknown', {
              known: health.counters.wineKnown.toLocaleString(),
              unknown: health.counters.wineUnknown.toLocaleString(),
            })
          }}
        </div>
      </div>

      <div class="rounded-lg bg-base-100/70 p-3">
        <div class="text-xs text-base-content/60">
          {{ t('processLookupCounters') }}
        </div>
        <div class="mt-1 text-sm font-semibold text-base-content">
          {{ health.counters.bpfHits.toLocaleString() }}
          <span class="text-xs font-normal text-base-content/60">
            {{ t('processLookupBpfHits') }}
          </span>
        </div>
        <div class="mt-1 text-xs text-base-content/60">
          {{
            t('processLookupMissesFallbacks', {
              misses: health.counters.bpfMisses.toLocaleString(),
              fallbacks: health.counters.procFallbacks.toLocaleString(),
            })
          }}
        </div>
      </div>
    </div>
  </div>
</template>
