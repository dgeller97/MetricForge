import { z } from 'zod';

import { filterSchema, visualDefinitionSchema } from '../domain/schemas';

export const CURRENT_DASHBOARD_SCHEMA_VERSION = 1 as const;

const dashboardIdSchema = z.string().trim().min(1).max(160);

export const dashboardLayoutItemSchema = z
  .object({
    i: dashboardIdSchema,
    x: z.number().int().nonnegative(),
    y: z.number().int().nonnegative(),
    w: z.number().int().min(1).max(12),
    h: z.number().int().min(1).max(24),
    minW: z.number().int().min(1).max(12).optional(),
    minH: z.number().int().min(1).max(24).optional(),
    maxW: z.number().int().min(1).max(12).optional(),
    maxH: z.number().int().min(1).max(24).optional(),
  })
  .strict();

export const visualDashboardTileSchema = z
  .object({
    id: dashboardIdSchema,
    type: z.literal('visual'),
    visual: visualDefinitionSchema,
  })
  .strict();

export const textDashboardTileSchema = z
  .object({
    id: dashboardIdSchema,
    type: z.literal('text'),
    title: z.string().trim().min(1).max(160),
    body: z.string().max(5_000),
  })
  .strict();

export const dashboardTileSchema = z.discriminatedUnion('type', [
  visualDashboardTileSchema,
  textDashboardTileSchema,
]);

export const interactionFilterSchema = z
  .object({
    id: dashboardIdSchema,
    sourceVisualId: dashboardIdSchema,
    field: z.string().trim().min(1).max(256),
    operator: z.literal('eq'),
    value: z.union([z.string(), z.number(), z.boolean()]),
  })
  .strict();

export const dashboardSchema = z
  .object({
    schemaVersion: z.literal(CURRENT_DASHBOARD_SCHEMA_VERSION),
    id: dashboardIdSchema,
    name: z.string().trim().min(1).max(160),
    description: z.string().max(2_000),
    datasetId: dashboardIdSchema,
    datasetName: z.string().trim().min(1).max(160),
    datasetFingerprint: z.string().min(8).max(256),
    datasetSourceType: z.enum(['sample', 'csv', 'parquet']),
    tiles: z.array(dashboardTileSchema).max(100),
    layout: z.array(dashboardLayoutItemSchema).max(100),
    globalFilters: z.array(filterSchema).max(20),
    interactionFilters: z.array(interactionFilterSchema).max(20),
    createdAt: z.string().datetime(),
    updatedAt: z.string().datetime(),
  })
  .strict()
  .superRefine((dashboard, context) => {
    const tileIds = new Set<string>();
    for (const tile of dashboard.tiles) {
      if (tileIds.has(tile.id)) {
        context.addIssue({
          code: 'custom',
          message: `Duplicate dashboard tile id: ${tile.id}`,
          path: ['tiles'],
        });
      }
      tileIds.add(tile.id);
    }

    const layoutIds = new Set<string>();
    for (const item of dashboard.layout) {
      if (!tileIds.has(item.i)) {
        context.addIssue({
          code: 'custom',
          message: `Layout item ${item.i} does not reference a dashboard tile`,
          path: ['layout'],
        });
      }
      if (layoutIds.has(item.i)) {
        context.addIssue({
          code: 'custom',
          message: `Duplicate layout item id: ${item.i}`,
          path: ['layout'],
        });
      }
      layoutIds.add(item.i);
    }

    for (const tileId of tileIds) {
      if (!layoutIds.has(tileId)) {
        context.addIssue({
          code: 'custom',
          message: `Dashboard tile ${tileId} is missing a layout item`,
          path: ['layout'],
        });
      }
    }

    for (const filter of dashboard.interactionFilters) {
      const source = dashboard.tiles.find((tile) => tile.id === filter.sourceVisualId);
      if (!source || source.type !== 'visual') {
        context.addIssue({
          code: 'custom',
          message: `Interaction filter ${filter.id} does not reference a visual tile`,
          path: ['interactionFilters'],
        });
      }
    }
  });

const legacyDashboardSchema = z
  .object({
    schemaVersion: z.literal(0).optional(),
    id: dashboardIdSchema,
    name: z.string().trim().min(1).max(160),
    description: z.string().max(2_000).optional(),
    datasetId: dashboardIdSchema,
    datasetName: z.string().trim().min(1).max(160).optional(),
    datasetFingerprint: z.string().min(8).max(256),
    datasetSourceType: z.enum(['sample', 'csv', 'parquet']).optional(),
    visualDefinitions: z.array(visualDefinitionSchema).max(100),
    layout: z.array(dashboardLayoutItemSchema).max(100),
    globalFilters: z.array(filterSchema).max(20).optional(),
    createdAt: z.string().datetime(),
    updatedAt: z.string().datetime(),
  })
  .strict();

export function migrateDashboard(input: unknown): Dashboard {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw new Error('Dashboard JSON must contain an object.');
  }

  const version = (input as Record<string, unknown>).schemaVersion;
  if (version === CURRENT_DASHBOARD_SCHEMA_VERSION) {
    return dashboardSchema.parse(input);
  }

  if (version === undefined || version === 0) {
    const legacy = legacyDashboardSchema.parse(input);
    return dashboardSchema.parse({
      schemaVersion: CURRENT_DASHBOARD_SCHEMA_VERSION,
      id: legacy.id,
      name: legacy.name,
      description: legacy.description ?? '',
      datasetId: legacy.datasetId,
      datasetName: legacy.datasetName ?? 'Saved dataset',
      datasetFingerprint: legacy.datasetFingerprint,
      datasetSourceType: legacy.datasetSourceType ?? 'sample',
      tiles: legacy.visualDefinitions.map((visual) => ({
        id: visual.id,
        type: 'visual' as const,
        visual,
      })),
      layout: legacy.layout,
      globalFilters: legacy.globalFilters ?? [],
      interactionFilters: [],
      createdAt: legacy.createdAt,
      updatedAt: legacy.updatedAt,
    });
  }

  throw new Error(`Unsupported dashboard schema version: ${String(version)}.`);
}

export function serializeDashboard(dashboard: Dashboard): string {
  return JSON.stringify(dashboardSchema.parse(dashboard), null, 2);
}

export function parseDashboardJson(json: string): Dashboard {
  let input: unknown;
  try {
    input = JSON.parse(json) as unknown;
  } catch {
    throw new Error('The selected file is not valid JSON.');
  }
  return migrateDashboard(input);
}

export type DashboardLayoutItem = z.infer<typeof dashboardLayoutItemSchema>;
export type VisualDashboardTile = z.infer<typeof visualDashboardTileSchema>;
export type TextDashboardTile = z.infer<typeof textDashboardTileSchema>;
export type DashboardTile = z.infer<typeof dashboardTileSchema>;
export type InteractionFilter = z.infer<typeof interactionFilterSchema>;
export type Dashboard = z.infer<typeof dashboardSchema>;
