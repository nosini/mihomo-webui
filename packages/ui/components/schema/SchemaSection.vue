<script setup lang="ts">
import type { SchemaFormField } from '~/utils/schemaForm'

defineOptions({ name: 'SchemaSection' })

const props = defineProps<{
  title: string
  fields: SchemaFormField[]
  readOnly?: boolean
  // Per-field commit counters. Bumping one remounts that field so its control
  // shows the server's value again after a rejected or reverted commit.
  revisions?: Record<string, number>
}>()

const emit = defineEmits<{ commit: [name: string, value: unknown] }>()

function onUpdate(field: SchemaFormField, value: unknown) {
  emit('commit', field.name, value)
}

function fieldKey(field: SchemaFormField): string {
  // Object.hasOwn: a key named like a prototype member has no revision yet.
  const revisions = props.revisions ?? {}
  const revision = Object.hasOwn(revisions, field.name)
    ? (revisions[field.name] ?? 0)
    : 0
  return `${field.name}:${revision}`
}
</script>

<template>
  <section
    class="overflow-hidden rounded-xl border border-base-content/10 bg-base-200/40"
  >
    <div
      class="border-b border-base-content/5 bg-base-300/30 px-3 py-2 text-xs font-semibold tracking-wide uppercase opacity-70"
    >
      {{ title }}
    </div>
    <div class="flex flex-col gap-1 p-2">
      <SchemaField
        v-for="field in props.fields"
        :key="fieldKey(field)"
        :name="field.name"
        :schema="field.schema"
        :model-value="field.value"
        :read-only="readOnly"
        @update:model-value="onUpdate(field, $event)"
      />
    </div>
  </section>
</template>
