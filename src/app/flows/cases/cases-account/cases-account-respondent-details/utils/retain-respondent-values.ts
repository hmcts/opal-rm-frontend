function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Creation normalises text; a complete account replacement must retain unedited API values. */
export function retainRespondentValues(original: unknown, baseline: unknown, updated: unknown): unknown {
  if (Array.isArray(updated))
    return updated.map((value, index) => {
      const previous = Array.isArray(baseline) ? baseline[index] : undefined;
      const saved = Array.isArray(original) ? original[index] : undefined;
      return retainRespondentValues(saved, previous, value);
    });
  if (!record(updated)) {
    if (JSON.stringify(baseline) === JSON.stringify(updated)) return original;
    return updated === null ? undefined : updated;
  }
  const old = record(original) ? original : {};
  const before = record(baseline) ? baseline : {};
  return Object.fromEntries(
    Object.entries(updated)
      .map(([key, value]) => [key, retainRespondentValues(old[key], before[key], value)])
      .filter(([, value]) => value !== undefined),
  );
}
