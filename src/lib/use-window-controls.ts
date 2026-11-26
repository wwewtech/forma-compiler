import { useCallback, useEffect, useState } from 'react';

type ResizeDirection =
  | 'East'
  | 'North'
  | 'NorthEast'
  | 'NorthWest'
  | 'South'
  | 'SouthEast'
  | 'SouthWest'
  | 'West';

export interface WindowControls {
  isTauri: boolean;
  isMaximized: boolean;
  minimize: () => void;
  toggleMaximize: () => void;
  close: () => void;
  startResize: (direction: ResizeDirection) => void;
}

function inTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

/**
 * Bridges the custom title bar to the native window.
 * Every call is a no-op in a plain browser, so the same UI runs in both places.
 */
async function withWindow(run: (win: Awaited<ReturnType<typeof loadWindow>>) => Promise<void>) {
  if (!inTauri()) return;
  try {
    const win = await loadWindow();
    await run(win);
  } catch {
    // A denied permission or a closing window must never break the interface.
  }
}

async function loadWindow() {
  const { getCurrentWindow } = await import('@tauri-apps/api/window');
  return getCurrentWindow();
}

export function useWindowControls(): WindowControls {
  const [isMaximized, setIsMaximized] = useState(false);
  const [isTauri] = useState(inTauri);

  useEffect(() => {
    if (!isTauri) return;
    let unlisten: (() => void) | undefined;
    let cancelled = false;

    void (async () => {
      try {
        const win = await loadWindow();
        if (cancelled) return;
        setIsMaximized(await win.isMaximized());
        unlisten = await win.onResized(() => {
          void win.isMaximized().then(setIsMaximized).catch(() => undefined);
        });
      } catch {
        // The window API is optional; the header still renders.
      }
    })();

    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, [isTauri]);

  return {
    isTauri,
    isMaximized,
    minimize: useCallback(() => {
      void withWindow((win) => win.minimize());
    }, []),
    toggleMaximize: useCallback(() => {
      void withWindow(async (win) => {
        await win.toggleMaximize();
        setIsMaximized(await win.isMaximized());
      });
    }, []),
    close: useCallback(() => {
      void withWindow((win) => win.close());
    }, []),
    startResize: useCallback((direction: ResizeDirection) => {
      void withWindow((win) => win.startResizeDragging(direction));
    }, []),
  };
}
