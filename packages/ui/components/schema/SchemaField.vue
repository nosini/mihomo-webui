<script setup lang="ts">
import type { ConfigJsonSchema } from '~/utils/configSchema'
import {
  arrayInputText,
  isRecord,
  parseArrayInput,
  schemaWidget,
} from '~/utils/schemaForm'

defineOptions({ name: 'SchemaField' })

const props = defineProps<{
  name: string
  schema: ConfigJsonSchema
  modelValue: unknown
  readOnly?: boolean
}>()

const emit = defineEmits<{ 'update:modelValue': [value: unknown] }>()

const widget = computed(() => schemaWidget(props.schema))
const label = computed(() => props.schema.title ?? props.name)
const description = computed(() => props.schema.description)
const inputId = computed(
  () => `schema-field-${props.name.replaceAll('.', '-')}`,
)
const enumOptions = computed(() => props.schema.enum ?? [])
const minimum = computed(() =>
  typeof props.schema.minimum === 'number' ? props.schema.minimum : undefined,
)
const formatHint = computed(() =>
  typeof props.schema.format === 'string' ? props.schema.format : undefined,
)

// mihomo reports some enums with different casing than it accepts (GET
// /configs gives tun.stack "System", the schema lists "system"), so select the
// option that matches regardless of case.
const selectValue = computed(() => {
  if (props.modelValue === null || props.modelValue === undefined) return ''
  const current = String(props.modelValue)
  const match = enumOptions.value.find(
    (option) => String(option).toLowerCase() === current.toLowerCase(),
  )
  return match === undefined ? current : String(match)
})

const objectValue = computed<Record<string, unknown>>(() =>
  isRecord(props.modelValue) ? props.modelValue : {},
)
const objectProperties = computed(() =>
  Object.entries(props.schema.properties ?? {}),
)

const textValue = computed(() => {
  if (widget.value === 'array') return arrayInputText(props.modelValue)
  return props.modelValue === null || props.modelValue === undefined
    ? ''
    : String(props.modelValue)
})

const jsonPreview = computed(() => {
  try {
    return JSON.stringify(props.modelValue ?? null, null, 2)
  } catch {
    return String(props.modelValue)
  }
})

function commit(value: unknown) {
  if (props.readOnly) return
  emit('update:modelValue', value)
}

function onBoolean(event: Event) {
  commit((event.target as HTMLInputElement).checked)
}

function onSelect(event: Event) {
  const raw = (event.target as HTMLSelectElement).value
  const selected = enumOptions.value.find((option) => String(option) === raw)
  if (selected !== undefined) commit(selected)
}

function onText(event: Event) {
  commit((event.target as HTMLInputElement).value)
}

function onNumber(event: Event) {
  const raw = (event.target as HTMLInputElement).value.trim()
  if (!raw) return
  const value = Number(raw)
  if (Number.isFinite(value)) commit(value)
}

function onArray(event: Event) {
  commit(
    parseArrayInput(
      (event.target as HTMLTextAreaElement).value,
      props.schema.items,
    ),
  )
}

function updateObject(key: string, value: unknown) {
  commit({ ...objectValue.value, [key]: value })
}
</script>

<template>
  <div
    class="flex flex-col gap-1.5 rounded-lg px-2 py-1.5 transition-colors hover:bg-base-content/5"
  >
    <div class="flex items-start justify-between gap-4">
      <div class="min-w-0">
        <label
          v-if="widget !== 'boolean'"
          :for="widget === 'json' ? undefined : inputId"
          class="text-sm"
        >
          {{ label }}
        </label>
        <span v-else class="text-sm">{{ label }}</span>
        <p
          v-if="description"
          class="mt-0.5 text-xs leading-relaxed break-words opacity-50"
        >
          {{ description }}
        </p>
      </div>

      <input
        v-if="widget === 'boolean'"
        :id="inputId"
        type="checkbox"
        class="toggle shrink-0 toggle-primary"
        :checked="modelValue === true"
        :disabled="readOnly"
        @change="onBoolean"
      />

      <select
        v-else-if="widget === 'enum'"
        :id="inputId"
        class="select-bordered select w-40 shrink-0 select-sm"
        :value="selectValue"
        :disabled="readOnly"
        @change="onSelect"
      >
        <option
          v-for="option in enumOptions"
          :key="String(option)"
          :value="String(option)"
        >
          {{ option }}
        </option>
      </select>

      <input
        v-else-if="widget === 'number'"
        :id="inputId"
        type="number"
        class="input-bordered input w-32 shrink-0 font-mono input-sm"
        :value="textValue"
        :min="minimum"
        :disabled="readOnly"
        @change="onNumber"
      />

      <input
        v-else-if="widget === 'text'"
        :id="inputId"
        type="text"
        class="input-bordered input w-40 shrink-0 input-sm"
        :value="textValue"
        :placeholder="formatHint"
        :disabled="readOnly"
        @change="onText"
      />
    </div>

    <textarea
      v-if="widget === 'array'"
      :id="inputId"
      class="textarea-bordered textarea w-full font-mono text-xs"
      :value="textValue"
      rows="4"
      spellcheck="false"
      :disabled="readOnly"
      :placeholder="formatHint"
      @change="onArray"
    />

    <div
      v-else-if="widget === 'object'"
      class="ml-2 flex flex-col gap-1 border-l border-base-content/10 pl-3"
    >
      <SchemaField
        v-for="[key, property] in objectProperties"
        :key="key"
        :name="`${name}.${key}`"
        :schema="property"
        :model-value="objectValue[key]"
        :read-only="readOnly"
        @update:model-value="updateObject(key, $event)"
      />
    </div>

    <pre
      v-else-if="widget === 'json'"
      class="max-h-48 overflow-auto rounded-lg bg-base-300/50 p-2 font-mono text-xs break-words whitespace-pre-wrap"
      >{{ jsonPreview }}</pre>
  </div>
</template>
