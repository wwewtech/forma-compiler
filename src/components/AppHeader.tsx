import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Download,
  FileCode2,
  FolderOpen,
  Keyboard,
  Menu,
  Minus,
  Moon,
  PanelLeft,
  Play,
  RotateCcw,
  Save,
  Settings2,
  Copy,
  Square,
  Sun,
  Terminal,
  X,
} from 'lucide-react';
import { AppSettings } from '@/lib/app-utils';
import { FormaMark } from '@/components/FormaMark';
import { useWindowControls } from '@/lib/use-window-controls';

interface AppHeaderProps {
  title: string;
  railOpen: boolean;
  onToggleRail: () => void;
  onRun: () => void;
  onNewProgram: () => void;
  onImport: () => void;
  onExport: () => void;
  onExportReport: () => void;
  onSave: () => void;
  onReset: () => void;
  onOpenSettings: () => void;
  onShowShortcuts: () => void;
  settings: AppSettings;
  onSettingsChange: (settings: AppSettings) => void;
  isOutdated: boolean;
  canReset: boolean;
}

/**
 * The window title bar: in the desktop build it replaces the native chrome,
 * so the app name, document, actions and window buttons share one row.
 */
export const AppHeader: React.FC<AppHeaderProps> = ({
  title,
  railOpen,
  onToggleRail,
  onRun,
  onNewProgram,
  onImport,
  onExport,
  onExportReport,
  onSave,
  onReset,
  onOpenSettings,
  onShowShortcuts,
  settings,
  onSettingsChange,
  isOutdated,
  canReset,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const controls = useWindowControls();

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  const pick = (action: () => void) => {
    setMenuOpen(false);
    action();
  };

  return (
    <header className={`app-header ${controls.isTauri ? 'is-desktop' : ''}`}>
      <div
        className="app-header-main"
        data-tauri-drag-region
        onDoubleClick={(event) => {
          // Standard title-bar behaviour: double click maximizes or restores.
          if ((event.target as HTMLElement).closest('button, [role="menu"]')) return;
          controls.toggleMaximize();
        }}
      >
        <button
          type="button"
          className="icon-button"
          onClick={onToggleRail}
          aria-label={railOpen ? 'Скрыть боковую панель' : 'Показать боковую панель'}
          aria-pressed={railOpen}
          title={railOpen ? 'Скрыть боковую панель' : 'Показать боковую панель'}
        >
          <PanelLeft size={16} />
        </button>

        <div className="app-brand" data-tauri-drag-region>
          <FormaMark className="app-logo" />
          <span className="app-brand-name" data-tauri-drag-region>Форма</span>
        </div>

        <div className="app-header-divider" aria-hidden="true" />

        <div className="app-document" data-tauri-drag-region>
          <span className="app-document-title" title={title} data-tauri-drag-region>{title}</span>
          {isOutdated && <span className="app-document-dot" title="Есть изменения после запуска" />}
        </div>

        <div className="app-header-spacer" data-tauri-drag-region />

        <div className="app-header-actions">
          <button type="button" className="icon-button" onClick={onReset} disabled={!canReset} aria-label="Вернуть исходный пример" title="Вернуть исходный пример">
            <RotateCcw size={15} />
          </button>
          <button type="button" className="icon-button" onClick={onSave} aria-label="Сохранить" title="Сохранить · Ctrl+S">
            <Save size={15} />
          </button>

          <button type="button" className="run-button" onClick={onRun} title="Запустить · Ctrl+Enter">
            <Play size={13} fill="currentColor" />
            Запустить
          </button>

          <div className="app-menu" ref={menuRef}>
            <button
              type="button"
              className={`icon-button ${menuOpen ? 'is-open' : ''}`}
              onClick={() => setMenuOpen((value) => !value)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label="Меню"
              title="Меню"
            >
              <Menu size={16} />
            </button>

            {menuOpen && (
              <div className="app-menu-popup" role="menu">
                <button type="button" role="menuitem" onClick={() => pick(onNewProgram)}>
                  <FileCode2 size={15} />
                  Новая программа
                </button>
                <button type="button" role="menuitem" onClick={() => pick(onImport)}>
                  <FolderOpen size={15} />
                  Открыть файл
                </button>
                <button type="button" role="menuitem" onClick={() => pick(onExport)}>
                  <Download size={15} />
                  Сохранить в файл
                </button>
                <button type="button" role="menuitem" onClick={() => pick(onExportReport)}>
                  <Terminal size={15} />
                  Отчёт о компиляции
                </button>

                <div className="app-menu-separator" role="separator" />

                <div className="app-menu-label">Тема</div>
                <div className="app-menu-theme" role="group" aria-label="Тема">
                  <button
                    type="button"
                    role="menuitemradio"
                    aria-checked={settings.theme === 'light'}
                    className={settings.theme === 'light' ? 'is-checked' : ''}
                    onClick={() => onSettingsChange({ ...settings, theme: 'light' })}
                  >
                    <Sun size={15} />
                    <span>Светлая</span>
                    <Check size={14} className="theme-check" />
                  </button>
                  <button
                    type="button"
                    role="menuitemradio"
                    aria-checked={settings.theme === 'dark'}
                    className={settings.theme === 'dark' ? 'is-checked' : ''}
                    onClick={() => onSettingsChange({ ...settings, theme: 'dark' })}
                  >
                    <Moon size={15} />
                    <span>Тёмная</span>
                    <Check size={14} className="theme-check" />
                  </button>
                </div>

                <div className="app-menu-separator" role="separator" />

                <button type="button" role="menuitem" onClick={() => pick(onOpenSettings)}>
                  <Settings2 size={15} />
                  Настройки редактора
                  <kbd>Ctrl ,</kbd>
                </button>
                <button type="button" role="menuitem" onClick={() => pick(onShowShortcuts)}>
                  <Keyboard size={15} />
                  Горячие клавиши
                  <kbd>F1</kbd>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {controls.isTauri && (
        <div className="window-controls">
          <button type="button" className="window-control" onClick={controls.minimize} aria-label="Свернуть" title="Свернуть">
            <Minus size={15} />
          </button>
          <button type="button" className="window-control" onClick={controls.toggleMaximize} aria-label={controls.isMaximized ? 'Восстановить' : 'Развернуть'} title={controls.isMaximized ? 'Восстановить' : 'Развернуть'}>
            {controls.isMaximized ? <Copy size={12} /> : <Square size={12} />}
          </button>
          <button type="button" className="window-control is-close" onClick={controls.close} aria-label="Закрыть" title="Закрыть">
            <X size={16} />
          </button>
        </div>
      )}
    </header>
  );
};
