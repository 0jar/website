export function getNestedValue(obj: unknown, path: string): string | undefined {
  let cur = obj;
  for (const k of path.split(".")) {
    if (cur && typeof cur === "object" && Object.hasOwn(cur, k)) cur = (cur as Record<string, unknown>)[k];
    else return undefined;
  }
  return typeof cur === "string" ? cur : undefined;
}

export function interpolate(value: string, params?: Record<string, string | number>): string {
  if (!params) return value;
  return value.replace(/\{\{(\w+)\}\}/g, (match, key: string) => (Object.hasOwn(params, key) ? String(params[key]) : match));
}
