import type { VariableDefinition } from '@/lib/schemas/vn'

export type RuntimeVarMap = Record<string, boolean | number | string>

export function buildVarLookup (
  definitions: VariableDefinition[],
  runtimeValues?: RuntimeVarMap
): Record<string, string> {
  const lookup: Record<string, string> = {}
  for (const def of definitions) {
    const val =
      runtimeValues && def.id in runtimeValues
        ? runtimeValues[def.id]
        : def.defaultValue
    lookup[def.name] = String(val)
  }
  return lookup
}

export function interpolateText (
  template: string,
  lookup: Record<string, string>
): string {
  if (!template || !template.includes('{')) return template
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, varName: string) =>
    Object.prototype.hasOwnProperty.call(lookup, varName)
      ? lookup[varName]
      : match
  )
}
