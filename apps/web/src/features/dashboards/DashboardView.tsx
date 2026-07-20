import * as Dialog from '@radix-ui/react-dialog';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  Edit3,
  Expand,
  FileUp,
  GripHorizontal,
  LayoutDashboard,
  LoaderCircle,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import GridLayout, {
  useContainerWidth,
  verticalCompactor,
  type Layout,
} from 'react-grid-layout';
import {
  applyDashboardFilters,
  compileVisualQuery,
  evaluateVisualQuality,
  parseDashboardJson,
  serializeDashboard,
  type DashboardLayoutItem,
  type DashboardTile,
  type TextDashboardTile,
  type VisualDashboardTile,
} from '@metricforge/analytics-core';
import {
  deleteDashboard as deletePersistedDashboard,
  saveDashboard,
} from '../../lib/dashboard-persistence';
import { analyticsEngine } from '../../lib/duckdb';
import { titleCase } from '../../lib/format';
import { useWorkspace } from '../../state/workspace';
import { CalculationInspector } from '../visual-builder/CalculationInspector';
import { ChartView } from '../visual-builder/ChartView';

export function DashboardView({ onEditVisual }: { onEditVisual: () => void }) {
  const {
    dataset,
    dashboard,
    savedDashboard,
    dashboardDirty,
    dashboardError,
    setDashboard,
    setDashboardError,
    addTextTile,
    updateTextTile,
    duplicateTile,
    renameTile,
    deleteTile,
    updateDashboardLayout,
    beginEditingTile,
    markDashboardSaved,
    restoreSavedDashboard,
    clearDashboard,
  } = useWorkspace();
  const [presentation, setPresentation] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);
  const { width: gridWidth, containerRef: gridContainerRef, mounted: gridMounted } =
    useContainerWidth();

  if (!dataset) return null;
  const activeDataset = dataset;

  async function persist() {
    if (!dashboard) return;
    setSaving(true);
    setDashboardError(null);
    try {
      const persisted = await saveDashboard(dashboard);
      markDashboardSaved(persisted);
      setSavedFlash(true);
      window.setTimeout(() => setSavedFlash(false), 1_600);
    } catch (error) {
      setDashboardError(
        error instanceof Error ? error.message : 'The dashboard could not be saved.',
      );
    } finally {
      setSaving(false);
    }
  }

  function exportJson() {
    if (!dashboard) return;
    const blob = new Blob([serializeDashboard(dashboard)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${dashboard.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'dashboard'}.metricforge.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function importJson(file: File) {
    setDashboardError(null);
    try {
      const imported = parseDashboardJson(await file.text());
      if (imported.datasetFingerprint !== activeDataset.fileFingerprint) {
        throw new Error(
          `This dashboard expects ${imported.datasetName}. Load the matching source file before importing it.`,
        );
      }
      setDashboard(
        {
          ...imported,
          datasetId: activeDataset.id,
          datasetName: activeDataset.name,
          updatedAt: new Date().toISOString(),
        },
        false,
      );
    } catch (error) {
      setDashboardError(
        error instanceof Error ? error.message : 'The dashboard JSON could not be imported.',
      );
    } finally {
      if (importRef.current) importRef.current.value = '';
    }
  }

  async function removeDashboard() {
    if (!dashboard) return;
    try {
      await deletePersistedDashboard(dashboard.id);
      clearDashboard();
    } catch (error) {
      setDashboardError(
        error instanceof Error ? error.message : 'The saved dashboard could not be deleted.',
      );
    }
  }

  const content = (
    <main
      className={
        presentation
          ? 'fixed inset-0 z-30 flex min-w-[900px] flex-col overflow-hidden bg-slate-100'
          : 'workspace-content'
      }
      data-testid="dashboard-view"
    >
      <header className="page-header gap-5 py-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <p className="eyebrow">Dashboard canvas</p>
            {dashboardDirty && dashboard && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-700">
                Unsaved
              </span>
            )}
          </div>
          <h1>{dashboard?.name ?? 'Create your dashboard'}</h1>
          <p>
            {activeDataset.name} · {dashboard?.tiles.length ?? 0} tiles · browser-local
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {dashboard && !presentation && (
            <>
              <TextTileDialog onSave={(title, body) => addTextTile(title, body)} />
              <input
                ref={importRef}
                className="sr-only"
                type="file"
                accept="application/json,.json"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void importJson(file);
                }}
              />
              <button className="btn-secondary px-3" onClick={() => importRef.current?.click()}>
                <FileUp size={16} /> Import
              </button>
              <button className="btn-secondary px-3" onClick={exportJson}>
                <Download size={16} /> Export
              </button>
              <button
                className="btn-secondary px-3"
                disabled={!savedDashboard || !dashboardDirty}
                onClick={restoreSavedDashboard}
              >
                <RotateCcw size={16} /> Restore
              </button>
              <button
                className="btn-primary px-3"
                disabled={saving || !dashboardDirty}
                onClick={() => void persist()}
                data-testid="save-dashboard"
              >
                {saving ? (
                  <LoaderCircle className="animate-spin" size={16} />
                ) : savedFlash ? (
                  <Check size={16} />
                ) : (
                  <Save size={16} />
                )}
                {savedFlash ? 'Saved' : 'Save'}
              </button>
            </>
          )}
          {dashboard && (
            <button
              className="btn-secondary px-3"
              onClick={() => setPresentation((value) => !value)}
            >
              {presentation ? <X size={16} /> : <Expand size={16} />}
              {presentation ? 'Exit presentation' : 'Present'}
            </button>
          )}
        </div>
      </header>

      <section className="min-h-0 flex-1 overflow-auto p-5">
        {dashboardError && (
          <div className="error-banner" role="alert">
            <AlertTriangle size={18} /> {dashboardError}
          </div>
        )}
        {!dashboard ? (
          <div className="grid min-h-[560px] place-items-center rounded-2xl border-2 border-dashed border-slate-300 bg-white/70 text-center">
            <div className="max-w-md px-8">
              <LayoutDashboard className="mx-auto text-slate-300" size={48} />
              <h2 className="mt-5 text-xl font-semibold text-ink">Your canvas is ready</h2>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                Run a completed visualization in Build, then choose Add to dashboard. The first
                visual creates a dashboard for this dataset.
              </p>
            </div>
          </div>
        ) : (
          <>
            <InteractionBar />
            {!presentation && dashboard.tiles.length > 0 && (
              <div
                className="mb-3 flex items-center gap-2 text-xs font-medium text-slate-500"
                data-testid="layout-help"
              >
                <GripHorizontal size={15} /> Drag a tile header to move it. Resize from the
                lower-right corner. Tiles snap to the 12-column grid.
              </div>
            )}
            {dashboard.tiles.length === 0 ? (
              <div className="grid min-h-[500px] place-items-center rounded-2xl border-2 border-dashed border-slate-300 bg-white/70 text-center">
                <div>
                  <LayoutDashboard className="mx-auto text-slate-300" size={44} />
                  <h2 className="mt-4 text-lg font-semibold text-ink">No tiles yet</h2>
                  <p className="mt-2 text-sm text-slate-500">Add a completed visual from Build.</p>
                </div>
              </div>
            ) : (
              <div ref={gridContainerRef} className="w-full">
                {gridMounted && (
                  <GridLayout
                    className="dashboard-grid"
                    width={gridWidth}
                    gridConfig={{
                      cols: 12,
                      rowHeight: 62,
                      margin: [16, 16],
                      containerPadding: [0, 0],
                    }}
                    layout={dashboard.layout as Layout}
                    dragConfig={{
                      enabled: !presentation,
                      handle: '.dashboard-drag-handle',
                    }}
                    resizeConfig={{ enabled: !presentation, handles: ['se'] }}
                    compactor={verticalCompactor}
                    onLayoutChange={(next) => {
                      const layout: DashboardLayoutItem[] = next.map(
                        ({ i, x, y, w, h, minW, minH, maxW, maxH }) => ({
                          i,
                          x,
                          y,
                          w,
                          h,
                          ...(minW === undefined ? {} : { minW }),
                          ...(minH === undefined ? {} : { minH }),
                          ...(maxW === undefined ? {} : { maxW }),
                          ...(maxH === undefined ? {} : { maxH }),
                        }),
                      );
                      if (JSON.stringify(layout) !== JSON.stringify(dashboard.layout))
                        updateDashboardLayout(layout);
                    }}
                  >
                    {dashboard.tiles.map((tile) => (
                      <div
                        key={tile.id}
                        data-testid={`dashboard-tile-${tile.type}`}
                        data-tile-id={tile.id}
                      >
                        <DashboardTileView
                          tile={tile}
                          presentation={presentation}
                          onEdit={() => {
                            beginEditingTile(tile.id);
                            onEditVisual();
                          }}
                          onDuplicate={() => duplicateTile(tile.id)}
                          onRename={(title) => renameTile(tile.id, title)}
                          onUpdateText={(title, body) => updateTextTile(tile.id, title, body)}
                          onDelete={() => deleteTile(tile.id)}
                        />
                      </div>
                    ))}
                  </GridLayout>
                )}
              </div>
            )}
            {!presentation && (
              <div className="mt-5 flex justify-end">
                <DeleteDashboardDialog onConfirm={() => void removeDashboard()} />
              </div>
            )}
          </>
        )}
      </section>
    </main>
  );

  return content;
}

function InteractionBar() {
  const { dataset, dashboard, removeInteraction, resetInteractions } = useWorkspace();
  if (!dataset || !dashboard || dashboard.interactionFilters.length === 0) return null;
  return (
    <div
      className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3"
      data-testid="interaction-filters"
    >
      <span className="mr-1 text-xs font-bold uppercase tracking-wide text-teal-800">
        Cross-filters
      </span>
      {dashboard.interactionFilters.map((filter) => {
        const field = dataset.fields.find((candidate) => candidate.physicalName === filter.field);
        return (
          <span
            key={filter.id}
            className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-white px-3 py-1 text-xs font-semibold text-teal-800"
          >
            {field?.displayName ?? titleCase(filter.field)} = {String(filter.value)}
            <button
              className="rounded-full p-0.5 hover:bg-teal-100"
              aria-label={`Remove ${field?.displayName ?? filter.field} filter`}
              onClick={() => removeInteraction(filter.id)}
            >
              <X size={12} />
            </button>
          </span>
        );
      })}
      <button
        className="ml-auto text-xs font-bold text-teal-800 hover:underline"
        onClick={resetInteractions}
        data-testid="reset-interactions"
      >
        Reset interactions
      </button>
    </div>
  );
}

function DashboardTileView({
  tile,
  presentation,
  onEdit,
  onDuplicate,
  onRename,
  onUpdateText,
  onDelete,
}: {
  tile: DashboardTile;
  presentation: boolean;
  onEdit: () => void;
  onDuplicate: () => void;
  onRename: (title: string) => void;
  onUpdateText: (title: string, body: string) => void;
  onDelete: () => void;
}) {
  const title = tile.type === 'visual' ? tile.visual.title : tile.title;
  return (
    <article className="dashboard-tile flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-panel">
      <div className="flex shrink-0 items-center gap-2 border-b border-slate-100 px-2 py-2">
        <div
          className={`dashboard-drag-handle flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-1 ${presentation ? '' : 'cursor-grab hover:bg-slate-50 active:cursor-grabbing'}`}
          title={presentation ? title : `Drag ${title} to move it on the dashboard grid`}
          data-testid="dashboard-drag-handle"
        >
          {!presentation && <GripHorizontal className="shrink-0 text-forge-600" size={17} />}
          <h2 className="min-w-0 flex-1 truncate text-sm font-semibold text-ink" title={title}>
            {title}
          </h2>
        </div>
        {!presentation && (
          <div className="dashboard-tile-actions flex items-center gap-0.5">
            {tile.type === 'visual' ? (
              <button className="icon-button h-8 w-8" aria-label={`Edit ${title}`} onClick={onEdit}>
                <Edit3 size={15} />
              </button>
            ) : (
              <TextTileDialog tile={tile} onSave={onUpdateText} />
            )}
            <RenameTileDialog title={title} onSave={onRename} />
            <button
              className="icon-button h-8 w-8"
              aria-label={`Duplicate ${title}`}
              onClick={onDuplicate}
            >
              <Copy size={15} />
            </button>
            <button
              className="icon-button h-8 w-8 hover:bg-red-50 hover:text-red-700"
              aria-label={`Delete ${title}`}
              onClick={onDelete}
            >
              <Trash2 size={15} />
            </button>
          </div>
        )}
      </div>
      {tile.type === 'visual' ? (
        <DashboardVisualTile tile={tile} />
      ) : (
        <div className="min-h-0 flex-1 overflow-auto p-5">
          <p className="whitespace-pre-wrap text-sm leading-6 text-slate-600">{tile.body}</p>
        </div>
      )}
    </article>
  );
}

function DashboardVisualTile({ tile }: { tile: VisualDashboardTile }) {
  const {
    dataset,
    dashboard,
    tileExecutions,
    setTileExecution,
    toggleInteraction,
  } = useWorkspace();
  const [status, setStatus] = useState<'running' | 'success' | 'error'>('running');
  const [error, setError] = useState<string | null>(null);
  const globalFilters = dashboard?.globalFilters;
  const interactionFilters = dashboard?.interactionFilters;
  const effectiveVisual = useMemo(() => {
    if (!dataset || !globalFilters || !interactionFilters) return tile.visual;
    return applyDashboardFilters(
      tile.visual,
      tile.id,
      dataset,
      globalFilters,
      interactionFilters,
    );
  }, [dataset, globalFilters, interactionFilters, tile.id, tile.visual]);
  const execution = tileExecutions[tile.id];
  const selectedMark = dashboard?.interactionFilters.find(
    (filter) =>
      filter.sourceVisualId === tile.id && filter.field === tile.visual.dimensions[0],
  );

  useEffect(() => {
    if (!dataset) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setStatus('running');
      setError(null);
      const compiled = compileVisualQuery(effectiveVisual, dataset);
      const started = performance.now();
      void analyticsEngine
        .execute(compiled.sql, compiled.parameters)
        .then((rows) => {
          if (cancelled) return;
          setTileExecution(tile.id, {
            compiled,
            rows,
            durationMs: performance.now() - started,
            executedAt: new Date().toISOString(),
            warnings: evaluateVisualQuality(dataset, effectiveVisual),
          });
          setStatus('success');
        })
        .catch((queryError: unknown) => {
          if (cancelled) return;
          setStatus('error');
          setError(queryError instanceof Error ? queryError.message : 'The tile query failed.');
        });
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [dataset, effectiveVisual, setTileExecution, tile.id]);

  const selectMark = useCallback(
    (field: string, value: string | number | boolean) => {
      toggleInteraction({
        sourceVisualId: tile.id,
        field,
        operator: 'eq',
        value,
      });
    },
    [tile.id, toggleInteraction],
  );

  if (!dataset) return null;
  return (
    <div className="flex min-h-0 flex-1 flex-col p-3">
      <div className="min-h-0 flex-1 overflow-hidden" data-testid="dashboard-chart-frame">
        {status === 'running' ? (
          <div className="grid h-full min-h-48 place-items-center text-center">
            <div>
              <LoaderCircle className="mx-auto animate-spin text-forge-600" size={25} />
              <p className="mt-2 text-xs font-semibold text-slate-500">Running validated query</p>
            </div>
          </div>
        ) : status === 'error' ? (
          <div className="error-banner m-2" role="alert">
            <AlertTriangle size={17} /> {error}
          </div>
        ) : execution?.rows.length ? (
          <ChartView
            dataset={dataset}
            visual={effectiveVisual}
            rows={execution.rows}
            compact
            selectedMark={
              selectedMark
                ? { field: selectedMark.field, value: selectedMark.value }
                : null
            }
            {...(tile.visual.dimensions[0] ? { onMarkSelect: selectMark } : {})}
          />
        ) : (
          <div className="grid h-full min-h-48 place-items-center text-sm text-slate-500">
            No results for the active filters.
          </div>
        )}
      </div>
      {execution && status === 'success' && (
        <div className="mt-2 flex shrink-0 items-center justify-between border-t border-slate-100 pt-2 text-[11px] text-slate-500">
          <span>
            {execution.rows.length} rows · {execution.durationMs.toFixed(1)} ms
          </span>
          <CalculationInspector
            dataset={dataset}
            visual={effectiveVisual}
            execution={execution}
            compact
          />
        </div>
      )}
    </div>
  );
}

function TextTileDialog({
  tile,
  onSave,
}: {
  tile?: TextDashboardTile;
  onSave: (title: string, body: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(tile?.title ?? 'Dashboard note');
  const [body, setBody] = useState(tile?.body ?? 'Add context, definitions, or decisions here.');
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim()) return;
    onSave(title.trim(), body);
    setOpen(false);
  }
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setTitle(tile?.title ?? 'Dashboard note');
          setBody(tile?.body ?? 'Add context, definitions, or decisions here.');
        }
      }}
    >
      <Dialog.Trigger asChild>
        {tile ? (
          <button className="icon-button h-8 w-8" aria-label={`Edit text tile ${tile.title}`}>
            <Pencil size={15} />
          </button>
        ) : (
          <button className="btn-secondary px-3">
            <Plus size={16} /> Text tile
          </button>
        )}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dashboard-dialog" aria-describedby="text-tile-description">
          <Dialog.Title className="text-lg font-semibold text-ink">
            {tile ? 'Edit text tile' : 'Add a text tile'}
          </Dialog.Title>
          <Dialog.Description id="text-tile-description" className="mt-1 text-sm text-slate-500">
            Add trusted context directly beside the analysis.
          </Dialog.Description>
          <form className="mt-5 space-y-4" onSubmit={submit}>
            <label className="control">
              <span className="control-label">Title</span>
              <input value={title} maxLength={160} onChange={(event) => setTitle(event.target.value)} />
            </label>
            <label className="control">
              <span className="control-label">Text</span>
              <textarea
                className="min-h-32 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                value={body}
                maxLength={5000}
                onChange={(event) => setBody(event.target.value)}
              />
            </label>
            <div className="flex justify-end gap-2">
              <Dialog.Close asChild>
                <button type="button" className="btn-secondary">Cancel</button>
              </Dialog.Close>
              <button className="btn-primary" type="submit">Save text tile</button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function RenameTileDialog({ title, onSave }: { title: string; onSave: (title: string) => void }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(title);
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!value.trim()) return;
    onSave(value.trim());
    setOpen(false);
  }
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setValue(title);
      }}
    >
      <Dialog.Trigger asChild>
        <button className="icon-button h-8 w-8" aria-label={`Rename ${title}`}>
          <Pencil size={15} />
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dashboard-dialog" aria-describedby="rename-description">
          <Dialog.Title className="text-lg font-semibold text-ink">Rename tile</Dialog.Title>
          <Dialog.Description id="rename-description" className="mt-1 text-sm text-slate-500">
            Use a concise, business-readable title.
          </Dialog.Description>
          <form className="mt-5" onSubmit={submit}>
            <label className="control">
              <span className="control-label">Tile title</span>
              <input autoFocus value={value} maxLength={160} onChange={(event) => setValue(event.target.value)} />
            </label>
            <div className="mt-5 flex justify-end gap-2">
              <Dialog.Close asChild>
                <button type="button" className="btn-secondary">Cancel</button>
              </Dialog.Close>
              <button type="submit" className="btn-primary">Rename</button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function DeleteDashboardDialog({ onConfirm }: { onConfirm: () => void }) {
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>
        <button className="text-xs font-semibold text-slate-500 hover:text-red-700">
          Delete saved dashboard
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dashboard-dialog" aria-describedby="delete-dashboard-description">
          <Dialog.Title className="text-lg font-semibold text-ink">Delete this dashboard?</Dialog.Title>
          <Dialog.Description id="delete-dashboard-description" className="mt-2 text-sm leading-6 text-slate-600">
            This removes its saved browser-local definition. Your source data is not deleted.
          </Dialog.Description>
          <div className="mt-6 flex justify-end gap-2">
            <Dialog.Close asChild><button className="btn-secondary">Cancel</button></Dialog.Close>
            <Dialog.Close asChild>
              <button className="btn-primary bg-red-600 hover:bg-red-700" onClick={onConfirm}>Delete dashboard</button>
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
