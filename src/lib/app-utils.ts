import React from 'react';

export type Theme = 'light' | 'dark';

export interface AppSettings {
  theme: Theme;
  fontSize: number;
  lineNumbers: boolean;
  wordWrap: boolean;
  minimap: boolean;
  activeLineHighlight: boolean;
  autoRun: boolean;
  showPipelineStatus: boolean;
  indentSize: number;
  tabSize: number;
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  fontSize: 14,
  lineNumbers: true,
  wordWrap: false,
  minimap: true,
  activeLineHighlight: true,
  autoRun: false,
  showPipelineStatus: true,
  indentSize: 2,
  tabSize: 2,
};

const STORAGE_KEY = 'forma.settings.v1';

export function loadSettings(): AppSettings {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return DEFAULT_SETTINGS;
    const value = JSON.parse(stored) as Partial<AppSettings>;
    return {
      theme: value.theme === 'dark' ? 'dark' : 'light',
      fontSize: Math.min(22, Math.max(11, Number(value.fontSize) || 14)),
      lineNumbers: value.lineNumbers !== false,
      wordWrap: value.wordWrap === true,
      minimap: value.minimap !== false,
      activeLineHighlight: value.activeLineHighlight !== false,
      autoRun: value.autoRun === true,
      showPipelineStatus: value.showPipelineStatus !== false,
      indentSize: [2, 4].includes(Number(value.indentSize)) ? Number(value.indentSize) : 2,
      tabSize: [2, 4].includes(Number(value.tabSize)) ? Number(value.tabSize) : 2,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // The app remains usable when storage is blocked by the browser.
  }
}

export function downloadTextFile(name: string, content: string, type = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function makeProgramSlug(title: string): string {
  return title
    .replace(/^\d+\.\s*/, '')
    .toLowerCase()
    .replace(/[^a-zа-яё0-9]+/gi, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60) || 'program';
}
