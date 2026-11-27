import React, { useMemo, useState } from 'react';
import { ListTree, Maximize2, Minimize2, ZoomIn, ZoomOut } from 'lucide-react';
import { DataTable, Column } from '@/components/ui/data-table';
import { ParserResult, ParseTreeNode } from '../../compiler';

interface SyntaxViewProps {
  parser: ParserResult;
  onSelectLine?: (line: number) => void;
}

const DERIVATION_WIDTHS = { step: 52, rule: 200, form: 320, line: 72 };
const TI_WIDTHS = { index: 52, name: 120, declared: 80, type: 80, redeclared: 160, line: 72 };

const NODE_W = 108;
const NODE_H = 26;
const GAP_X = 14;
const GAP_Y = 58;

interface Placed {
  node: ParseTreeNode;
  x: number;
  y: number;
  depth: number;
  hasChildren: boolean;
  collapsed: boolean;
}

interface Edge {
  from: { x: number; y: number };
  to: { x: number; y: number };
}

/**
 * Раскладка дерева как графа.
 *
 * Листья получают позиции слева направо, родитель встаёт по центру своих детей.
 * Поэтому видно, какой потомок левый, а какой правый — ровно то, что важно в
 * дереве разбора. Связи рисуются кривыми Безье между центрами узлов.
 */
function layout(
  root: ParseTreeNode,
  isOpen: (id: string) => boolean,
): { nodes: Placed[]; edges: Edge[]; width: number; height: number } {
  const nodes: Placed[] = [];
  const edges: Edge[] = [];
  let cursor = 0;
  let maxDepth = 0;

  const place = (node: ParseTreeNode, depth: number): Placed => {
    maxDepth = Math.max(maxDepth, depth);
    const hasChildren = node.children.length > 0;
    const collapsed = hasChildren && !isOpen(node.id);

    let x: number;
    if (!hasChildren || collapsed) {
      x = cursor * (NODE_W + GAP_X);
      cursor += 1;
    } else {
      const kids = node.children.map((child) => place(child, depth + 1));
      x = (kids[0].x + kids[kids.length - 1].x) / 2;
      const y = depth * (NODE_H + GAP_Y);
      for (const kid of kids) {
        edges.push({
          from: { x: x + NODE_W / 2, y: y + NODE_H },
          to: { x: kid.x + NODE_W / 2, y: kid.y },
        });
      }
    }

    const placed: Placed = {
      node,
      x,
      y: depth * (NODE_H + GAP_Y),
      depth,
      hasChildren,
      collapsed,
    };
    nodes.push(placed);
    return placed;
  };

  place(root, 0);

  const width = Math.max(cursor * (NODE_W + GAP_X) - GAP_X, NODE_W);
  const height = (maxDepth + 1) * (NODE_H + GAP_Y) - GAP_Y;
  return { nodes, edges, width, height };
}

/**
 * Дерево разбора как настоящий граф: узлы в координатах, связи кривыми.
 * Слева и справа от родителя видно, какой потомок где.
 */
export const SyntaxView: React.FC<SyntaxViewProps> = ({ parser, onSelectLine }) => {
  const [subTab, setSubTab] = useState<'tree' | 'derivation' | 'ti'>('tree');
  const [expandAll, setExpandAll] = useState<boolean | null>(null);
  const [zoom, setZoom] = useState(1);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [derivationWidths, setDerivationWidths] = useState<Record<string, number>>(DERIVATION_WIDTHS);
  const [tiWidths, setTiWidths] = useState<Record<string, number>>(TI_WIDTHS);

  const depth = useMemo(() => {
    const measure = (node: ParseTreeNode): number =>
      node.children.length === 0 ? 0 : 1 + Math.max(...node.children.map(measure));
    return parser.parseTree ? measure(parser.parseTree) : 0;
  }, [parser.parseTree]);

  const isOpen = (id: string): boolean => {
    if (expandAll !== null) return expandAll;
    if (collapsed.has(id)) return false;
    // По умолчанию раскрыты первые уровни, дальше пользователь решает сам.
    return true;
  };

  const graph = useMemo(() => {
    if (!parser.parseTree) return null;
    const result = layout(parser.parseTree, (id) => {
      if (expandAll !== null) return expandAll;
      return !collapsed.has(id);
    });
    return result;
  }, [parser.parseTree, expandAll, collapsed]);

  const toggle = (id: string) => {
    // Ручное действие отменяет глобальный режим: узел переключается независимо.
    setExpandAll(null);
    setCollapsed((prev) => {
      const next = new Set(prev);
      const currentlyOpen = expandAll === null ? !prev.has(id) : expandAll;
      if (currentlyOpen) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const derivationColumns: Array<Column<ParserResult['derivation'][number]>> = [
    { key: 'step', label: '№', width: DERIVATION_WIDTHS.step, minWidth: 44, className: 'mono muted tabular-nums', cell: (row) => row.step },
    { key: 'rule', label: 'Правило', width: DERIVATION_WIDTHS.rule, minWidth: 140, className: 'mono', cell: (row) => row.rule },
    { key: 'form', label: 'Сентенциальная форма', width: DERIVATION_WIDTHS.form, minWidth: 160, className: 'mono muted small wrap-anywhere', cell: (row) => row.sententialForm },
    { key: 'line', label: 'Строка', width: DERIVATION_WIDTHS.line, minWidth: 56, className: 'mono muted tabular-nums col-right', cell: (row) => row.line || '—' },
  ];

  const tiColumns: Array<Column<ParserResult['tiAfterSyntax'][number]>> = [
    { key: 'index', label: '№', width: TI_WIDTHS.index, minWidth: 44, className: 'mono muted tabular-nums', cell: (row) => row.index },
    { key: 'name', label: 'Имя', width: TI_WIDTHS.name, minWidth: 90, className: 'mono strong', cell: (row) => row.name },
    { key: 'declared', label: 'Описаний', width: TI_WIDTHS.declared, minWidth: 70, className: 'mono muted tabular-nums', cell: (row) => row.declarationCount },
    { key: 'type', label: 'Тип', width: TI_WIDTHS.type, minWidth: 60, className: 'mono tone-type', cell: (row) => row.dataType ?? '—' },
    { key: 'redeclared', label: 'Переобъявлен', width: TI_WIDTHS.redeclared, minWidth: 100, className: 'mono muted tabular-nums', cell: (row) => (row.redeclared ? row.redeclarationLines.join(', ') : '—') },
    { key: 'line', label: 'Строка', width: TI_WIDTHS.line, minWidth: 56, className: 'mono muted tabular-nums col-right', cell: (row) => row.firstLine },
  ];

  const expanded = expandAll === true;

  return (
    <div className="subview">
      <div className="subview-toolbar">
        <div className="segmented-tabs" role="tablist" aria-label="Представление синтаксиса">
          <button type="button" role="tab" aria-selected={subTab === 'tree'} className={subTab === 'tree' ? 'is-active' : ''} onClick={() => setSubTab('tree')}>
            Дерево
          </button>
          <button type="button" role="tab" aria-selected={subTab === 'derivation'} className={subTab === 'derivation' ? 'is-active' : ''} onClick={() => setSubTab('derivation')}>
            Вывод {parser.derivation.length}
          </button>
          <button type="button" role="tab" aria-selected={subTab === 'ti'} className={subTab === 'ti' ? 'is-active' : ''} onClick={() => setSubTab('ti')}>
            Таблица TI {parser.tiAfterSyntax.length}
          </button>
        </div>

        {subTab === 'tree' && (
          <div className="tree-tools">
            <span className="tree-depth-badge">глубина <b>{depth}</b></span>
            <button
              type="button"
              className="text-button"
              onClick={() => { setCollapsed(new Set()); setExpandAll(expanded ? null : true); }}
              title="Развернуть все узлы"
            >
              <Maximize2 size={13} />
              Развернуть
            </button>
            <button
              type="button"
              className="text-button"
              onClick={() => { setCollapsed(new Set()); setExpandAll(false); }}
              title="Свернуть до корня"
            >
              <Minimize2 size={13} />
              Свернуть
            </button>
            <div className="tree-zoom">
              <button
                type="button"
                className="icon-button"
                onClick={() => setZoom((z) => Math.max(0.35, +(z - 0.15).toFixed(2)))}
                title="Уменьшить"
                aria-label="Уменьшить масштаб"
              >
                <ZoomOut size={14} />
              </button>
              <span>{Math.round(zoom * 100)}%</span>
              <button
                type="button"
                className="icon-button"
                onClick={() => setZoom((z) => Math.min(2, +(z + 0.15).toFixed(2)))}
                title="Увеличить"
                aria-label="Увеличить масштаб"
              >
                <ZoomIn size={14} />
              </button>
            </div>
          </div>
        )}
      </div>

      {subTab === 'tree' && (
        parser.parseTree && graph ? (
          <div className="graph-canvas">
            <div className="graph-inner" style={{ width: graph.width * zoom, height: graph.height * zoom }}>
              <svg className="graph-wires" width={graph.width * zoom} height={graph.height * zoom} viewBox={`0 0 ${graph.width} ${graph.height}`} aria-hidden="true">
                {graph.edges.map((edge, index) => {
                  const midY = (edge.from.y + edge.to.y) / 2;
                  return (
                    <path
                      key={index}
                      d={`M ${edge.from.x} ${edge.from.y} C ${edge.from.x} ${midY}, ${edge.to.x} ${midY}, ${edge.to.x} ${edge.to.y}`}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.25"
                    />
                  );
                })}
              </svg>

              {graph.nodes.map((item) => (
                <button
                  key={`${item.node.id}-${item.x}-${item.y}`}
                  type="button"
                  className={`graph-node ${item.node.isTerminal ? 'is-terminal' : 'is-rule'} ${item.hasChildren ? 'has-children' : ''} ${item.collapsed ? 'is-collapsed' : ''}`}
                  style={{ left: item.x * zoom, top: item.y * zoom, width: NODE_W * zoom, height: NODE_H * zoom, fontSize: 11.5 * zoom }}
                  onClick={() => {
                    if (item.hasChildren) toggle(item.node.id);
                    else if (item.node.line) onSelectLine?.(item.node.line);
                  }}
                  title={item.node.isTerminal ? `Терминал, строка ${item.node.line ?? '—'}` : 'Правило грамматики — нажмите, чтобы свернуть'}
                >
                  <span className="graph-node-label">{item.node.label}</span>
                  {item.node.isTerminal && item.node.line !== undefined && (
                    <span className="graph-node-line">{item.node.line}</span>
                  )}
                  {item.collapsed && <span className="graph-node-more">+{item.node.children.length}</span>}
                </button>
              ))}
            </div>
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
          onWidthsChange={(key, value) => setDerivationWidths((prev) => ({ ...prev, [key]: value }))}
          empty={<div className="stage-empty"><strong>Вывод пуст</strong></div>}
        />
      )}

      {subTab === 'ti' && (
        <DataTable
          columns={tiColumns}
          rows={parser.tiAfterSyntax}
          rowKey={(row) => row.index}
          widths={tiWidths}
          onWidthsChange={(key, value) => setTiWidths((prev) => ({ ...prev, [key]: value }))}
          empty={<div className="stage-empty"><strong>Таблица пуста</strong></div>}
        />
      )}
    </div>
  );
};
