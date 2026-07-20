import { Database, FileUp, FlaskConical, LoaderCircle } from 'lucide-react';
import { useRef } from 'react';
import { analyticsEngine } from '../../lib/duckdb';
import { useWorkspace } from '../../state/workspace';

export function DatasetLoader() {
  const inputRef = useRef<HTMLInputElement>(null);
  const { sourceStatus, pendingDashboard, setDataset, setSourceStatus } = useWorkspace();

  async function loadSample() {
    setSourceStatus('loading');
    try {
      const result = await analyticsEngine.loadSample();
      setDataset(result.dataset, result.preview);
    } catch (error) {
      setSourceStatus(
        'error',
        error instanceof Error ? error.message : 'Could not load sample data.',
      );
    }
  }

  async function loadFile(file: File) {
    const extension = file.name.split('.').pop()?.toLowerCase();
    if (extension !== 'csv' && extension !== 'parquet') {
      setSourceStatus('error', 'Choose a .csv or .parquet file.');
      return;
    }
    setSourceStatus('loading');
    try {
      const result = await analyticsEngine.loadBytes(
        new Uint8Array(await file.arrayBuffer()),
        file.name,
        extension,
      );
      setDataset(result.dataset, result.preview);
    } catch (error) {
      setSourceStatus(
        'error',
        error instanceof Error ? error.message : 'Could not load this file.',
      );
    } finally {
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  const loading = sourceStatus === 'loading';
  return (
    <section className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-6xl place-items-center px-6 py-12">
      <div className="w-full overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-panel">
        <div className="grid lg:grid-cols-[1.1fr_0.9fr]">
          <div className="bg-ink p-10 text-white lg:p-14">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-teal-200">
              <FlaskConical size={14} /> Local analytics laboratory
            </div>
            <h1 className="mt-7 max-w-lg text-4xl font-semibold leading-tight lg:text-5xl">
              Build dashboards you can explain and trust.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-slate-300">
              Profile real files, compile validated DuckDB SQL, and trace every chart back to its
              source fields—all without uploading your data.
            </p>
            <div className="mt-10 grid grid-cols-3 gap-3 text-sm">
              {['Browser-local', 'SQL-backed', 'Quality-aware'].map((item) => (
                <div
                  key={item}
                  className="rounded-xl border border-white/10 bg-white/5 px-3 py-4 text-center text-slate-200"
                >
                  {item}
                </div>
              ))}
            </div>
          </div>
          <div className="flex flex-col justify-center p-10 lg:p-14">
            <p className="eyebrow">Start a workspace</p>
            <h2 className="mt-2 text-2xl font-semibold text-ink">Choose a data source</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              The sample includes 10,000+ order lines and intentional analytical traps.
            </p>
            {pendingDashboard && (
              <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-800">
                <strong className="block">Source file must be reloaded</strong>
                {pendingDashboard.name} expects {pendingDashboard.datasetName}. Choose the matching
                file; MetricForge will verify its fingerprint before restoring the dashboard.
              </div>
            )}
            <button
              className="btn-primary mt-8 w-full justify-center py-3"
              disabled={loading}
              onClick={() => void loadSample()}
              data-testid="load-sample"
            >
              {loading ? (
                <LoaderCircle className="animate-spin" size={18} />
              ) : (
                <Database size={18} />
              )}{' '}
              Load e-commerce sample
            </button>
            <div className="my-5 flex items-center gap-3 text-xs uppercase tracking-widest text-slate-400">
              <span className="h-px flex-1 bg-slate-200" />
              or
              <span className="h-px flex-1 bg-slate-200" />
            </div>
            <input
              ref={inputRef}
              className="sr-only"
              type="file"
              accept=".csv,.parquet,text/csv,application/vnd.apache.parquet"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void loadFile(file);
              }}
            />
            <button
              className="btn-secondary w-full justify-center py-3"
              disabled={loading}
              onClick={() => inputRef.current?.click()}
            >
              <FileUp size={18} /> Upload CSV or Parquet
            </button>
            <p className="mt-4 flex items-center justify-center gap-2 text-xs text-slate-500">
              <span className="h-2 w-2 rounded-full bg-emerald-500" /> Files stay in this browser
              session
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
