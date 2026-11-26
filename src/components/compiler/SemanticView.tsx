import React, { useMemo, useState } from 'react';
import { Braces, Search } from 'lucide-react';
import { SemanticResult, TOP_TABLE } from '../../compiler';

interface SemanticViewProps {
  semantic: SemanticResult;
  onSelectLine?: (line: number) => void;
}

export const SemanticView: React.FC<SemanticViewProps> = ({ semantic, onSelectLine }) => {
  const [subTab, setSubTab] = useState<'symbols' | 'stack' | 'top'>('symbols');
  const [query, setQuery] = useState('');

  const filteredTop = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    const indexed = TOP_TABLE.map((row, index) => ({ ...row, id: index + 1 }));
    if (!normalized) return indexed;
    return indexed.filter((row) =>
      row.operator.toLowerCase().includes(normalized) ||
      row.leftType.toLowerCase().includes(normalized) ||
      row.rightType.toLowerCase().includes(normalized) ||
      row.resultType.toLowerCase().includes(normalized));
  }, [query]);

  return (
    <div className="stage-content">
      <div className="subview-toolbar">
        <div className="segmented-tabs" role="tablist" aria-label="Представление семантики">
          <button type="button" role="tab" aria-selected={subTab === 'symbols'} className={subTab === 'symbols' ? 'is-active' : ''} onClick={() => setSubTab('symbols')}>Символы <span>{semantic.symbols.length}</span></button>
          <button type="button" role="tab" aria-selected={subTab === 'stack'} className={subTab === 'stack' ? 'is-active' : ''} onClick={() => setSubTab('stack')}>Стек типов <span>{semantic.stackTrace.length}</span></button>
          <button type="button" role="tab" aria-selected={subTab === 'top'} className={subTab === 'top' ? 'is-active' : ''} onClick={() => setSubTab('top')}>Таблица TOP</button>
        </div>

        {subTab === 'top' && (
          <div className="mini-search">
            <Search size={13} aria-hidden="true" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Операция или тип" aria-label="Поиск в таблице TOP" />
          </div>
        )}
      </div>

      {subTab === 'symbols' && (
        semantic.symbols.length > 0 ? (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th className="col-narrow">№</th>
                  <th>Идентификатор</th>
                  <th className="col-narrow">Описан</th>
                  <th className="col-narrow">Тип</th>
                  <th>Повтор / смена типа</th>
                  <th className="col-narrow col-right">Адрес</th>
                </tr>
              </thead>
              <tbody>
                {semantic.symbols.map((symbol) => (
                  <tr key={symbol.index} tabIndex={0} className="is-clickable" onClick={() => onSelectLine?.(symbol.firstLine)}>
                    <td className="mono muted tabular-nums">{symbol.index}</td>
                    <td className="mono strong">{symbol.name}</td>
                    <td className={`mono small ${symbol.declared ? 'tone-success' : 'tone-error'}`}>{symbol.declared ? 'да' : 'нет'}</td>
                    <td className="mono small tone-type">{symbol.dataType ?? '—'}</td>
                    <td className={`small wrap-anywhere ${symbol.redeclared ? 'tone-error' : 'muted'}`}>
                      {symbol.redeclared ? `${symbol.declarationCount}× · ${symbol.redeclaredTypes.join(', ')}` : 'нет'}
                    </td>
                    <td className="mono muted col-right tabular-nums">{symbol.address !== null ? `(5, ${symbol.address})` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="stage-empty">
            <Braces size={22} />
            <strong>Таблица идентификаторов пуста</strong>
            <p>Семантический анализ не построил ни одного символа.</p>
          </div>
        )
      )}

      {subTab === 'stack' && (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th className="col-narrow">№</th>
                <th>Операция</th>
                <th>Состояние стека</th>
                <th className="col-right">Результат</th>
              </tr>
            </thead>
            <tbody>
              {semantic.declStackTrace?.map((step) => (
                <tr key={`decl-${step.step}`} tabIndex={0} className="is-clickable" onClick={() => step.line > 0 && onSelectLine?.(step.line)}>
                  <td className="mono muted tabular-nums">{step.step}</td>
                  <td className="small strong">{step.action}</td>
                  <td className="mono muted small wrap-anywhere">[{step.stackAfter.join(', ')}]</td>
                  <td className="mono col-right tone-type">{step.resultType}</td>
                </tr>
              ))}
              {semantic.stackTrace.map((step) => (
                <tr key={`type-${step.step}`} tabIndex={0} className="is-clickable" onClick={() => step.line > 0 && onSelectLine?.(step.line)}>
                  <td className="mono muted tabular-nums">{step.step}</td>
                  <td className="small strong">{step.action}</td>
                  <td className="mono muted small wrap-anywhere">[{step.stackBefore.join(', ')}] → <span className="strong">[{step.stackAfter.join(', ')}]</span></td>
                  <td className={`mono col-right ${step.resultType.includes('ОШИБКА') ? 'tone-error' : 'tone-type'}`}>{step.resultType}</td>
                </tr>
              ))}
              {(semantic.declStackTrace?.length ?? 0) === 0 && semantic.stackTrace.length === 0 && (
                <tr><td colSpan={4} className="table-none">Трассировка стека отсутствует</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {subTab === 'top' && (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th className="col-narrow">№</th>
                <th>Операция</th>
                <th>Левый операнд</th>
                <th>Правый операнд</th>
                <th className="col-right">Результат</th>
              </tr>
            </thead>
            <tbody>
              {filteredTop.map((row) => (
                <tr key={row.id}>
                  <td className="mono muted tabular-nums">{row.id}</td>
                  <td className="mono strong">{row.operator}</td>
                  <td className="mono small tone-type">{row.leftType}</td>
                  <td className="mono small tone-type">{row.rightType}</td>
                  <td className="mono col-right tone-number">{row.resultType}</td>
                </tr>
              ))}
              {filteredTop.length === 0 && <tr><td colSpan={5} className="table-none">Совпадений нет</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
