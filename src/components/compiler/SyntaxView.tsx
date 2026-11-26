import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, ListTree, Minus, Plus } from 'lucide-react';
import { DataTable, Column } from '@/components/ui/data-table';
import { ParserResult, ParseTreeNode } from '../../compiler';

interface SyntaxViewProps {
  parser: ParserResult;
  onSelectLine?: (line: number) => void;
}

const DERIVATION_WIDTHS = { step: 52, rule: 200, form: 320, line: 72 };
const TI_WIDTHS = { index: 52, name: 120, declared: 80, type: 80, redeclared: 160, line: 72 };

/**
 * One row of the parse tree, drawn as an indented tree with connector lines
 * so the structure reads as a tree rather than a flat list.
 */
const TreeRow: React.FC<{
  node: ParseTreeNode;
  depth: number;
  isLast: boolean;
  parentLines: boolean[];
  expandAll: boolean | null;
  onSelectLine?: (line: number) => void;
  /** Called when the user toggles a node by hand; cancels the global expand mode. */
  onManualToggle?: () => void;
}> = ({ node, depth, isLast, parentLines, expandAll, onSelectLine, onManualToggle }) => {
  const [localOpen, setLocalOpen] = useState(depth < 5);
  const open = expandAll !== null ? expandAll : localOpen;
  const hasChildren = node.children.length > 0;

  const toggle = () => {
    // A manual click must win over a global «expand/collapse all» that is still
    // active, otherwise the node would snap back and the tree would look frozen.
    onManualToggle?.();
    setLocalOpen(!open);
  };

  return (
    <div className="tree-row">
      <div className="tree-row-main">
        {/* Вертикальные линии от предков */}
        {parentLines.map((continues, index) => (
          <span key={index} className={`tree-line ${continues ? 'is-continued' : ''}`} aria-hidden="true" />
        ))}
        {depth > 0 && (
          <span className={`tree-branch ${isLast ? 'is-last' : ''}`} aria-hidden="true" />
        )}

        {hasChildren ? (
          <button
            type="button"
            className="tree-toggle"
            aria-expanded={open}
            aria-label={open ? 'Свернуть узел' : 'Развернуть узел'}
            onClick={toggle}
          >
            {open ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
          </button>
        ) : (
          <span className="tree-dot" aria-hidden="true" />
        )}

        <button
          type="button"
          className={`tree-name ${node.isTerminal ? 'is-terminal' : 'is-nonterminal'}`}
          onClick={() => {
            if (hasChildren && !node.isTerminal) {
              toggle();
              return;
            }
            if (node.line) onSelectLine?.(node.line);
          }}
          title={node.isTerminal ? `Терминал, строка ${node.line ?? '—'}` : `Правило грамматики`}
        >
          {node.label}
          {node.isTerminal && node.line !== undefined && <span className="tree-line-number">{node.line}</span>}
          {!open && hasChildren && <span className="tree-collapsed">{node.children.length}</span>}
        </button>
      </div>

      {hasChildren && open && (
        <div className="tree-row-children">
          {node.children.map((child, index) => (
            <TreeRow
              key={child.id}
              node={child}
              depth={depth + 1}
              isLast={index === node.children.length - 1}
              parentLines={[...parentLines, !isLast]}
              expandAll={expandAll}
              onSelectLine={onSelectLine}
              onManualToggle={onManualToggle}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export const SyntaxView: React.FC<SyntaxViewProps> = ({ parser, onSelectLine }) => {
  const [subTab, setSubTab] = useState<'tree' | 'derivation' | 'ti'>('tree');
  const [expandAll, setExpandAll] = useState<boolean | null>(null);
  const [derivationWidths, setDerivationWidths] = useState<Record<string, number>>(DERIVATION_WIDTHS);
  const [tiWidths, setTiWidths] = useState<Record<string, number>>(TI_WIDTHS);

  const depth = useMemo(() => {
    const measure = (node: ParseTreeNode): number =>
      node.children.length === 0 ? 0 : 1 + Math.max(...node.children.map(measure));
    return parser.parseTree ? measure(parser.parseTree) : 0;
  }, [parser.parseTree]);

  const derivationColumns: Array<Column<ParserResult['derivation'][number]>> = [
    { key: 'step', label: '№', width: DERIVATION_WIDTHS.step, minWidth: 44, className: 'mono muted tabular-nums', cell: (row) => row.step },
    { key: 'rule', label: 'Правило', width: DERIVATION_WIDTHS.rule, minWidth: 120, className: 'mono strong', cell: (row) => row.rule },
    { key: 'form', label: 'Сентенциальная форма', width: DERIVATION_WIDTHS.form, minWidth: 160, className: 'mono muted small wrap-anywhere', cell: (row) => row.sententialForm },
    { key: 'line', label: 'Строка', width: DERIVATION_WIDTHS.line, minWidth: 56, align: 'right', className: 'mono muted tabular-nums', cell: (row) => row.line },
  ];

  const tiColumns: Array<Column<ParserResult['tiAfterSyntax'][number]>> = [
    { key: 'index', label: '№', width: TI_WIDTHS.index, minWidth: 44, className: 'mono muted tabular-nums', cell: (row) => row.index },
    { key: 'name', label: 'Идентификатор', width: TI_WIDTHS.name, minWidth: 80, className: 'mono strong', cell: (row) => row.name },
    { key: 'declared', label: 'Описан', width: TI_WIDTHS.declared, minWidth: 68, className: 'mono small', cell: (row) => <span className={row.declared ? 'tone-success' : 'tone-error'}>{row.declared ? 'да' : 'нет'}</span> },
    { key: 'type', label: 'Тип', width: TI_WIDTHS.type, minWidth: 64, className: 'mono small tone-type', cell: (row) => row.dataType ?? '—' },
    { key: 'redeclared', label: 'Повтор', width: TI_WIDTHS.redeclared, minWidth: 100, className: 'small', cell: (row) => (row.redeclared ? <span className="tone-error">{row.declarationCount}×</span> : <span className="muted">нет</span>) },
    { key: 'line', label: 'Строка', width: TI_WIDTHS.line, minWidth: 56, align: 'right', className: 'mono muted tabular-nums', cell: (row) => row.firstLine },
  ];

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
            <span className="table-summary">глубина {depth}</span>
            <button type="button" className="text-button" onClick={() => setExpandAll(true)} title="Развернуть все узлы">
              <Plus size={12} /> Развернуть
            </button>
            <button type="button" className="text-button" onClick={() => setExpandAll(false)} title="Свернуть все узлы">
              <Minus size={12} /> Свернуть
            </button>
          </div>
        )}
      </div>

      {subTab === 'tree' && (
        parser.parseTree ? (
          <div className="tree-scroll">
            <TreeRow
              node={parser.parseTree}
              depth={0}
              isLast
              parentLines={[]}
              expandAll={expandAll}
              onSelectLine={onSelectLine}
              onManualToggle={() => setExpandAll(null)}
            />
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
        <DataTable
          columns={derivationColumns}
          rows={parser.derivation}
          rowKey={(row) => row.step}
          onRowClick={(row) => row.line > 0 && onSelectLine?.(row.line)}
          widths={derivationWidths}
          onWidthsChange={(key, width) => setDerivationWidths((w) => ({ ...w, [key]: Math.round(width) }))}
          empty={<div className="stage-empty"><strong>Цепочка вывода отсутствует</strong></div>}
        />
      )}

      {subTab === 'ti' && (
        <DataTable
          columns={tiColumns}
          rows={parser.tiAfterSyntax}
          rowKey={(row) => row.index}
          onRowClick={(row) => onSelectLine?.(row.firstLine)}
          widths={tiWidths}
          onWidthsChange={(key, width) => setTiWidths((w) => ({ ...w, [key]: Math.round(width) }))}
          empty={<div className="stage-empty"><strong>Таблица идентификаторов пуста</strong></div>}
        />
      )}
    </div>
  );
};
