import React from 'react';
import { Check, Code2, Keyboard, Layout, Moon, Settings2, Sun, Type } from 'lucide-react';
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
  { action: 'Отступ вправо', keys: ['Tab'] },
  { action: 'Отступ влево', keys: ['Shift', 'Tab'] },
  { action: 'Закрыть окно или меню', keys: ['Esc'] },
];

/** Переключатель с одинаковым видом и поведением во всех разделах. */
const Toggle: React.FC<{
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}> = ({ label, hint, checked, onChange }) => (
  <div className="settings-row">
    <span className="settings-row-text">
      <span className="settings-row-label">{label}</span>
      {hint && <span className="settings-row-hint">{hint}</span>}
    </span>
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
  </div>
);

/** Выбор одного значения из нескольких, как сегментированный переключатель. */
const Choice: React.FC<{
  label: string;
  options: Array<{ value: number; label: string }>;
  value: number;
  onChange: (value: number) => void;
}> = ({ label, options, value, onChange }) => (
  <div className="settings-row">
    <span className="settings-row-label">{label}</span>
    <div className="settings-choice" role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          className={value === option.value ? 'is-active' : ''}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  </div>
);

/**
 * Editor settings in one wide, centered panel. Grouped into appearance,
 * typography, editor behaviour and shortcuts so every option has a home.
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
      description="Оформление, шрифт, поведение редактора и горячие клавиши. Изменения сохраняются сразу."
      className="settings-dialog"
    >
      <div className="settings-grid">
        <section className="settings-block">
          <h3><Sun size={15} /> Оформление</h3>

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

          <Toggle
            label="Миникарта"
            hint="Обзор файла справа от кода"
            checked={settings.minimap}
            onChange={(value) => update({ minimap: value })}
          />

          <Toggle
            label="Подсветка активной строки"
            hint="Выделять строку с курсором"
            checked={settings.activeLineHighlight}
            onChange={(value) => update({ activeLineHighlight: value })}
          />

          <Toggle
            label="Строка состояния этапов"
            hint="Показывать результаты анализа над таблицами"
            checked={settings.showPipelineStatus}
            onChange={(value) => update({ showPipelineStatus: value })}
          />
        </section>

        <section className="settings-block">
          <h3><Type size={15} /> Шрифт и отступы</h3>

          <div className="settings-row settings-row-stack">
            <div className="settings-row-head">
              <span className="settings-row-label">Размер шрифта</span>
              <output>{settings.fontSize} px</output>
            </div>
            <input
              type="range"
              min="11"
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

          <Choice
            label="Размер отступа"
            options={[{ value: 2, label: '2 пробела' }, { value: 4, label: '4 пробела' }]}
            value={settings.indentSize}
            onChange={(value) => update({ indentSize: value })}
          />

          <Choice
            label="Ширина табуляции"
            options={[{ value: 2, label: '2' }, { value: 4, label: '4' }]}
            value={settings.tabSize}
            onChange={(value) => update({ tabSize: value })}
          />
        </section>

        <section className="settings-block">
          <h3><Settings2 size={15} /> Поведение</h3>

          <Toggle
            label="Номера строк"
            hint="Колонка нумерации слева"
            checked={settings.lineNumbers}
            onChange={(value) => update({ lineNumbers: value })}
          />

          <Toggle
            label="Перенос строк"
            hint="Длинные строки не уходят за край"
            checked={settings.wordWrap}
            onChange={(value) => update({ wordWrap: value })}
          />

          <Toggle
            label="Запускать автоматически"
            hint="Пересобирать программу после каждой правки"
            checked={settings.autoRun}
            onChange={(value) => update({ autoRun: value })}
          />
        </section>

        <section className="settings-block">
          <h3><Code2 size={15} /> Сведения</h3>
          <dl className="settings-about">
            <div><dt>Язык</dt><dd>вариант 112315</dd></div>
            <div><dt>Проходов компиляции</dt><dd>3</dd></div>
            <div><dt>Шрифт интерфейса</dt><dd>Inter</dd></div>
            <div><dt>Шрифт кода</dt><dd>JetBrains Mono</dd></div>
            <div><dt>Хранение</dt><dd>локально, без сети</dd></div>
          </dl>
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
          <p className="settings-footnote">
            <Layout size={13} />
            Разделители панелей двигаются мышью и стрелками, двойной клик сбрасывает размер.
          </p>
        </section>
      </div>
    </Dialog>
  );
};
