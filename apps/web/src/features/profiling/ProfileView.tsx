import { AlertTriangle, CalendarDays, Fingerprint, Hash, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { profileFlags, type Dataset } from '@metricforge/analytics-core';
import { formatValue } from '../../lib/format';
import { useWorkspace } from '../../state/workspace';

export function ProfileView() {
  const { dataset, preview, updateField } = useWorkspace();
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const fields = useMemo(
    () =>
      dataset?.fields.filter((field) =>
        `${field.displayName} ${field.physicalDataType}`
          .toLowerCase()
          .includes(search.toLowerCase()),
      ) ?? [],
    [dataset, search],
  );
  if (!dataset) return null;
  const active = dataset.fields.find((field) => field.physicalName === selected) ?? fields[0];
  return (
    <main className="workspace-content">
      <header className="page-header">
        <div>
          <p className="eyebrow">Dataset profile</p>
          <h1>{dataset.name}</h1>
          <p>{dataset.fileFingerprint.slice(0, 16)}… · profiled without sampling</p>
        </div>
        <div className="flex gap-3">
          <Stat label="Rows" value={dataset.rowCount.toLocaleString()} />
          <Stat label="Fields" value={String(dataset.columnCount)} />
          <Stat
            label="Null cells"
            value={dataset.fields.reduce((sum, field) => sum + field.nullCount, 0).toLocaleString()}
          />
        </div>
      </header>
      <div className="grid min-h-0 flex-1 grid-cols-[300px_minmax(0,1fr)] gap-5 p-5">
        <section className="panel flex min-h-0 flex-col">
          <div className="border-b border-slate-200 p-4">
            <label className="search-field">
              <Search size={16} />
              <input
                aria-label="Search fields"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search fields"
              />
            </label>
          </div>
          <div className="overflow-auto p-2">
            {fields.map((field) => {
              const flags = profileFlags(field, dataset.rowCount);
              return (
                <button
                  key={field.id}
                  onClick={() => setSelected(field.physicalName)}
                  className={`field-row w-full ${active?.id === field.id ? 'field-row-active' : ''}`}
                >
                  <span className="field-icon">
                    {field.role === 'date' ? (
                      <CalendarDays size={15} />
                    ) : field.role === 'identifier' ? (
                      <Fingerprint size={15} />
                    ) : (
                      <Hash size={15} />
                    )}
                  </span>
                  <span className="min-w-0 flex-1 text-left">
                    <strong className="block truncate">{field.displayName}</strong>
                    <small>
                      {field.physicalDataType} · {field.role}
                    </small>
                  </span>
                  {(flags.hasHighNullRate || flags.isConstant || flags.isHighCardinality) && (
                    <AlertTriangle
                      className="text-amber-500"
                      size={15}
                      aria-label="Profile warning"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </section>
        <div className="min-w-0 space-y-5 overflow-auto pb-8">
          {active && (
            <section className="panel p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="eyebrow">Field profile</p>
                  <h2 className="mt-1 text-xl font-semibold text-ink">{active.displayName}</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {active.physicalName} · {active.physicalDataType}
                  </p>
                </div>
                <div className="flex gap-2">
                  <label>
                    <span className="sr-only">Field role</span>
                    <select
                      className="compact-select"
                      value={active.role}
                      onChange={(event) =>
                        updateField(active.physicalName, {
                          role: event.target.value as typeof active.role,
                        })
                      }
                    >
                      {['dimension', 'measure', 'identifier', 'date', 'hidden'].map((role) => (
                        <option key={role}>{role}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span className="sr-only">Semantic type</span>
                    <select
                      className="compact-select"
                      value={active.semanticType}
                      onChange={(event) =>
                        updateField(active.physicalName, {
                          semanticType: event.target.value as typeof active.semanticType,
                        })
                      }
                    >
                      {[
                        'text',
                        'number',
                        'currency',
                        'percentage',
                        'date',
                        'datetime',
                        'boolean',
                        'duration',
                        'count',
                      ].map((type) => (
                        <option key={type}>{type}</option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>
              <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Metric label="Distinct" value={active.distinctCount.toLocaleString()} />
                <Metric
                  label="Nulls"
                  value={`${active.nullCount.toLocaleString()} (${(active.nullPercentage * 100).toFixed(1)}%)`}
                />
                <Metric label="Minimum" value={formatValue(active.minimum, active.semanticType)} />
                <Metric label="Maximum" value={formatValue(active.maximum, active.semanticType)} />
                {active.average != null && (
                  <Metric
                    label="Average"
                    value={formatValue(active.average, active.semanticType)}
                  />
                )}
                {active.standardDeviation != null && (
                  <Metric label="Std. deviation" value={formatValue(active.standardDeviation)} />
                )}
              </div>
              {active.topValues.length > 0 && (
                <div className="mt-7">
                  <h3 className="section-title">Most frequent values</h3>
                  <div className="mt-3 space-y-2">
                    {active.topValues.map((item) => (
                      <div key={item.value} className="flex items-center gap-3 text-sm">
                        <span className="w-40 truncate text-slate-700">{item.value}</span>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-forge-500"
                            style={{
                              width: `${Math.max(4, (item.count / active.topValues[0]!.count) * 100)}%`,
                            }}
                          />
                        </div>
                        <span className="w-16 text-right tabular-nums text-slate-500">
                          {item.count.toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}
          <PreviewTable rows={preview} dataset={dataset} />
        </div>
      </div>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-24 rounded-xl border border-slate-200 bg-white px-4 py-3">
      <span className="block text-xs text-slate-500">{label}</span>
      <strong className="mt-1 block text-lg text-ink">{value}</strong>
    </div>
  );
}
function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-slate-50 p-4">
      <span className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</span>
      <strong className="mt-2 block truncate text-base text-ink" title={value}>
        {value}
      </strong>
    </div>
  );
}
function PreviewTable({
  rows,
  dataset,
}: {
  rows: Array<Record<string, unknown>>;
  dataset: Dataset;
}) {
  const columns = Object.keys(rows[0] ?? {});
  return (
    <section className="panel overflow-hidden">
      <div className="border-b border-slate-200 p-5">
        <h2 className="text-lg font-semibold text-ink">Data preview</h2>
        <p className="text-sm text-slate-500">First {rows.length} rows</p>
      </div>
      <div className="max-h-96 overflow-auto">
        <table className="data-table">
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column}>{column}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={index}>
                {columns.map((column) => (
                  <td key={column}>
                    {formatValue(
                      row[column],
                      dataset.fields.find((field) => field.physicalName === column)?.semanticType,
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
