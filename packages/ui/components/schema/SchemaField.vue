<script setup lang="ts">
import type { ConfigJsonSchema } from '~/utils/configSchema'
import type { NumberInputResult } from '~/utils/schemaForm'
import { toast } from 'vue-sonner'
import {
  arrayInputText,
  isRecord,
  parseArrayInput,
  parseNumberInput,
  schemaValuesEqual,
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

const { t } = useI18n()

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
const maximum = computed(() =>
  typeof props.schema.maximum === 'number' ? props.schema.maximum : undefined,
)
// Array fields carry their format on `items` (e.g. route-address "cidr").
const formatHint = computed(() => {
  const format =
    widget.value === 'array' ? props.schema.items?.format : props.schema.format
  return typeof format === 'string' ? format : undefined
})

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
// A value the schema does not list still gets an option, so the select shows
// it instead of going blank.
const extraEnumOption = computed(() => {
  if (!selectValue.value) return ''
  return enumOptions.value.some(
    (option) => String(option) === selectValue.value,
  )
    ? ''
    : selectValue.value
})

const objectValue = computed<Record<string, unknown>>(() =>
  isRecord(props.modelValue) ? props.modelValue : {},
)
const objectEntries = computed(() =>
  Object.entries(props.schema.properties ?? {}).map(([key, property]) => ({
    key,
    property,
    // Object.hasOwn: a schema property named like a prototype key must not
    // read the prototype's value out of the object.
    value: Object.hasOwn(objectValue.value, key)
      ? objectValue.value[key]
      : undefined,
  })),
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

// Emits unless the parsed value equals the current one (arrays and objects by
// content), so unchanged edits never send a PATCH. Returns whether it emitted.
function commit(value: unknown): boolean {
  if (props.readOnly) return false
  if (schemaValuesEqual(value, props.modelValue)) return false
  emit('update:modelValue', value)
  return true
}

function numberErrorMessage(
  result: NumberInputResult,
  schema: ConfigJsonSchema | undefined,
): string {
  if (result.error === 'below-minimum' && typeof schema?.minimum === 'number')
    return t('schemaNumberBelowMinimum', { minimum: schema.minimum })
  if (result.error === 'above-maximum' && typeof schema?.maximum === 'number')
    return t('schemaNumberAboveMaximum', { maximum: schema.maximum })
  if (result.error === 'not-an-integer') return t('schemaNumberNotAnInteger')
  return t('schemaNumberNotANumber')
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
  const target = event.target as HTMLInputElement
  const raw = target.value.trim()
  // A cleared number input keeps the current value instead of staying blank.
  if (!raw) {
    target.value = textValue.value
    return
  }
  const result = parseNumberInput(raw, props.schema)
  if (result.error) {
    target.value = textValue.value
    toast.error(numberErrorMessage(result, props.schema))
    return
  }
  // An unchanged value (e.g. 07890 over 7890) shows the canonical text again.
  if (!commit(result.value)) target.value = textValue.value
}

function onArray(event: Event) {
  const target = event.target as HTMLTextAreaElement
  const result = parseArrayInput(target.value, props.schema.items)
  if (result.error) {
    target.value = textValue.value
    toast.error(t('schemaArrayInvalidLine', { line: result.line }), {
      description: numberErrorMessage(
        { error: result.error },
        props.schema.items,
      ),
    })
    return
  }
  // An unchanged edit (e.g. a trailing blank line) keeps the canonical text.
  if (!commit(result.value)) target.value = textValue.value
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
          :for="widget === 'json' || widget === 'object' ? undefined : inputId"
          class="text-sm"
        >
          {{ label }}
        </label>
        <!-- The label toggles the checkbox; the object widget has no single
             control for it to point at. -->
        <label v-else :for="inputId" class="text-sm">
          {{ label }}
        </label>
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
        <option v-if="extraEnumOption" :value="extraEnumOption">
          {{ extraEnumOption }}
        </option>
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
        :max="maximum"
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
        v-for="entry in objectEntries"
        :key="entry.key"
        :name="`${name}.${entry.key}`"
        :schema="entry.property"
        :model-value="entry.value"
        :read-only="readOnly"
        @update:model-value="updateObject(entry.key, $event)"
      />
    </div>

    <pre
      v-else-if="widget === 'json'"
      class="max-h-48 overflow-auto rounded-lg bg-base-300/50 p-2 font-mono text-xs break-words whitespace-pre-wrap"
      >{{ jsonPreview }}</pre>
  </div>
</template>
