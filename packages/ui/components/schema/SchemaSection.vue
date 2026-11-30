<script setup lang="ts">
import type { SchemaFormField } from '~/utils/schemaForm'

defineOptions({ name: 'SchemaSection' })

const props = defineProps<{
  title: string
  fields: SchemaFormField[]
  readOnly?: boolean
}>()

const emit = defineEmits<{ commit: [name: string, value: unknown] }>()

function onUpdate(field: SchemaFormField, value: unknown) {
  emit('commit', field.name, value)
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
        :key="field.name"
        :name="field.name"
        :schema="field.schema"
        :model-value="field.value"
        :read-only="readOnly"
        @update:model-value="onUpdate(field, $event)"
      />
    </div>
  </section>
</template>
