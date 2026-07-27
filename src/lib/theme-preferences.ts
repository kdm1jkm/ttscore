export const THEME_STORAGE_KEY = "ttscore:theme:v1";

export const THEME_PREFERENCES = [
  "system",
  "light",
  "dark",
  "blue",
  "mono",
] as const;

export type ThemePreference = (typeof THEME_PREFERENCES)[number];
export type ResolvedTheme = Exclude<ThemePreference, "system">;

type ThemeRoot = {
  classList: Pick<DOMTokenList, "toggle">;
  dataset: DOMStringMap;
};

type ThemeStorage = Pick<Storage, "getItem" | "setItem">;

export function isThemePreference(value: unknown): value is ThemePreference {
  return (
    typeof value === "string" &&
    THEME_PREFERENCES.some((preference) => preference === value)
  );
}

export function parseThemePreference(value: unknown): ThemePreference {
  return isThemePreference(value) ? value : "system";
}

export function resolveThemePreference(
  preference: ThemePreference,
  systemPrefersDark: boolean,
): ResolvedTheme {
  if (preference === "system") {
    return systemPrefersDark ? "dark" : "light";
  }
  return preference;
}

export function applyThemePreference(
  root: ThemeRoot,
  preference: ThemePreference,
  systemPrefersDark: boolean,
) {
  const resolved = resolveThemePreference(preference, systemPrefersDark);

  root.dataset.themePreference = preference;
  root.classList.toggle("dark", resolved === "dark");

  if (resolved === "blue" || resolved === "mono") {
    root.dataset.theme = resolved;
  } else {
    delete root.dataset.theme;
  }
}

export function readThemePreference(storage: ThemeStorage): ThemePreference {
  try {
    return parseThemePreference(storage.getItem(THEME_STORAGE_KEY));
  } catch {
    return "system";
  }
}

export function writeThemePreference(
  storage: ThemeStorage,
  preference: ThemePreference,
): boolean {
  try {
    storage.setItem(THEME_STORAGE_KEY, preference);
    return true;
  } catch {
    return false;
  }
}

const serializedPreferences = JSON.stringify(THEME_PREFERENCES);
const serializedStorageKey = JSON.stringify(THEME_STORAGE_KEY);

export const THEME_INITIALIZATION_SCRIPT = `(()=>{var p="system";try{var s=localStorage.getItem(${serializedStorageKey});if(${serializedPreferences}.includes(s))p=s}catch{}var d=p==="dark"||(p==="system"&&typeof matchMedia==="function"&&matchMedia("(prefers-color-scheme: dark)").matches);var e=document.documentElement;e.dataset.themePreference=p;e.classList.toggle("dark",d);if(p==="blue"||p==="mono")e.dataset.theme=p;else delete e.dataset.theme})()`;
