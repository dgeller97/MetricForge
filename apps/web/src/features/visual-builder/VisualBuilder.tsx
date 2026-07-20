import {
  AlertTriangle,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Database,
  Hash,
  LoaderCircle,
  LayoutDashboard,
  Play,
  Search,
  Sigma,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  compileFilterValueOptionsQuery,
  compileVisualQuery,
  evaluateVisualQuality,
  recommendChart,
  type Aggregation,
  type ChartType,
  type Filter,
} from '@metricforge/analytics-core';
import { analyticsEngine } from '../../lib/duckdb';
import { formatValue, titleCase } from '../../lib/format';
import { useWorkspace } from '../../state/workspace';
import { CalculationInspector } from './CalculationInspector';
import { ChartView } from './ChartView';

const chartTypes: Array<{ value: ChartType; label: string }> = [
  { value: 'bar', label: 'Bar chart' },
  { value: 'line', label: 'Line chart' },
  { value: 'scatter', label: 'Scatter plot' },
  { value: 'kpi', label: 'KPI card' },
  { value: 'table', label: 'Data table' },
];
const aggregations: Array<{ value: Aggregation; label: string }> = [
  { value: 'sum', label: 'Sum' },
  { value: 'avg', label: 'Average' },
  { value: 'min', label: 'Minimum' },
  { value: 'max', label: 'Maximum' },
  { value: 'count', label: 'Count rows' },
  { value: 'countDistinct', label: 'Count distinct' },
];

type FilterValue = string | number | boolean;
type FilterValueOption = { key: string; value: FilterValue };

function filterValueKey(value: FilterValue): string {
  return JSON.stringify([typeof value, value]);
}

export function VisualBuilder({ onOpenDashboard }: { onOpenDashboard: () => void }) {
  const {
    dataset,
    visual,
    execution,
    queryStatus,
    error,
    updateVisual,
    setExecution,
    setQueryStatus,
    editingTileId,
    addVisualToDashboard,
    cancelEditingTile,
  } = useWorkspace();
  const [search, setSearch] = useState('');
  const [filterField, setFilterField] = useState('');
  const [filterValue, setFilterValue] = useState('');
  const [filterValueOptions, setFilterValueOptions] = useState<FilterValueOption[]>([]);
  const [filterValueStatus, setFilterValueStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>(
    'idle',
  );
  const [filterValueError, setFilterValueError] = useState<string | null>(null);
  const fields = useMemo(
    () =>
      dataset?.fields.filter((field) =>
        field.displayName.toLowerCase().includes(search.toLowerCase()),
      ) ?? [],
    [dataset, search],
  );
  useEffect(() => {
    if (!dataset || !filterField) return;
    let cancelled = false;
    const compiled = compileFilterValueOptionsQuery(dataset, filterField);
    void analyticsEngine
      .execute(compiled.sql, compiled.parameters)
      .then((rows) => {
        if (cancelled) return;
        const options = rows.flatMap((row): FilterValueOption[] => {
          const value = row.value;
          return typeof value === 'string' ||
            typeof value === 'number' ||
            typeof value === 'boolean'
            ? [{ key: filterValueKey(value), value }]
            : [];
        });
        setFilterValueOptions(options);
        setFilterValueStatus('ready');
      })
      .catch((lookupError: unknown) => {
        if (cancelled) return;
        setFilterValueStatus('error');
        setFilterValueError(
          lookupError instanceof Error
            ? lookupError.message
            : 'Filter values could not be loaded.',
        );
      });
    return () => {
      cancelled = true;
    };
  }, [dataset, filterField]);
  if (!dataset) return null;
  const activeDataset = dataset;
  const selectedFilterField = activeDataset.fields.find(
    (candidate) => candidate.physicalName === filterField,
  );
  const recommendation = recommendChart(activeDataset, visual);
  function assign(fieldName: string, role: 'dimension' | 'measure') {
    const field = activeDataset.fields.find((candidate) => candidate.physicalName === fieldName);
    if (!field) return;
    if (role === 'dimension')
      updateVisual({
        dimensions: [fieldName],
        title: visual.measures[0]
          ? `${titleCase(visual.measures[0].field)} by ${field.displayName}`
          : visual.title,
        dateGrain: field.role === 'date' ? 'month' : null,
      });
    else
      updateVisual({
        measures: [{ field: fieldName, aggregation: field.defaultAggregation ?? 'sum' }],
        title: visual.dimensions[0]
          ? `${field.displayName} by ${titleCase(visual.dimensions[0])}`
          : field.displayName,
      });
  }
  async function runQuery() {
    setQueryStatus('running');
    try {
      const compiled = compileVisualQuery(visual, activeDataset);
      const started = performance.now();
      const rows = await analyticsEngine.execute(compiled.sql, compiled.parameters);
      setExecution({
        compiled,
        rows,
        durationMs: performance.now() - started,
        executedAt: new Date().toISOString(),
        warnings: evaluateVisualQuality(activeDataset, visual),
      });
    } catch (queryError) {
      setQueryStatus(
        'error',
        queryError instanceof Error ? queryError.message : 'The query failed.',
      );
    }
  }
  function addFilter() {
    if (!filterField || !filterValue) return;
    const selected = filterValueOptions.find((option) => option.key === filterValue);
    if (!selected) return;
    const filter: Filter = {
      field: filterField,
      operator: 'eq',
      value: selected.value,
    };
    updateVisual({ filters: [...visual.filters, filter] });
    setFilterValue('');
  }
  function saveToDashboard() {
    if (!execution) return;
    const tileId = addVisualToDashboard();
    if (tileId) onOpenDashboard();
  }
  return (
    <main className="workspace-content">
      <header className="page-header py-4">
        <div>
          <p className="eyebrow">Visual builder</p>
          <h1>{visual.title}</h1>
          <p>
            {dataset.name} · {dataset.rowCount.toLocaleString()} rows
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className={`status-pill ${queryStatus === 'success' ? 'status-ready' : ''}`}>
            {queryStatus === 'running'
              ? 'Running query'
              : queryStatus === 'success'
                ? 'Query complete'
                : 'Draft'}
          </span>
          <button
            className="btn-primary"
            disabled={queryStatus === 'running'}
            onClick={() => void runQuery()}
            data-testid="run-query"
          >
            {queryStatus === 'running' ? (
              <LoaderCircle className="animate-spin" size={17} />
            ) : (
              <Play size={17} />
            )}{' '}
            Run query
          </button>
          <button
            className="btn-secondary"
            disabled={!execution || queryStatus !== 'success'}
            onClick={saveToDashboard}
            data-testid="add-to-dashboard"
          >
            <LayoutDashboard size={17} />
            {editingTileId ? 'Update dashboard tile' : 'Add to dashboard'}
          </button>
          {editingTileId && (
            <button
              className="text-sm font-semibold text-slate-500 hover:text-ink"
              onClick={() => {
                cancelEditingTile();
                onOpenDashboard();
              }}
            >
              Cancel edit
            </button>
          )}
        </div>
      </header>
      <div className="grid min-h-0 flex-1 grid-cols-[260px_minmax(420px,1fr)_300px] overflow-hidden">
        <aside className="builder-panel border-r">
          <div className="p-4">
            <p className="section-title">Fields</p>
            <label className="search-field mt-3">
              <Search size={15} />
              <input
                aria-label="Search builder fields"
                placeholder="Search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
          </div>
          <div className="min-h-0 flex-1 overflow-auto px-2 pb-4">
            {(['date', 'dimension', 'measure', 'identifier'] as const).map((role) => (
              <section key={role} className="mb-5">
                <h2 className="px-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                  {role}s
                </h2>
                <div className="mt-1">
                  {fields
                    .filter((field) => field.role === role)
                    .map((field) => (
                      <div className="field-row group" key={field.id}>
                        <span className="field-icon">
                          {role === 'date' ? (
                            <CalendarDays size={14} />
                          ) : role === 'measure' ? (
                            <Sigma size={14} />
                          ) : role === 'identifier' ? (
                            <Hash size={14} />
                          ) : (
                            <Database size={14} />
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          <strong className="block truncate">{field.displayName}</strong>
                          <small>{field.semanticType}</small>
                        </span>
                        <div className="hidden gap-1 group-hover:flex group-focus-within:flex">
                          <button
                            className="mini-button"
                            title="Assign as category"
                            aria-label={`Assign ${field.displayName} as category`}
                            onClick={() => assign(field.physicalName, 'dimension')}
                          >
                            X
                          </button>
                          <button
                            className="mini-button"
                            title="Assign as value"
                            aria-label={`Assign ${field.displayName} as value`}
                            onClick={() => assign(field.physicalName, 'measure')}
                          >
                            Y
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              </section>
            ))}
          </div>
        </aside>
        <section className="min-w-0 overflow-auto bg-slate-100/70 p-5">
          <div className="mb-4 flex items-start justify-between gap-4 rounded-xl border border-indigo-100 bg-indigo-50 px-4 py-3 text-sm">
            <div className="flex gap-2">
              <Sparkles className="mt-0.5 text-indigo-600" size={16} />
              <div>
                <strong className="text-indigo-950">
                  {titleCase(recommendation.chartType)} recommended
                </strong>
                <p className="mt-0.5 text-indigo-700">{recommendation.reason}</p>
              </div>
            </div>
            {visual.chartType !== recommendation.chartType && (
              <button
                className="font-semibold text-indigo-700 hover:underline"
                onClick={() => updateVisual({ chartType: recommendation.chartType })}
              >
                Use it
              </button>
            )}
          </div>
          <div className="panel min-h-[520px] p-5">
            {error && (
              <div className="error-banner" role="alert">
                <AlertTriangle size={18} />
                <span>{error}</span>
              </div>
            )}
            {!visual.measures.length ? (
              <EmptyChart />
            ) : queryStatus === 'running' ? (
              <div className="grid min-h-[430px] place-items-center text-center">
                <div>
                  <LoaderCircle className="mx-auto animate-spin text-forge-600" size={32} />
                  <p className="mt-4 font-medium text-ink">Executing validated DuckDB SQL…</p>
                </div>
              </div>
            ) : execution ? (
              execution.rows.length ? (
                <ChartView dataset={dataset} visual={visual} rows={execution.rows} />
              ) : (
                <div className="grid min-h-[430px] place-items-center text-center">
                  <div>
                    <p className="font-semibold text-ink">No results</p>
                    <p className="mt-1 text-sm text-slate-500">
                      Adjust or remove the current filters.
                    </p>
                  </div>
                </div>
              )
            ) : (
              <div className="grid min-h-[430px] place-items-center text-center">
                <div>
                  <BarChart3 className="mx-auto text-slate-300" size={42} />
                  <p className="mt-4 font-semibold text-ink">Ready to query</p>
                  <p className="mt-1 text-sm text-slate-500">
                    Run the query to render real results.
                  </p>
                </div>
              </div>
            )}
          </div>
          {execution && (
            <div className="mt-4 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm text-slate-600">
                <CheckCircle2 className="text-emerald-600" size={17} />
                {execution.rows.length} rows · {execution.durationMs.toFixed(1)} ms
                {execution.warnings.length > 0 && (
                  <span className="ml-2 inline-flex items-center gap-1 font-semibold text-amber-700">
                    <AlertTriangle size={15} /> {execution.warnings.length} warning
                    {execution.warnings.length === 1 ? '' : 's'}
                  </span>
                )}
              </div>
              <CalculationInspector dataset={dataset} visual={visual} execution={execution} />
            </div>
          )}
        </section>
        <aside className="builder-panel border-l">
          <div className="border-b border-slate-200 p-4">
            <p className="section-title">Configuration</p>
          </div>
          <div className="space-y-5 overflow-auto p-4">
            <Control label="Visual title">
              <input
                value={visual.title}
                onChange={(event) =>
                  updateVisual({ title: event.target.value || 'Untitled analysis' })
                }
              />
            </Control>
            <Control label="Chart type">
              <select
                value={visual.chartType}
                onChange={(event) => updateVisual({ chartType: event.target.value as ChartType })}
              >
                {chartTypes.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </Control>
            <Control label="X-axis / category">
              <select
                value={visual.dimensions[0] ?? ''}
                onChange={(event) => {
                  const dimension = dataset.fields.find(
                    (field) => field.physicalName === event.target.value,
                  );
                  const measure = dataset.fields.find(
                    (field) => field.physicalName === visual.measures[0]?.field,
                  );
                  updateVisual({
                    dimensions: dimension ? [dimension.physicalName] : [],
                    dateGrain: dimension?.role === 'date' ? 'month' : null,
                    title:
                      dimension && measure
                        ? `${measure.displayName} by ${dimension.displayName}`
                        : visual.title,
                  });
                }}
              >
                <option value="">None</option>
                {dataset.fields
                  .filter((field) => field.role !== 'measure' && field.role !== 'hidden')
                  .map((field) => (
                    <option key={field.id} value={field.physicalName}>
                      {field.displayName}
                    </option>
                  ))}
              </select>
            </Control>
            <Control label="Y-axis / value">
              <select
                value={visual.measures[0]?.field ?? ''}
                onChange={(event) => {
                  const field = dataset.fields.find(
                    (candidate) => candidate.physicalName === event.target.value,
                  );
                  const dimension = dataset.fields.find(
                    (candidate) => candidate.physicalName === visual.dimensions[0],
                  );
                  updateVisual({
                    measures: field
                      ? [
                          {
                            field: field.physicalName,
                            aggregation: field.defaultAggregation ?? 'sum',
                          },
                        ]
                      : [],
                    title:
                      field && dimension
                        ? `${field.displayName} by ${dimension.displayName}`
                        : (field?.displayName ?? visual.title),
                  });
                }}
              >
                <option value="">Select a measure</option>
                {dataset.fields
                  .filter((field) => field.role === 'measure')
                  .map((field) => (
                    <option key={field.id} value={field.physicalName}>
                      {field.displayName}
                    </option>
                  ))}
              </select>
            </Control>
            {visual.measures[0] && (
              <Control label="Aggregation">
                <select
                  value={visual.measures[0].aggregation}
                  onChange={(event) =>
                    updateVisual({
                      measures: [
                        { ...visual.measures[0]!, aggregation: event.target.value as Aggregation },
                      ],
                    })
                  }
                >
                  {aggregations.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </Control>
            )}
            {visual.dateGrain && (
              <Control label="Date grain">
                <select
                  value={visual.dateGrain}
                  onChange={(event) =>
                    updateVisual({
                      dateGrain: event.target.value as
                        'day' | 'week' | 'month' | 'quarter' | 'year',
                    })
                  }
                >
                  {['day', 'week', 'month', 'quarter', 'year'].map((grain) => (
                    <option key={grain} value={grain}>
                      {titleCase(grain)}
                    </option>
                  ))}
                </select>
              </Control>
            )}
            <div className="grid grid-cols-2 gap-3">
              <Control label="Sort">
                <select
                  value={visual.sort?.direction ?? ''}
                  onChange={(event) =>
                    updateVisual({
                      sort:
                        event.target.value && visual.measures[0]
                          ? {
                              field: visual.measures[0].field,
                              direction: event.target.value as 'asc' | 'desc',
                            }
                          : null,
                    })
                  }
                >
                  <option value="">Default</option>
                  <option value="desc">Descending</option>
                  <option value="asc">Ascending</option>
                </select>
              </Control>
              <Control label="Result limit">
                <input
                  type="number"
                  min={1}
                  max={10000}
                  value={visual.limit}
                  onChange={(event) =>
                    updateVisual({
                      limit: Math.max(1, Math.min(10000, Number(event.target.value))),
                    })
                  }
                />
              </Control>
            </div>
            <div>
              <div className="flex items-center justify-between">
                <p className="control-label">Filters</p>
                <span className="text-xs text-slate-400">{visual.filters.length} active</span>
              </div>
              <div className="mt-2 space-y-2">
                {visual.filters.map((filter, index) => (
                  <div
                    key={`${filter.field}-${index}`}
                    className="flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-2 text-xs"
                  >
                    <span className="min-w-0 flex-1 truncate">
                      {titleCase(filter.field)} {filter.operator}{' '}
                      {'value' in filter ? JSON.stringify(filter.value) : ''}
                    </span>
                    <button
                      aria-label="Remove filter"
                      onClick={() =>
                        updateVisual({
                          filters: visual.filters.filter((_, itemIndex) => itemIndex !== index),
                        })
                      }
                    >
                      <X size={14} />
                    </button>
                  </div>
                ))}
              </div>
              <div className="mt-3 grid gap-2">
                <select
                  aria-label="Filter field"
                  value={filterField}
                  onChange={(event) => {
                    const nextField = event.target.value;
                    setFilterField(nextField);
                    setFilterValue('');
                    setFilterValueOptions([]);
                    setFilterValueStatus(nextField ? 'loading' : 'idle');
                    setFilterValueError(null);
                  }}
                >
                  <option value="">Choose field</option>
                  {dataset.fields.map((field) => (
                    <option key={field.id} value={field.physicalName}>
                      {field.displayName}
                    </option>
                  ))}
                </select>
                <div className="flex gap-2">
                  <select
                    aria-label="Filter equals value"
                    className="min-w-0 flex-1"
                    value={filterValue}
                    onChange={(event) => setFilterValue(event.target.value)}
                    disabled={!filterField || filterValueStatus === 'loading'}
                  >
                    <option value="">
                      {!filterField
                        ? 'Choose field first'
                        : filterValueStatus === 'loading'
                          ? 'Loading values...'
                          : filterValueOptions.length
                            ? 'Choose equals value'
                            : 'No values available'}
                    </option>
                    {filterValueOptions.map((option) => (
                      <option key={option.key} value={option.key}>
                        {formatValue(option.value, selectedFilterField?.semanticType)}
                      </option>
                    ))}
                  </select>
                  <button
                    className="btn-secondary px-3"
                    disabled={!filterField || !filterValue}
                    onClick={addFilter}
                    data-testid="add-filter"
                  >
                    Add
                  </button>
                </div>
                {selectedFilterField && selectedFilterField.distinctCount > 250 && (
                  <p className="text-[11px] leading-4 text-slate-400">
                    Showing the 250 most common values.
                  </p>
                )}
                {filterValueError && (
                  <p className="text-[11px] leading-4 text-red-600" role="alert">
                    {filterValueError}
                  </p>
                )}
              </div>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}

function Control({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="control">
      <span className="control-label">{label}</span>
      {children}
    </label>
  );
}
function EmptyChart() {
  return (
    <div className="grid min-h-[440px] place-items-center rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/70 text-center">
      <div>
        <BarChart3 className="mx-auto text-slate-300" size={46} />
        <h2 className="mt-4 text-lg font-semibold text-ink">Build your first visual</h2>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-500">
          Assign a category to X and a numeric field to Y using the buttons in Fields or the
          configuration panel.
        </p>
      </div>
    </div>
  );
}
