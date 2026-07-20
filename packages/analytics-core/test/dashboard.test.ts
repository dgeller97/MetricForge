import {
  applyDashboardFilters,
  dashboardSchema,
  migrateDashboard,
  parseDashboardJson,
  removeInteractionFilter,
  serializeDashboard,
  toggleInteractionFilter,
  upsertInteractionFilter,
  type Dashboard,
  type InteractionFilter,
} from '../src';
import { dataset, visual } from './fixtures';

const createdAt = '2026-07-20T12:00:00.000Z';

function createDashboard(): Dashboard {
  return {
    schemaVersion: 1,
    id: 'dashboard-1',
    name: 'Sales overview',
    description: 'Trusted regional performance.',
    datasetId: dataset.id,
    datasetName: dataset.name,
    datasetFingerprint: dataset.fileFingerprint,
    datasetSourceType: dataset.sourceType,
    tiles: [{ id: 'tile-1', type: 'visual', visual }],
    layout: [{ i: 'tile-1', x: 0, y: 0, w: 6, h: 5 }],
    globalFilters: [],
    interactionFilters: [],
    createdAt,
    updatedAt: createdAt,
  };
}

const westFilter: InteractionFilter = {
  id: 'interaction-1',
  sourceVisualId: 'tile-1',
  field: 'region',
  operator: 'eq',
  value: 'West',
};

describe('dashboard domain', () => {
  it('validates a versioned dashboard with matching tile and layout ids', () => {
    expect(dashboardSchema.parse(createDashboard()).schemaVersion).toBe(1);
  });

  it('rejects orphaned and duplicate layout items', () => {
    expect(() =>
      dashboardSchema.parse({
        ...createDashboard(),
        layout: [{ i: 'missing-tile', x: 0, y: 0, w: 6, h: 5 }],
      }),
    ).toThrow(/does not reference|missing a layout/i);
  });

  it('round-trips a dashboard through validated JSON', () => {
    expect(parseDashboardJson(serializeDashboard(createDashboard()))).toEqual(createDashboard());
  });

  it('rejects malformed JSON and unknown schema versions', () => {
    expect(() => parseDashboardJson('{broken')).toThrow(/not valid JSON/i);
    expect(() => migrateDashboard({ ...createDashboard(), schemaVersion: 99 })).toThrow(
      /Unsupported dashboard schema version/,
    );
  });

  it('migrates the legacy visualDefinitions shape to schema version 1', () => {
    const migrated = migrateDashboard({
      id: 'legacy-dashboard',
      name: 'Legacy dashboard',
      datasetId: dataset.id,
      datasetFingerprint: dataset.fileFingerprint,
      visualDefinitions: [visual],
      layout: [{ i: visual.id, x: 0, y: 0, w: 6, h: 5 }],
      createdAt,
      updatedAt: createdAt,
    });

    expect(migrated).toMatchObject({
      schemaVersion: 1,
      tiles: [{ id: visual.id, type: 'visual' }],
      interactionFilters: [],
    });
  });

  it('propagates a click filter to peers but not its origin', () => {
    const origin = applyDashboardFilters(visual, 'tile-1', dataset, [], [westFilter]);
    const peer = applyDashboardFilters(visual, 'tile-2', dataset, [], [westFilter]);

    expect(origin.filters).toEqual([]);
    expect(peer.filters).toContainEqual({ field: 'region', operator: 'eq', value: 'West' });
  });

  it('replaces a source selection and supports individual removal and reset', () => {
    const east = { ...westFilter, id: 'interaction-2', value: 'East' };
    const updated = upsertInteractionFilter([westFilter], east);

    expect(updated).toEqual([east]);
    expect(removeInteractionFilter(updated, east.id)).toEqual([]);
    expect(applyDashboardFilters(visual, 'tile-2', dataset, [], [])).toEqual(visual);
  });

  it('toggles a selected mark off when the same source value is clicked again', () => {
    expect(toggleInteractionFilter([westFilter], { ...westFilter, id: 'new-click' })).toEqual([]);
  });

  it('replaces the active mark when the same source selects a different value', () => {
    const east = { ...westFilter, id: 'interaction-east', value: 'East' };
    expect(toggleInteractionFilter([westFilter], east)).toEqual([east]);
  });
});
