// Trims leading/trailing whitespace from every string the app sends to the API
// (JSON bodies, FormData fields and query params), however deeply nested.
//
// Password fields are left untouched: existing accounts may have a password
// with a leading/trailing space, and trimming it here would lock them out.
const SKIP_KEY = /password/i;

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  Object.prototype.toString.call(value) === "[object Object]";

export const trimDeep = <T>(value: T, key?: string): T => {
  if (key && SKIP_KEY.test(key)) return value;

  if (typeof value === "string") return value.trim() as T;

  if (Array.isArray(value)) {
    return value.map((item) => trimDeep(item, key)) as T;
  }

  if (typeof FormData !== "undefined" && value instanceof FormData) {
    const next = new FormData();
    value.forEach((entry, entryKey) => {
      next.append(
        entryKey,
        typeof entry === "string" && !SKIP_KEY.test(entryKey) ? entry.trim() : entry,
      );
    });
    return next as T;
  }

  if (typeof URLSearchParams !== "undefined" && value instanceof URLSearchParams) {
    const next = new URLSearchParams();
    value.forEach((entry, entryKey) => {
      next.append(entryKey, SKIP_KEY.test(entryKey) ? entry : entry.trim());
    });
    return next as T;
  }

  // Only walk plain objects; leave File, Blob, Date, etc. as they are.
  if (isPlainObject(value)) {
    const next: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      next[k] = trimDeep(v, k);
    }
    return next as T;
  }

  return value;
};

// Axios request interceptor: trims the body and query params of every request.
export const trimRequestPayload = <C extends { data?: unknown; params?: unknown }>(
  config: C,
): C => {
  if (config.data !== undefined) config.data = trimDeep(config.data);
  if (config.params !== undefined) config.params = trimDeep(config.params);
  return config;
};
