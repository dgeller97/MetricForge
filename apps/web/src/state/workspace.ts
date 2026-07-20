import type {
  CompiledQuery,
  Dataset,
  QualityWarning,
  VisualDefinition,
} from '@metricforge/analytics-core';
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
  setDataset: (dataset: Dataset, preview: Array<Record<string, unknown>>) => void;
  setSourceStatus: (status: WorkspaceState['sourceStatus'], error?: string | null) => void;
  updateVisual: (changes: Partial<VisualDefinition>) => void;
  updateField: (fieldName: string, changes: Partial<Dataset['fields'][number]>) => void;
  setExecution: (execution: QueryExecution) => void;
  setQueryStatus: (status: WorkspaceState['queryStatus'], error?: string | null) => void;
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

export const useWorkspace = create<WorkspaceState>((set) => ({
  dataset: null,
  preview: [],
  visual: initialVisual,
  execution: null,
  sourceStatus: 'empty',
  queryStatus: 'idle',
  error: null,
  setDataset: (dataset, preview) =>
    set({
      dataset,
      preview,
      sourceStatus: 'ready',
      error: null,
      execution: null,
      queryStatus: 'idle',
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
  reset: () =>
    set({
      dataset: null,
      preview: [],
      visual: initialVisual,
      execution: null,
      sourceStatus: 'empty',
      queryStatus: 'idle',
      error: null,
    }),
}));
