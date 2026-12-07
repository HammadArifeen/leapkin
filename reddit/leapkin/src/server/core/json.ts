/** Treats any parsed JSON value as a plain record (non-objects become {}). */
export const asRecord = (v: unknown): Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v) ? { ...v } : {};

/** Parses JSON into a record; bad JSON becomes null. */
export const parseRecord = (raw: string | null | undefined): Record<string, unknown> | null => {
  if (!raw) return null;
  try {
    return asRecord(JSON.parse(raw));
  } catch {
    return null;
  }
};
