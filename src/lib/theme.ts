import { useSyncExternalStore } from "react";

export type Theme = "system" | "light" | "dark";

export const THEME_STORAGE_KEY = "iodine:theme";

export const themeInitScript = `(()=>{try{var t=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});var d=t==="dark"||(t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d)}catch{}})()`;

const DARK_MEDIA_QUERY = "(prefers-color-scheme: dark)";
const listeners = new Set<() => void>();
let cachedTheme: Theme | null = null;
let teardownWindowListeners: (() => void) | null = null;

function isTheme(value: unknown): value is Theme {
  return value === "system" || value === "light" || value === "dark";
}

function readStoredTheme(): Theme {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    return isTheme(stored) ? stored : "system";
  } catch {
    return "system";
  }
}

function resolveTheme(theme: Theme): "light" | "dark" {
  return theme === "dark" ||
    (theme === "system" && window.matchMedia(DARK_MEDIA_QUERY).matches)
    ? "dark"
    : "light";
}

function applyTheme(theme: Theme) {
  if (typeof document === "undefined") return;
  document.documentElement.classList.toggle(
    "dark",
    resolveTheme(theme) === "dark",
  );
}

function getSnapshot(): Theme {
  if (typeof window === "undefined") return "system";
  cachedTheme ??= readStoredTheme();
  return cachedTheme;
}

function getServerSnapshot(): Theme {
  return "system";
}

function notify() {
  for (const listener of listeners) {
    listener();
  }
}

function ensureWindowListeners() {
  if (teardownWindowListeners || typeof window === "undefined") return;

  const mediaQuery = window.matchMedia(DARK_MEDIA_QUERY);
  const handleMediaChange = () => {
    if (getSnapshot() === "system") {
      applyTheme("system");
      notify();
    }
  };
  const handleStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== THEME_STORAGE_KEY) return;
    cachedTheme = readStoredTheme();
    applyTheme(cachedTheme);
    notify();
  };

  mediaQuery.addEventListener("change", handleMediaChange);
  window.addEventListener("storage", handleStorage);
  applyTheme(getSnapshot());

  teardownWindowListeners = () => {
    mediaQuery.removeEventListener("change", handleMediaChange);
    window.removeEventListener("storage", handleStorage);
    teardownWindowListeners = null;
  };
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  ensureWindowListeners();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      teardownWindowListeners?.();
    }
  };
}

export function setTheme(next: Theme) {
  cachedTheme = next;
  try {
    localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch {
    // Storage is optional, still apply the theme in memory
  }
  applyTheme(next);
  notify();
}

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return { theme, setTheme };
}

export function useResolvedTheme() {
  return useSyncExternalStore(
    subscribe,
    () => resolveTheme(getSnapshot()),
    () => "light",
  );
}
