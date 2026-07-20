import type {
  CompiledQuery,
  Dashboard,
  DashboardLayoutItem,
  Dataset,
  InteractionFilter,
  QualityWarning,
  TextDashboardTile,
  VisualDefinition,
} from '@metricforge/analytics-core';
import { removeInteractionFilter, toggleInteractionFilter } from '@metricforge/analytics-core';
import { create } from 'zustand';

export interface QueryExecution {
  compiled: CompiledQuery;
  rows: Array<Record<string, unknown>>;
  durationMs: number;
  executedAt: string;
  warnings: QualityWarning[];
}

interface WorkspaceState {
  dataset: Dataset | null;
  preview: Array<Record<string, unknown>>;
  visual: VisualDefinition;
  execution: QueryExecution | null;
  sourceStatus: 'empty' | 'loading' | 'ready' | 'error';
  queryStatus: 'idle' | 'running' | 'success' | 'error';
  error: string | null;
  dashboard: Dashboard | null;
  savedDashboard: Dashboard | null;
  pendingDashboard: Dashboard | null;
  dashboardDirty: boolean;
  dashboardError: string | null;
  editingTileId: string | null;
  tileExecutions: Record<string, QueryExecution>;
  setDataset: (dataset: Dataset, preview: Array<Record<string, unknown>>) => void;
  setSourceStatus: (status: WorkspaceState['sourceStatus'], error?: string | null) => void;
  updateVisual: (changes: Partial<VisualDefinition>) => void;
  updateField: (fieldName: string, changes: Partial<Dataset['fields'][number]>) => void;
  setExecution: (execution: QueryExecution) => void;
  setQueryStatus: (status: WorkspaceState['queryStatus'], error?: string | null) => void;
  setDashboard: (dashboard: Dashboard, saved?: boolean) => void;
  setPendingDashboard: (dashboard: Dashboard | null) => void;
  setDashboardError: (error: string | null) => void;
  addVisualToDashboard: () => string | null;
  addTextTile: (title: string, body: string) => string;
  updateTextTile: (tileId: string, title: string, body: string) => void;
  duplicateTile: (tileId: string) => void;
  renameTile: (tileId: string, title: string) => void;
  deleteTile: (tileId: string) => void;
  updateDashboardLayout: (layout: DashboardLayoutItem[]) => void;
  updateDashboardMetadata: (changes: Pick<Dashboard, 'name' | 'description'>) => void;
  beginEditingTile: (tileId: string) => void;
  cancelEditingTile: () => void;
  toggleInteraction: (filter: Omit<InteractionFilter, 'id'>) => void;
  removeInteraction: (filterId: string) => void;
  resetInteractions: () => void;
  setTileExecution: (tileId: string, execution: QueryExecution) => void;
  markDashboardSaved: (dashboard: Dashboard) => void;
  restoreSavedDashboard: () => void;
  clearDashboard: () => void;
  reset: () => void;
}

const initialVisual: VisualDefinition = {
  schemaVersion: 1,
  id: 'active-visual',
  title: 'Untitled analysis',
  chartType: 'bar',
  dimensions: [],
  measures: [],
  dateGrain: null,
  filters: [],
  sort: null,
  limit: 50,
  colorField: null,
  tooltipFields: [],
};

function id(prefix: string): string {
  return `${prefix}-${crypto.randomUUID()}`;
}

function cloneDashboard(dashboard: Dashboard): Dashboard {
  return structuredClone(dashboard);
}

function newDashboard(dataset: Dataset): Dashboard {
  const timestamp = new Date().toISOString();
  return {
    schemaVersion: 1,
    id: id('dashboard'),
    name: `${dataset.name} dashboard`,
    description: 'An explainable dashboard backed by validated DuckDB queries.',
    datasetId: dataset.id,
    datasetName: dataset.name,
    datasetFingerprint: dataset.fileFingerprint,
    datasetSourceType: dataset.sourceType,
    tiles: [],
    layout: [],
    globalFilters: [],
    interactionFilters: [],
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

function nextLayoutItem(dashboard: Dashboard, tileId: string): DashboardLayoutItem {
  const index = dashboard.tiles.length;
  return {
    i: tileId,
    x: (index % 2) * 6,
    y: Math.floor(index / 2) * 7,
    w: 6,
    h: 7,
    minW: 3,
    minH: 5,
    maxW: 12,
    maxH: 12,
  };
}

function touch(dashboard: Dashboard): Dashboard {
  return { ...dashboard, updatedAt: new Date().toISOString() };
}

export const useWorkspace = create<WorkspaceState>((set) => ({
  dataset: null,
  preview: [],
  visual: initialVisual,
  execution: null,
  sourceStatus: 'empty',
  queryStatus: 'idle',
  error: null,
  dashboard: null,
  savedDashboard: null,
  pendingDashboard: null,
  dashboardDirty: false,
  dashboardError: null,
  editingTileId: null,
  tileExecutions: {},
  setDataset: (dataset, preview) =>
    set((state) => {
      const pendingMatches = state.pendingDashboard?.datasetFingerprint === dataset.fileFingerprint;
      const restored = pendingMatches
        ? {
            ...state.pendingDashboard!,
            datasetId: dataset.id,
            datasetName: dataset.name,
          }
        : null;
      return {
        dataset,
        preview,
        sourceStatus: 'ready',
        error: null,
        execution: null,
        queryStatus: 'idle',
        dashboard: restored,
        savedDashboard: restored ? cloneDashboard(restored) : state.savedDashboard,
        pendingDashboard: pendingMatches ? null : state.pendingDashboard,
        dashboardDirty: false,
        dashboardError:
          state.pendingDashboard && !pendingMatches
            ? 'This source does not match the saved dashboard fingerprint.'
            : null,
      };
    }),
  setSourceStatus: (sourceStatus, error = null) => set({ sourceStatus, error }),
  updateVisual: (changes) =>
    set((state) => ({
      visual: { ...state.visual, ...changes },
      execution: null,
      queryStatus: 'idle',
      error: null,
    })),
  updateField: (fieldName, changes) =>
    set((state) => ({
      dataset: state.dataset
        ? {
            ...state.dataset,
            fields: state.dataset.fields.map((field) =>
              field.physicalName === fieldName ? { ...field, ...changes } : field,
            ),
          }
        : null,
      execution: null,
      queryStatus: 'idle',
    })),
  setExecution: (execution) => set({ execution, queryStatus: 'success', error: null }),
  setQueryStatus: (queryStatus, error = null) => set({ queryStatus, error }),
  setDashboard: (dashboard, saved = false) =>
    set({
      dashboard,
      savedDashboard: saved ? cloneDashboard(dashboard) : null,
      pendingDashboard: null,
      dashboardDirty: !saved,
      dashboardError: null,
      editingTileId: null,
      tileExecutions: {},
    }),
  setPendingDashboard: (pendingDashboard) => set({ pendingDashboard }),
  setDashboardError: (dashboardError) => set({ dashboardError }),
  addVisualToDashboard: () => {
    const tileId = id('tile');
    set((state) => {
      if (!state.dataset || !state.execution) return state;
      const dashboard = state.dashboard ?? newDashboard(state.dataset);
      if (state.editingTileId) {
        return {
          dashboard: touch({
            ...dashboard,
            tiles: dashboard.tiles.map((tile) =>
              tile.id === state.editingTileId && tile.type === 'visual'
                ? { ...tile, visual: state.visual }
                : tile,
            ),
          }),
          tileExecutions: {
            ...state.tileExecutions,
            [state.editingTileId]: state.execution,
          },
          editingTileId: null,
          dashboardDirty: true,
          dashboardError: null,
        };
      }
      const visualId = id('visual');
      const visual = { ...state.visual, id: visualId };
      return {
        dashboard: touch({
          ...dashboard,
          tiles: [...dashboard.tiles, { id: tileId, type: 'visual', visual }],
          layout: [...dashboard.layout, nextLayoutItem(dashboard, tileId)],
        }),
        tileExecutions: { ...state.tileExecutions, [tileId]: state.execution },
        dashboardDirty: true,
        dashboardError: null,
      };
    });
    return tileId;
  },
  addTextTile: (title, body) => {
    const tileId = id('text');
    set((state) => {
      if (!state.dataset) return state;
      const dashboard = state.dashboard ?? newDashboard(state.dataset);
      const tile: TextDashboardTile = { id: tileId, type: 'text', title, body };
      const layout = nextLayoutItem(dashboard, tileId);
      return {
        dashboard: touch({
          ...dashboard,
          tiles: [...dashboard.tiles, tile],
          layout: [...dashboard.layout, { ...layout, h: 4, minH: 2, maxH: 10 }],
        }),
        dashboardDirty: true,
        dashboardError: null,
      };
    });
    return tileId;
  },
  updateTextTile: (tileId, title, body) =>
    set((state) =>
      state.dashboard
        ? {
            dashboard: touch({
              ...state.dashboard,
              tiles: state.dashboard.tiles.map((tile) =>
                tile.id === tileId && tile.type === 'text'
                  ? { ...tile, title, body }
                  : tile,
              ),
            }),
            dashboardDirty: true,
          }
        : state,
    ),
  duplicateTile: (tileId) =>
    set((state) => {
      if (!state.dashboard) return state;
      const source = state.dashboard.tiles.find((tile) => tile.id === tileId);
      if (!source) return state;
      const duplicateId = id('tile');
      const duplicate =
        source.type === 'visual'
          ? {
              ...source,
              id: duplicateId,
              visual: {
                ...source.visual,
                id: id('visual'),
                title: `${source.visual.title} copy`,
              },
            }
          : { ...source, id: duplicateId, title: `${source.title} copy` };
      return {
        dashboard: touch({
          ...state.dashboard,
          tiles: [...state.dashboard.tiles, duplicate],
          layout: [...state.dashboard.layout, nextLayoutItem(state.dashboard, duplicateId)],
        }),
        tileExecutions:
          source.type === 'visual' && state.tileExecutions[tileId]
            ? { ...state.tileExecutions, [duplicateId]: state.tileExecutions[tileId] }
            : state.tileExecutions,
        dashboardDirty: true,
      };
    }),
  renameTile: (tileId, title) =>
    set((state) =>
      state.dashboard
        ? {
            dashboard: touch({
              ...state.dashboard,
              tiles: state.dashboard.tiles.map((tile) =>
                tile.id !== tileId
                  ? tile
                  : tile.type === 'visual'
                    ? { ...tile, visual: { ...tile.visual, title } }
                    : { ...tile, title },
              ),
            }),
            dashboardDirty: true,
          }
        : state,
    ),
  deleteTile: (tileId) =>
    set((state) => {
      if (!state.dashboard) return state;
      const tileExecutions = { ...state.tileExecutions };
      delete tileExecutions[tileId];
      return {
        dashboard: touch({
          ...state.dashboard,
          tiles: state.dashboard.tiles.filter((tile) => tile.id !== tileId),
          layout: state.dashboard.layout.filter((item) => item.i !== tileId),
          interactionFilters: state.dashboard.interactionFilters.filter(
            (filter) => filter.sourceVisualId !== tileId,
          ),
        }),
        tileExecutions,
        editingTileId: state.editingTileId === tileId ? null : state.editingTileId,
        dashboardDirty: true,
      };
    }),
  updateDashboardLayout: (layout) =>
    set((state) =>
      state.dashboard
        ? { dashboard: touch({ ...state.dashboard, layout }), dashboardDirty: true }
        : state,
    ),
  updateDashboardMetadata: (changes) =>
    set((state) =>
      state.dashboard
        ? {
            dashboard: touch({ ...state.dashboard, ...changes }),
            dashboardDirty: true,
          }
        : state,
    ),
  beginEditingTile: (tileId) =>
    set((state) => {
      const tile = state.dashboard?.tiles.find((candidate) => candidate.id === tileId);
      if (!tile || tile.type !== 'visual') return state;
      return {
        visual: tile.visual,
        execution: state.tileExecutions[tileId] ?? null,
        queryStatus: state.tileExecutions[tileId] ? 'success' : 'idle',
        editingTileId: tileId,
        error: null,
      };
    }),
  cancelEditingTile: () => set({ editingTileId: null }),
  toggleInteraction: (filter) =>
    set((state) => {
      if (!state.dashboard) return state;
      const next: InteractionFilter = { ...filter, id: id('interaction') };
      return {
        dashboard: touch({
          ...state.dashboard,
          interactionFilters: toggleInteractionFilter(
            state.dashboard.interactionFilters,
            next,
          ),
        }),
        dashboardDirty: true,
      };
    }),
  removeInteraction: (filterId) =>
    set((state) =>
      state.dashboard
        ? {
            dashboard: touch({
              ...state.dashboard,
              interactionFilters: removeInteractionFilter(
                state.dashboard.interactionFilters,
                filterId,
              ),
            }),
            dashboardDirty: true,
          }
        : state,
    ),
  resetInteractions: () =>
    set((state) =>
      state.dashboard
        ? {
            dashboard: touch({ ...state.dashboard, interactionFilters: [] }),
            dashboardDirty: true,
          }
        : state,
    ),
  setTileExecution: (tileId, tileExecution) =>
    set((state) => ({
      tileExecutions: { ...state.tileExecutions, [tileId]: tileExecution },
    })),
  markDashboardSaved: (dashboard) =>
    set({
      dashboard,
      savedDashboard: cloneDashboard(dashboard),
      dashboardDirty: false,
      dashboardError: null,
    }),
  restoreSavedDashboard: () =>
    set((state) =>
      state.savedDashboard
        ? {
            dashboard: cloneDashboard(state.savedDashboard),
            dashboardDirty: false,
            dashboardError: null,
            tileExecutions: {},
          }
        : state,
    ),
  clearDashboard: () =>
    set({
      dashboard: null,
      savedDashboard: null,
      pendingDashboard: null,
      dashboardDirty: false,
      dashboardError: null,
      editingTileId: null,
      tileExecutions: {},
    }),
  reset: () =>
    set({
      dataset: null,
      preview: [],
      visual: initialVisual,
      execution: null,
      sourceStatus: 'empty',
      queryStatus: 'idle',
      error: null,
      dashboard: null,
      savedDashboard: null,
      pendingDashboard: null,
      dashboardDirty: false,
      dashboardError: null,
      editingTileId: null,
      tileExecutions: {},
    }),
}));
