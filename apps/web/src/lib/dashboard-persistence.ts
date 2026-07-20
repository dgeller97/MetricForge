import { dashboardSchema, type Dashboard } from '@metricforge/analytics-core';
import Dexie, { type EntityTable } from 'dexie';

interface PreferenceRecord {
  key: string;
  value: string;
}

class MetricForgeDatabase extends Dexie {
  dashboards!: EntityTable<Dashboard, 'id'>;
  preferences!: EntityTable<PreferenceRecord, 'key'>;

  constructor() {
    super('metricforge');
    this.version(1).stores({
      dashboards: 'id, updatedAt, datasetId, datasetFingerprint',
      preferences: 'key',
    });
  }
}

const database = new MetricForgeDatabase();
const LAST_DASHBOARD_KEY = 'last-dashboard-id';

export async function saveDashboard(dashboard: Dashboard): Promise<Dashboard> {
  const validated = dashboardSchema.parse(dashboard);
  await database.transaction('rw', database.dashboards, database.preferences, async () => {
    await database.dashboards.put(validated);
    await database.preferences.put({ key: LAST_DASHBOARD_KEY, value: validated.id });
  });
  return validated;
}

export async function loadDashboard(id: string): Promise<Dashboard | null> {
  const stored = await database.dashboards.get(id);
  return stored ? dashboardSchema.parse(stored) : null;
}

export async function loadLastDashboard(): Promise<Dashboard | null> {
  const preference = await database.preferences.get(LAST_DASHBOARD_KEY);
  if (!preference) return null;
  return loadDashboard(preference.value);
}

export async function deleteDashboard(id: string): Promise<void> {
  await database.transaction('rw', database.dashboards, database.preferences, async () => {
    await database.dashboards.delete(id);
    const preference = await database.preferences.get(LAST_DASHBOARD_KEY);
    if (preference?.value === id) await database.preferences.delete(LAST_DASHBOARD_KEY);
  });
}
