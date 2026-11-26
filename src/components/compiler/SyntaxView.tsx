import React, { useState } from 'react';
import { ChevronDown, ChevronRight, ListTree } from 'lucide-react';
import { ParserResult, ParseTreeNode } from '../../compiler';

interface SyntaxViewProps {
  parser: ParserResult;
  onSelectLine?: (line: number) => void;
}

const TreeNode: React.FC<{
  node: ParseTreeNode;
  depth: number;
  expandAll: boolean | null;
  onSelectLine?: (line: number) => void;
}> = ({ node, depth, expandAll, onSelectLine }) => {
  const [localOpen, setLocalOpen] = useState(depth < 4);
  const open = expandAll !== null ? expandAll : localOpen;
  const hasChildren = node.children.length > 0;

  if (node.isTerminal) {
    return (
      <div className="tree-terminal">
        <span className="tree-leaf-dot" aria-hidden="true" />
        <button type="button" className="tree-token" onClick={() => node.line && onSelectLine?.(node.line)}>
          {node.label}
          {node.line !== undefined && <span>{node.line}</span>}
        </button>
      </div>
    );
  }

  return (
    <div className="tree-node">
      <button
        type="button"
        className={`tree-label ${hasChildren ? '' : 'is-empty'}`}
        aria-expanded={hasChildren ? open : undefined}
        onClick={() => setLocalOpen(!open)}
      >
        {hasChildren ? (open ? <ChevronDown size={13} /> : <ChevronRight size={13} />) : <span className="tree-spacer" />}
        <span>{node.label}</span>
        {!open && hasChildren && <span className="tree-count">{node.children.length}</span>}
      </button>
      {hasChildren && open && (
        <div className="tree-children">
          {node.children.map((child) => (
            <TreeNode key={child.id} node={child} depth={depth + 1} expandAll={expandAll} onSelectLine={onSelectLine} />
          ))}
        </div>
      )}
    </div>
  );
};

export const SyntaxView: React.FC<SyntaxViewProps> = ({ parser, onSelectLine }) => {
  const [subTab, setSubTab] = useState<'tree' | 'derivation' | 'ti'>('tree');
  const [expandAll, setExpandAll] = useState<boolean | null>(null);

  return (
    <div className="stage-content">
      <div className="subview-toolbar">
        <div className="segmented-tabs" role="tablist" aria-label="Представление синтаксиса">
          <button type="button" role="tab" aria-selected={subTab === 'tree'} className={subTab === 'tree' ? 'is-active' : ''} onClick={() => setSubTab('tree')}>Дерево разбора</button>
          <button type="button" role="tab" aria-selected={subTab === 'derivation'} className={subTab === 'derivation' ? 'is-active' : ''} onClick={() => setSubTab('derivation')}>Вывод <span>{parser.derivation.length}</span></button>
          <button type="button" role="tab" aria-selected={subTab === 'ti'} className={subTab === 'ti' ? 'is-active' : ''} onClick={() => setSubTab('ti')}>Таблица TI <span>{parser.tiAfterSyntax.length}</span></button>
        </div>

        {subTab === 'tree' && parser.parseTree && (
          <div className="toolbar-controls">
            <button type="button" className={`text-button ${expandAll === true ? 'is-active' : ''}`} onClick={() => setExpandAll(true)}>Развернуть</button>
            <button type="button" className={`text-button ${expandAll === false ? 'is-active' : ''}`} onClick={() => setExpandAll(false)}>Свернуть</button>
          </div>
        )}
      </div>

      {subTab === 'tree' && (
        parser.parseTree ? (
          <div className="tree-scroll">
            <TreeNode node={parser.parseTree} depth={0} expandAll={expandAll} onSelectLine={onSelectLine} />
          </div>
        ) : (
          <div className="stage-empty">
            <ListTree size={22} />
            <strong>Дерево разбора не построено</strong>
            <p>Сначала устраните ошибки лексического или синтаксического анализа.</p>
          </div>
        )
      )}

      {subTab === 'derivation' && (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th className="col-narrow">№</th>
                <th>Правило грамматики</th>
                <th>Сентенциальная форма</th>
                <th className="col-narrow col-right">Строка</th>
              </tr>
            </thead>
            <tbody>
              {parser.derivation.map((row) => (
                <tr key={row.step} tabIndex={0} className="is-clickable" onClick={() => row.line > 0 && onSelectLine?.(row.line)}>
                  <td className="mono muted tabular-nums">{row.step}</td>
                  <td className="mono strong nowrap">{row.rule}</td>
                  <td className="mono muted small wrap-anywhere">{row.sententialForm}</td>
                  <td className="mono muted col-right tabular-nums">{row.line}</td>
                </tr>
              ))}
              {parser.derivation.length === 0 && <tr><td colSpan={4} className="table-none">Цепочка вывода отсутствует</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {subTab === 'ti' && (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th className="col-narrow">№</th>
                <th>Идентификатор</th>
                <th className="col-narrow">Описан</th>
                <th className="col-narrow">Тип</th>
                <th className="col-narrow">Повтор</th>
                <th className="col-narrow col-right">Строка</th>
              </tr>
            </thead>
            <tbody>
              {parser.tiAfterSyntax.map((symbol) => (
                <tr key={symbol.index} tabIndex={0} className="is-clickable" onClick={() => onSelectLine?.(symbol.firstLine)}>
                  <td className="mono muted tabular-nums">{symbol.index}</td>
                  <td className="mono strong">{symbol.name}</td>
                  <td className={`mono small ${symbol.declared ? 'tone-success' : 'tone-error'}`}>{symbol.declared ? 'да' : 'нет'}</td>
                  <td className="mono small tone-type">{symbol.dataType ?? '—'}</td>
                  <td className={`small ${symbol.redeclared ? 'tone-error' : 'muted'}`}>{symbol.redeclared ? `да · ${symbol.declarationCount}×` : 'нет'}</td>
                  <td className="mono muted col-right tabular-nums">{symbol.firstLine}</td>
                </tr>
              ))}
              {parser.tiAfterSyntax.length === 0 && <tr><td colSpan={6} className="table-none">Таблица идентификаторов пуста</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
