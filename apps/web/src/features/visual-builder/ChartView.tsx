import embed, { type VisualizationSpec } from 'vega-embed';
import { useEffect, useRef } from 'react';
import {
  buildVegaLiteSpec,
  type Dataset,
  type VisualDefinition,
} from '@metricforge/analytics-core';
import { formatValue } from '../../lib/format';

export function ChartView({
  dataset,
  visual,
  rows,
  onMarkSelect,
  selectedMark,
  compact = false,
}: {
  dataset: Dataset;
  visual: VisualDefinition;
  rows: Array<Record<string, unknown>>;
  onMarkSelect?: (field: string, value: string | number | boolean) => void;
  selectedMark?: { field: string; value: string | number | boolean } | null;
  compact?: boolean;
}) {
  const element = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!element.current || ['kpi', 'table'].includes(visual.chartType)) return;
    const spec = buildVegaLiteSpec(visual, dataset);
    const selectedValue = selectedMark?.value;
    const hasSelection = selectedMark?.field === visual.dimensions[0];
    const values = hasSelection
      ? rows.map((row) => ({
          ...row,
          __mf_selected: Object.is(row.dimension_1, selectedValue),
        }))
      : rows;
    const executableSpec = {
      ...spec,
      height: compact ? 'container' : spec.height,
      ...(compact
        ? { autosize: { type: 'fit', contains: 'padding', resize: true } }
        : {}),
      data: { values },
      encoding: hasSelection
        ? {
            ...(spec.encoding as Record<string, unknown>),
            opacity: {
              field: '__mf_selected',
              type: 'nominal',
              scale: { domain: [true, false], range: [1, 0.3] },
              legend: null,
            },
          }
        : spec.encoding,
    } as VisualizationSpec;
    type ClickHandler = (
      event: unknown,
      item: { datum?: Record<string, unknown> } | null,
    ) => void;
    let view:
      | {
          finalize: () => void;
          addEventListener: (type: string, handler: ClickHandler) => void;
          removeEventListener: (type: string, handler: ClickHandler) => void;
          resize: () => void;
          runAsync: () => Promise<unknown>;
        }
      | undefined;
    let resizeObserver: ResizeObserver | undefined;
    const clickHandler: ClickHandler = (_event, item) => {
      const field = visual.dimensions[0];
      const value = item?.datum?.dimension_1;
      if (
        !field ||
        !onMarkSelect ||
        !['string', 'number', 'boolean'].includes(typeof value)
      )
        return;
      onMarkSelect(field, value as string | number | boolean);
    };
    void embed(element.current, executableSpec, {
      actions: false,
      renderer: 'canvas',
      tooltip: true,
    })
      .then((result) => {
        view = result.view as typeof view;
        if (onMarkSelect) view?.addEventListener('click', clickHandler);
        if (compact && element.current) {
          resizeObserver = new ResizeObserver(() => {
            view?.resize();
            void view?.runAsync();
          });
          resizeObserver.observe(element.current);
        }
      })
      .catch((error: unknown) => {
        if (element.current)
          element.current.textContent =
            error instanceof Error ? error.message : 'Chart could not render.';
      });
    return () => {
      resizeObserver?.disconnect();
      if (onMarkSelect) view?.removeEventListener('click', clickHandler);
      view?.finalize();
    };
  }, [compact, dataset, onMarkSelect, rows, selectedMark, visual]);
  if (visual.chartType === 'kpi') {
    const measure = visual.measures[0];
    const field = dataset.fields.find((candidate) => candidate.physicalName === measure?.field);
    return (
      <div className={`grid place-items-center ${compact ? 'h-full min-h-0' : 'min-h-[380px]'}`}>
        <div className="text-center">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-500">
            {visual.title}
          </p>
          <strong className="mt-4 block text-6xl font-semibold tracking-tight text-ink">
            {formatValue(rows[0]?.measure_1, field?.semanticType)}
          </strong>
          <p className="mt-3 text-sm text-slate-500">
            {measure?.aggregation} of {field?.displayName}
          </p>
        </div>
      </div>
    );
  }
  if (visual.chartType === 'table') return <ResultTable rows={rows} />;
  return (
    <div
      ref={element}
      className={`chart-host w-full ${compact ? 'h-full min-h-0' : 'min-h-[420px]'} ${onMarkSelect ? 'cursor-pointer' : ''}`}
      role="img"
      aria-label={`${visual.title} ${visual.chartType} chart`}
    />
  );
}

export function ResultTable({ rows }: { rows: Array<Record<string, unknown>> }) {
  const columns = Object.keys(rows[0] ?? {});
  return (
    <div className="max-h-[460px] overflow-auto">
      <table className="data-table w-full">
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column}>{column.replaceAll('_', ' ')}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index}>
              {columns.map((column) => (
                <td key={column}>{formatValue(row[column])}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
