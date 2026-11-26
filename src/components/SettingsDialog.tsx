import React from 'react';
import { Check, Keyboard, Moon, Settings2, Sun, Type } from 'lucide-react';
import { Dialog } from '@/components/ui/dialog';
import { AppSettings } from '@/lib/app-utils';

interface SettingsDialogProps {
  open: boolean;
  onClose: () => void;
  settings: AppSettings;
  onSettingsChange: (settings: AppSettings) => void;
}

const SHORTCUTS: Array<{ action: string; keys: string[] }> = [
  { action: 'Запустить программу', keys: ['Ctrl', 'Enter'] },
  { action: 'Сохранить', keys: ['Ctrl', 'S'] },
  { action: 'Настройки', keys: ['Ctrl', ','] },
  { action: 'Горячие клавиши', keys: ['F1'] },
  { action: 'Дублировать строку', keys: ['Ctrl', 'D'] },
  { action: 'Отступ в редакторе', keys: ['Tab'] },
  { action: 'Отступ влево', keys: ['Shift', 'Tab'] },
  { action: 'Закрыть окно или меню', keys: ['Esc'] },
];

/**
 * Editor settings in one wide, centered panel: appearance, typography and a
 * full shortcut reference, so nothing has to be remembered.
 */
export const SettingsDialog: React.FC<SettingsDialogProps> = ({
  open,
  onClose,
  settings,
  onSettingsChange,
}) => {
  const update = (patch: Partial<AppSettings>) => onSettingsChange({ ...settings, ...patch });

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Настройки редактора"
      description="Оформление, шрифт и горячие клавиши. Изменения сохраняются сразу."
      className="settings-dialog"
    >
      <div className="settings-grid">
        <section className="settings-block">
          <h3><Type size={15} /> Оформление</h3>

          <div className="settings-row">
            <span className="settings-row-label">Тема</span>
            <div className="theme-switch" role="radiogroup" aria-label="Тема">
              <button
                type="button"
                role="radio"
                aria-checked={settings.theme === 'light'}
                className={settings.theme === 'light' ? 'is-active' : ''}
                onClick={() => update({ theme: 'light' })}
              >
                <Sun size={14} />
                Светлая
                {settings.theme === 'light' && <Check size={13} />}
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={settings.theme === 'dark'}
                className={settings.theme === 'dark' ? 'is-active' : ''}
                onClick={() => update({ theme: 'dark' })}
              >
                <Moon size={14} />
                Тёмная
                {settings.theme === 'dark' && <Check size={13} />}
              </button>
            </div>
          </div>

          <div className="settings-row">
            <span className="settings-row-label">Номера строк</span>
            <span
              className="switch-control"
              role="switch"
              aria-label="Номера строк"
              aria-checked={settings.lineNumbers}
              tabIndex={0}
              onClick={() => update({ lineNumbers: !settings.lineNumbers })}
              onKeyDown={(event) => {
                if (event.key === ' ' || event.key === 'Enter') {
                  event.preventDefault();
                  update({ lineNumbers: !settings.lineNumbers });
                }
              }}
            />
          </div>

          <div className="settings-row">
            <span className="settings-row-label">Перенос строк</span>
            <span
              className="switch-control"
              role="switch"
              aria-label="Перенос строк"
              aria-checked={settings.wordWrap}
              tabIndex={0}
              onClick={() => update({ wordWrap: !settings.wordWrap })}
              onKeyDown={(event) => {
                if (event.key === ' ' || event.key === 'Enter') {
                  event.preventDefault();
                  update({ wordWrap: !settings.wordWrap });
                }
              }}
            />
          </div>
        </section>

        <section className="settings-block">
          <h3><Settings2 size={15} /> Шрифт</h3>

          <div className="settings-row settings-row-stack">
            <div className="settings-row-head">
              <span className="settings-row-label">Размер</span>
              <output>{settings.fontSize} px</output>
            </div>
            <input
              type="range"
              min="12"
              max="22"
              step="1"
              value={settings.fontSize}
              aria-label="Размер шрифта редактора"
              onChange={(event) => update({ fontSize: Number(event.target.value) })}
            />
            <div className="settings-preview" style={{ fontSize: `${settings.fontSize}px` }}>
              <span className="syntax-keyword">program</span> var
              <br />
              {'  '}dim x <span className="syntax-type">int</span>
              <br />
              <span className="syntax-comment"># комментарий #</span>
            </div>
          </div>
        </section>

        <section className="settings-block settings-block-wide">
          <h3><Keyboard size={15} /> Горячие клавиши</h3>
          <div className="shortcut-grid">
            {SHORTCUTS.map((shortcut) => (
              <div key={shortcut.action} className="shortcut-row">
                <span>{shortcut.action}</span>
                <span className="shortcut-keys">
                  {shortcut.keys.map((key) => <kbd key={key}>{key}</kbd>)}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </Dialog>
  );
};
