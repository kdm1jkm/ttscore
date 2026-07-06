export function parseJsonOrNull(value: string) {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}
