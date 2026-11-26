import { useEffect } from 'react';
import type { AppSettings } from './app-utils';

/**
 * Keeps the native window chrome in sync with the interface theme.
 * In a browser this is a no-op; inside Tauri it switches the title bar
 * and window frame to the matching light or dark system appearance.
 */
export function useNativeTheme(theme: AppSettings['theme']): void {
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.documentElement.style.colorScheme = theme;

    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#111111' : '#ffffff');

    const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
    if (!isTauri) return;

    let cancelled = false;
    void (async () => {
      try {
        const { getCurrentWindow } = await import('@tauri-apps/api/window');
        if (!cancelled) await getCurrentWindow().setTheme(theme);
      } catch {
        // Older runtimes may not expose setTheme; the CSS theme still applies.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [theme]);
}
