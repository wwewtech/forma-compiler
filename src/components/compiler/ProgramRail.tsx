import React, { useCallback, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from '@/components/ui/sheet';
import { FormaMark } from '@/components/FormaMark';
import { PROGRAM_PRESETS, ProgramPreset } from '../../compiler/presets';

interface ProgramRailProps {
  selectedPresetId: string;
  onSelectPreset: (id: string) => void;
  desktopOpen: boolean;
  mobileOpen: boolean;
  onMobileOpenChange: (open: boolean) => void;
}

const MIN_WIDTH = 190;
const MAX_WIDTH = 420;
const DEFAULT_WIDTH = 236;

function presetLabel(preset: ProgramPreset): string {
  return preset.title
    .replace(/^Ошибка\s*\([^)]+\):\s*/i, '')
    .replace(/^\d+\.\s*/, '');
}

export const ProgramRail: React.FC<ProgramRailProps> = ({
  selectedPresetId,
  onSelectPreset,
  desktopOpen,
  mobileOpen,
  onMobileOpenChange,
}) => {
  const [query, setQuery] = useState('');
  const [width, setWidth] = useState(DEFAULT_WIDTH);
  const [dragging, setDragging] = useState(false);
  const startX = useRef(0);
  const startWidth = useRef(DEFAULT_WIDTH);

  const { valid, errors } = React.useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase('ru');
    const match = (preset: ProgramPreset) =>
      !normalized || `${preset.title} ${preset.description}`.toLocaleLowerCase('ru').includes(normalized);
    return {
      valid: PROGRAM_PRESETS.filter((p) => p.category !== 'error' && match(p)),
      errors: PROGRAM_PRESETS.filter((p) => p.category === 'error' && match(p)),
    };
  }, [query]);

  const pick = (id: string) => {
    onSelectPreset(id);
    onMobileOpenChange(false);
  };

  const beginResize = useCallback((event: React.PointerEvent) => {
    event.preventDefault();
    startX.current = event.clientX;
    startWidth.current = width;
    setDragging(true);

    const onMove = (moveEvent: PointerEvent) => {
      const next = startWidth.current + (moveEvent.clientX - startX.current);
      setWidth(Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, next)));
    };
    const onUp = () => {
      setDragging(false);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }, [width]);

  const resetWidth = () => setWidth(DEFAULT_WIDTH);

  const renderItem = (preset: ProgramPreset) => (
    <li key={preset.id}>
      <button
        type="button"
        data-preset-id={preset.id}
        onClick={() => pick(preset.id)}
        aria-current={preset.id === selectedPresetId ? 'true' : undefined}
        title={preset.description}
        className={`program-item ${preset.id === selectedPresetId ? 'is-active' : ''}`}
      >
        {presetLabel(preset)}
      </button>
    </li>
  );

  const railBody = (
    <div className="rail-body">
      <div className="rail-brand">
        <FormaMark className="rail-logo" />
        <span className="rail-name">Форма</span>
        <span className="rail-version">1.0</span>
      </div>

      <div className="rail-search">
        <Search size={14} className="rail-search-icon" aria-hidden="true" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Поиск"
          aria-label="Поиск программы"
          autoComplete="off"
          spellCheck={false}
        />
        {query && (
          <button type="button" aria-label="Очистить" onClick={() => setQuery('')}>
            <X size={13} />
          </button>
        )}
      </div>

      <ScrollArea className="flex-1 min-h-0">
        <nav aria-label="Библиотека программ" className="program-catalog">
          {valid.length > 0 && (
            <section>
              <h2 className="catalog-section-title">Программы</h2>
              <ul>{valid.map(renderItem)}</ul>
            </section>
          )}
          {errors.length > 0 && (
            <section>
              <h2 className="catalog-section-title">Ошибки</h2>
              <ul>{errors.map(renderItem)}</ul>
            </section>
          )}
          {valid.length === 0 && errors.length === 0 && (
            <p className="catalog-empty">Ничего не найдено</p>
          )}
        </nav>
      </ScrollArea>
    </div>
  );

  return (
    <>
      {desktopOpen && (
        <aside className="desktop-rail" style={{ width, flexBasis: width }} aria-label="Библиотека программ">
          {railBody}
          <div
            className={`rail-resizer ${dragging ? 'is-dragging' : ''}`}
            role="separator"
            aria-orientation="vertical"
            aria-label="Изменить ширину библиотеки"
            tabIndex={0}
            onPointerDown={beginResize}
            onDoubleClick={resetWidth}
            onKeyDown={(event) => {
              if (event.key === 'ArrowLeft') {
                event.preventDefault();
                setWidth((value) => Math.max(MIN_WIDTH, value - (event.shiftKey ? 40 : 12)));
              }
              if (event.key === 'ArrowRight') {
                event.preventDefault();
                setWidth((value) => Math.min(MAX_WIDTH, value + (event.shiftKey ? 40 : 12)));
              }
            }}
          />
        </aside>
      )}
      <Sheet open={mobileOpen} onOpenChange={onMobileOpenChange}>
        <SheetContent
          side="left"
          showCloseButton={false}
          className="p-0 gap-0 w-[264px] max-w-[86vw] lg:hidden"
        >
          <SheetTitle className="sr-only">Библиотека программ</SheetTitle>
          <SheetDescription className="sr-only">Примеры программ и тесты ошибок</SheetDescription>
          <div className="mobile-rail-head">
            <span>Библиотека</span>
            <button type="button" onClick={() => onMobileOpenChange(false)} aria-label="Закрыть">
              <X size={16} />
            </button>
          </div>
          {railBody}
        </SheetContent>
      </Sheet>
    </>
  );
};
