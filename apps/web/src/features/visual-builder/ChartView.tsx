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
}: {
  dataset: Dataset;
  visual: VisualDefinition;
  rows: Array<Record<string, unknown>>;
}) {
  const element = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!element.current || ['kpi', 'table'].includes(visual.chartType)) return;
    const spec = buildVegaLiteSpec(visual, dataset);
    const executableSpec = { ...spec, data: { values: rows } } as VisualizationSpec;
    let view: { finalize: () => void } | undefined;
    void embed(element.current, executableSpec, {
      actions: false,
      renderer: 'canvas',
      tooltip: true,
    })
      .then((result) => {
        view = result.view;
      })
      .catch((error: unknown) => {
        if (element.current)
          element.current.textContent =
            error instanceof Error ? error.message : 'Chart could not render.';
      });
    return () => view?.finalize();
  }, [dataset, rows, visual]);
  if (visual.chartType === 'kpi') {
    const measure = visual.measures[0];
    const field = dataset.fields.find((candidate) => candidate.physicalName === measure?.field);
    return (
      <div className="grid min-h-[380px] place-items-center">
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
      className="chart-host min-h-[420px] w-full"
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
