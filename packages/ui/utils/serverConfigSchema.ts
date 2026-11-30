// The config schema advertised by the connected mihomo (GET /schema), or null
// to use the bundled meta-json-schema. Kept apart from configSchema.ts so that
// loading it (from the default layout) doesn't pull the 470 KB bundled schema
// into the main chunk. A shallowRef, so computed values built from the schema
// helpers update when the connection changes.
import type { ConfigJsonSchema } from '~/utils/configSchema'
import { shallowRef } from 'vue'

export const serverConfigSchema = shallowRef<ConfigJsonSchema | null>(null)

export function setServerConfigSchema(schema: ConfigJsonSchema | null) {
  serverConfigSchema.value = schema
}
