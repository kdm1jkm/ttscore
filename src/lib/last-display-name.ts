const lastDisplayNameKey = "ttscore:last-display-name";

export function readLastDisplayName() {
  try {
    return window.localStorage.getItem(lastDisplayNameKey) ?? "";
  } catch {
    return "";
  }
}

export function rememberLastDisplayName(value: FormDataEntryValue | null) {
  const displayName = String(value ?? "").trim();

  if (displayName.length === 0) {
    return;
  }

  try {
    window.localStorage.setItem(lastDisplayNameKey, displayName);
  } catch {
    // Name recall is a convenience only.
  }
}
