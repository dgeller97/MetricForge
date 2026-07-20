import * as Dialog from '@radix-ui/react-dialog';
import { Check, Clipboard, Download, FileSearch, X } from 'lucide-react';
import { useState } from 'react';
import type { Dataset, VisualDefinition } from '@metricforge/analytics-core';
import { downloadCsv } from '../../lib/csv';
import type { QueryExecution } from '../../state/workspace';
import { ResultTable } from './ChartView';

export function CalculationInspector({
  dataset,
  visual,
  execution,
  compact = false,
}: {
  dataset: Dataset;
  visual: VisualDefinition;
  execution: QueryExecution;
  compact?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const [showData, setShowData] = useState(false);
  async function copySql() {
    await navigator.clipboard.writeText(execution.compiled.displaySql);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>
        <button
          className={compact ? 'inline-flex items-center gap-1 font-semibold text-forge-700 hover:underline' : 'btn-secondary'}
          data-testid="open-inspector"
        >
          <FileSearch size={compact ? 14 : 17} /> {compact ? 'Inspect' : 'How was this calculated?'}
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dialog-content" aria-describedby="calculation-description">
          <div className="sticky top-0 z-10 flex items-start justify-between border-b border-slate-200 bg-white px-7 py-5">
            <div>
              <p className="eyebrow">Calculation inspector</p>
              <Dialog.Title className="mt-1 text-2xl font-semibold text-ink">
                {visual.title}
              </Dialog.Title>
              <Dialog.Description
                id="calculation-description"
                className="mt-1 text-sm text-slate-500"
              >
                DuckDB SQL provenance and execution evidence
              </Dialog.Description>
            </div>
            <Dialog.Close className="icon-button" aria-label="Close calculation inspector">
              <X size={19} />
            </Dialog.Close>
          </div>
          <div className="space-y-7 p-7">
            <section className="inspector-grid">
              <Fact label="Dataset" value={dataset.name} />
              <Fact
                label="Dataset fingerprint"
                value={`${dataset.fileFingerprint.slice(0, 20)}…`}
              />
              <Fact
                label="Aggregation"
                value={visual.measures.map((item) => item.aggregation).join(', ')}
              />
              <Fact label="Grouping" value={visual.dimensions.join(', ') || 'None'} />
              <Fact
                label="Calendar"
                value={visual.dateGrain ? `Gregorian · ${visual.dateGrain}` : 'No date grouping'}
              />
              <Fact
                label="Filters"
                value={visual.filters.length ? `${visual.filters.length} active` : 'None'}
              />
              <Fact label="Rows available" value={dataset.rowCount.toLocaleString()} />
              <Fact label="Rows returned" value={execution.rows.length.toLocaleString()} />
              <Fact label="Query duration" value={`${execution.durationMs.toFixed(1)} ms`} />
              <Fact label="Executed" value={new Date(execution.executedAt).toLocaleString()} />
            </section>
            <section>
              <h3 className="section-title">Plain-language explanation</h3>
              <p className="mt-3 rounded-xl border border-teal-100 bg-forge-50 p-4 text-sm leading-6 text-slate-700">
                {execution.compiled.explanationSteps.join('. ')}.
              </p>
            </section>
            <section>
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="section-title">Generated query</h3>
                  <p className="mt-1 text-xs text-slate-500">
                    DuckDB SQL dialect · values are bound separately
                  </p>
                </div>
                <button className="btn-secondary px-3 py-2 text-xs" onClick={() => void copySql()}>
                  {copied ? <Check size={15} /> : <Clipboard size={15} />}
                  {copied ? 'Copied' : 'Copy SQL'}
                </button>
              </div>
              <pre className="sql-block" data-testid="generated-sql">
                <code>{execution.compiled.displaySql}</code>
              </pre>
            </section>
            <section className="grid gap-5 md:grid-cols-2">
              <div>
                <h3 className="section-title">Bound parameters</h3>
                <pre
                  className="mt-3 min-h-24 rounded-xl bg-slate-100 p-4 text-xs text-slate-700"
                  data-testid="bound-parameters"
                >
                  {JSON.stringify(execution.compiled.parameters, null, 2)}
                </pre>
              </div>
              <div>
                <h3 className="section-title">Source fields</h3>
                <div className="mt-3 flex flex-wrap gap-2">
                  {execution.compiled.requiredSourceFields.map((field) => (
                    <span key={field} className="status-pill">
                      {field}
                    </span>
                  ))}
                </div>
              </div>
            </section>
            {execution.warnings.length > 0 && (
              <section>
                <h3 className="section-title">Active quality warnings</h3>
                <div className="mt-3 space-y-3">
                  {execution.warnings.map((warning) => (
                    <div key={warning.ruleId} className="warning-card">
                      <strong>{warning.title}</strong>
                      <p>{warning.explanation}</p>
                      <small>
                        {warning.evidence} · {warning.suggestedCorrection}
                      </small>
                    </div>
                  ))}
                </div>
              </section>
            )}
            <section>
              <div className="flex items-center justify-between">
                <button
                  className="text-sm font-semibold text-forge-700 hover:underline"
                  onClick={() => setShowData((value) => !value)}
                >
                  {showData ? 'Hide' : 'View'} underlying result data
                </button>
                <button
                  className="btn-secondary px-3 py-2 text-xs"
                  onClick={() => downloadCsv(execution.rows, visual.title)}
                >
                  <Download size={15} /> Download result CSV
                </button>
              </div>
              {showData && (
                <div className="mt-4 overflow-hidden rounded-xl border border-slate-200">
                  <ResultTable rows={execution.rows} />
                </div>
              )}
            </section>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd title={value}>{value}</dd>
    </div>
  );
}
