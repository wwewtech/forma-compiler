import React, { useState } from 'react';
import { Code2, Keyboard, Layout, Moon, Palette, Sun, Type } from 'lucide-react';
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
  { action: 'Открыть файл', keys: ['Ctrl', 'O'] },
  { action: 'Новый файл', keys: ['Ctrl', 'N'] },
  { action: 'Отчёт о компиляции', keys: ['Ctrl', 'E'] },
  { action: 'Настройки', keys: ['Ctrl', ','] },
  { action: 'Дублировать строку', keys: ['Ctrl', 'D'] },
  { action: 'Отступ вправо', keys: ['Tab'] },
  { action: 'Отступ влево', keys: ['Shift', 'Tab'] },
  { action: 'Закрыть окно', keys: ['Esc'] },
];

type SectionId = 'appearance' | 'editor' | 'shortcuts' | 'about';

interface Section {
  id: SectionId;
  label: string;
  icon: React.ComponentType<{ size?: number }>;
}

const SECTIONS: Section[] = [
  { id: 'appearance', label: 'Оформление', icon: Palette },
  { id: 'editor', label: 'Редактор', icon: Type },
  { id: 'shortcuts', label: 'Клавиши', icon: Keyboard },
  { id: 'about', label: 'О программе', icon: Code2 },
];

/** Строка настройки: подпись слева, управление справа, всегда в одну линию. */
const Row: React.FC<{
  label: string;
  hint?: string;
  children: React.ReactNode;
}> = ({ label, hint, children }) => (
  <div className="settings-row">
    <span className="settings-row-label">
      {label}
      {hint && <span className="settings-row-hint">{hint}</span>}
    </span>
    {children}
  </div>
);

const Toggle: React.FC<{
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}> = ({ label, hint, checked, onChange }) => (
  <Row label={label} hint={hint}>
    <span
      className="switch-control"
      role="switch"
      aria-label={label}
      aria-checked={checked}
      tabIndex={0}
      onClick={() => onChange(!checked)}
      onKeyDown={(event) => {
        if (event.key === ' ' || event.key === 'Enter') {
          event.preventDefault();
          onChange(!checked);
        }
      }}
    />
  </Row>
);

/**
 * Settings as a two-pane dialog: a list of sections on the left and exactly one
 * section on the right. Everything lives on a single line, so nothing wraps.
 */
export const SettingsDialog: React.FC<SettingsDialogProps> = ({
  open,
  onClose,
  settings,
  onSettingsChange,
}) => {
  const [section, setSection] = useState<SectionId>('appearance');
  const update = (patch: Partial<AppSettings>) => onSettingsChange({ ...settings, ...patch });

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Настройки редактора"
      plainHeader
      className="settings-dialog"
    >
      <div className="settings-layout">
        <nav className="settings-nav" aria-label="Разделы настроек">
          {SECTIONS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className={`settings-nav-item ${section === item.id ? 'is-active' : ''}`}
                aria-current={section === item.id ? 'page' : undefined}
                onClick={() => setSection(item.id)}
              >
                <Icon size={15} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="settings-panel">
          {section === 'appearance' && (
            <>
              <Row label="Тема">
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
                  </button>
                </div>
              </Row>

              <Toggle
                label="Миникарта"
                hint="обзор файла"
                checked={settings.minimap}
                onChange={(value) => update({ minimap: value })}
              />

              <Toggle
                label="Подсветка строки"
                hint="где курсор"
                checked={settings.activeLineHighlight}
                onChange={(value) => update({ activeLineHighlight: value })}
              />

              <Toggle
                label="Строка этапов"
                hint="над таблицами"
                checked={settings.showPipelineStatus}
                onChange={(value) => update({ showPipelineStatus: value })}
              />
            </>
          )}

          {section === 'editor' && (
            <>
              <Row label="Размер шрифта">
                <div className="settings-slider">
                  <input
                    type="range"
                    min="11"
                    max="22"
                    step="1"
                    value={settings.fontSize}
                    aria-label="Размер шрифта редактора"
                    onChange={(event) => update({ fontSize: Number(event.target.value) })}
                  />
                  <output>{settings.fontSize}</output>
                </div>
              </Row>

              <Toggle
                label="Номера строк"
                hint="колонка слева"
                checked={settings.lineNumbers}
                onChange={(value) => update({ lineNumbers: value })}
              />

              <Toggle
                label="Перенос строк"
                hint="длинные строки"
                checked={settings.wordWrap}
                onChange={(value) => update({ wordWrap: value })}
              />

              <Row label="Размер отступа">
                <div className="settings-choice" role="radiogroup" aria-label="Размер отступа">
                  {[2, 4].map((value) => (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={settings.indentSize === value}
                      className={settings.indentSize === value ? 'is-active' : ''}
                      onClick={() => update({ indentSize: value })}
                    >
                      {value}
                    </button>
                  ))}
                </div>
              </Row>

              <Row label="Ширина табуляции">
                <div className="settings-choice" role="radiogroup" aria-label="Ширина табуляции">
                  {[2, 4].map((value) => (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={settings.tabSize === value}
                      className={settings.tabSize === value ? 'is-active' : ''}
                      onClick={() => update({ tabSize: value })}
                    >
                      {value}
                    </button>
                  ))}
                </div>
              </Row>

              <Toggle
                label="Запуск после правки"
                hint="автоматически"
                checked={settings.autoRun}
                onChange={(value) => update({ autoRun: value })}
              />
            </>
          )}

          {section === 'shortcuts' && (
            <div className="settings-shortcuts">
              {SHORTCUTS.map((shortcut) => (
                <div key={shortcut.action} className="shortcut-line">
                  <span>{shortcut.action}</span>
                  <span className="shortcut-keys">
                    {shortcut.keys.map((key) => <kbd key={key}>{key}</kbd>)}
                  </span>
                </div>
              ))}
            </div>
          )}

          {section === 'about' && (
            <dl className="settings-about">
              <div><dt>Язык</dt><dd>вариант 112315</dd></div>
              <div><dt>Этапов компиляции</dt><dd>5</dd></div>
              <div><dt>Программ в библиотеке</dt><dd>34</dd></div>
              <div><dt>Шрифт интерфейса</dt><dd>Inter</dd></div>
              <div><dt>Шрифт кода</dt><dd>JetBrains Mono</dd></div>
              <div><dt>Название</dt><dd>Izhitsa</dd></div>
              <div><dt>Хранение</dt><dd>локально, без сети</dd></div>
            </dl>
          )}
        </div>
      </div>

      <p className="settings-footnote">
        <Layout size={13} />
        Разделители панелей двигаются мышью, двойной клик сбрасывает размер.
      </p>
    </Dialog>
  );
};
