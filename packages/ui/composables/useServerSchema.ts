import { setServerConfigSchema } from '~/utils/serverConfigSchema'
import { useServerSchemaQuery } from './useQueries'

// Loads GET /schema for the connected endpoint and makes it the config schema
// used by the schema-driven editors and the YAML editor. Mount once, in the
// default layout; switching endpoints refetches, and a mihomo without
// /schema switches back to the bundled schema.
export function useServerSchema() {
  const query = useServerSchemaQuery()
  watch(
    () => query.data.value,
    (document) => setServerConfigSchema(document?.config ?? null),
    { immediate: true },
  )
  return query
}
