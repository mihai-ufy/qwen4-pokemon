/**
 * Theme persistence for the design-system ThemeToggle.
 *
 * The DS ThemeToggle flips `data-theme` on <html> but does not persist the
 * choice itself, so this small module does the bookkeeping:
 *
 * - `restoreTheme()` runs once at startup (before the app renders) and applies
 *   a previously stored "light"/"dark" choice to <html>, so the ThemeToggle
 *   (which reads the current `data-theme` as its initial state) starts on the
 *   right value and there is no light-flash before the first paint.
 * - `persistTheme` is passed to <ThemeToggle onChange={…}> to remember each
 *   flip. Only explicit user choices are stored; without a stored value the
 *   toggle still defaults to following the OS (`prefers-color-scheme`).
 */
const STORAGE_KEY = "pokemon-app-theme";

export function restoreTheme(): void {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "light" || saved === "dark") {
      document.documentElement.dataset.theme = saved;
    }
  } catch {
    // localStorage unavailable (private mode, SSR, …): fall back to system.
  }
}

export function persistTheme(theme: string): void {
  try {
    if (theme === "light" || theme === "dark") {
      localStorage.setItem(STORAGE_KEY, theme);
    }
  } catch {
    // Nothing to persist if storage is unavailable.
  }
}