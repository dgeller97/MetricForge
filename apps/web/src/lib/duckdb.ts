import * as duckdb from '@duckdb/duckdb-wasm';
import duckdbEhWasm from '@duckdb/duckdb-wasm/dist/duckdb-eh.wasm?url';
import duckdbEhWorker from '@duckdb/duckdb-wasm/dist/duckdb-browser-eh.worker.js?url';
import duckdbMvpWasm from '@duckdb/duckdb-wasm/dist/duckdb-mvp.wasm?url';
import duckdbMvpWorker from '@duckdb/duckdb-wasm/dist/duckdb-browser-mvp.worker.js?url';
import {
  datasetSchema,
  inferFieldSemantics,
  type Dataset,
  type Field,
} from '@metricforge/analytics-core';
import { normalizeValue, titleCase } from './format';

const MAX_FILE_BYTES = Number(import.meta.env.VITE_MAX_FILE_SIZE_MB ?? 100) * 1024 * 1024;

interface QueryTable {
  schema: { fields: Array<{ name: string }> };
  toArray(): Array<Record<string, unknown>>;
}

function rowsFromTable(table: QueryTable): Array<Record<string, unknown>> {
  return table
    .toArray()
    .map((row) =>
      Object.fromEntries(table.schema.fields.map(({ name }) => [name, normalizeValue(row[name])])),
    );
}

function numberValue(value: unknown): number {
  if (typeof value === 'number') return value;
  if (typeof value === 'bigint') return Number(value);
  return Number(value ?? 0);
}

async function fingerprint(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', Uint8Array.from(bytes).buffer);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function internalName(): string {
  return `mf_${crypto.randomUUID().replaceAll('-', '')}`;
}

export interface LoadedSource {
  dataset: Dataset;
  preview: Array<Record<string, unknown>>;
}

export class BrowserAnalyticsEngine {
  private database: duckdb.AsyncDuckDB | null = null;
  private connection: duckdb.AsyncDuckDBConnection | null = null;
  private worker: Worker | null = null;

  async initialize(): Promise<void> {
    if (this.connection) return;
    const bundles: duckdb.DuckDBBundles = {
      mvp: { mainModule: duckdbMvpWasm, mainWorker: duckdbMvpWorker },
      eh: { mainModule: duckdbEhWasm, mainWorker: duckdbEhWorker },
    };
    const bundle = await duckdb.selectBundle(bundles);
    if (!bundle.mainWorker) throw new Error('Your browser cannot start the analytics worker.');
    this.worker = new Worker(bundle.mainWorker);
    this.database = new duckdb.AsyncDuckDB(
      new duckdb.ConsoleLogger(duckdb.LogLevel.WARNING),
      this.worker,
    );
    await this.database.instantiate(bundle.mainModule, bundle.pthreadWorker);
    this.connection = await this.database.connect();
  }

  async loadBytes(
    bytes: Uint8Array,
    filename: string,
    sourceType: Dataset['sourceType'],
  ): Promise<LoadedSource> {
    if (bytes.byteLength > MAX_FILE_BYTES)
      throw new Error(
        `File is ${(bytes.byteLength / 1024 / 1024).toFixed(1)} MiB. The configured limit is ${MAX_FILE_BYTES / 1024 / 1024} MiB.`,
      );
    await this.initialize();
    const connection = this.requireConnection();
    const database = this.requireDatabase();
    const tableName = internalName();
    const registeredName = `${tableName}.${sourceType === 'parquet' ? 'parquet' : 'csv'}`;
    const fileFingerprint = await fingerprint(bytes);
    const fileSize = bytes.byteLength;
    await database.registerFileBuffer(registeredName, bytes);
    const reader =
      sourceType === 'parquet'
        ? `read_parquet('${registeredName}')`
        : `read_csv_auto('${registeredName}', header = true, sample_size = -1, strict_mode = true)`;
    try {
      await connection.query(`CREATE TABLE "${tableName}" AS SELECT * FROM ${reader}`);
      const dataset = await this.profileDataset({
        id: crypto.randomUUID(),
        name: filename.replace(/[\r\n<>]/g, '').slice(0, 160),
        sourceType,
        internalTableName: tableName,
        fileFingerprint,
        fileSize,
      });
      const preview = await this.queryRows(`SELECT * FROM "${tableName}" LIMIT 50`);
      return { dataset, preview };
    } catch (error) {
      await connection.query(`DROP TABLE IF EXISTS "${tableName}"`);
      throw new Error(
        `Could not load ${sourceType.toUpperCase()} data: ${error instanceof Error ? error.message : 'Unknown parsing error'}`,
      );
    } finally {
      await database.dropFile(registeredName).catch(() => undefined);
    }
  }

  async loadSample(): Promise<LoadedSource> {
    const response = await fetch('/sample-data/ecommerce.csv');
    if (!response.ok)
      throw new Error('The bundled sample dataset is unavailable. Run pnpm generate:sample-data.');
    return this.loadBytes(
      new Uint8Array(await response.arrayBuffer()),
      'MetricForge e-commerce sample',
      'sample',
    );
  }

  async execute(
    sql: string,
    parameters: Array<string | number | boolean>,
  ): Promise<Array<Record<string, unknown>>> {
    const connection = this.requireConnection();
    if (parameters.length === 0) return this.queryRows(sql);
    const statement = await connection.prepare(sql);
    try {
      const table = (await statement.query(...parameters)) as unknown as QueryTable;
      return rowsFromTable(table);
    } finally {
      await statement.close();
    }
  }

  async close(): Promise<void> {
    await this.connection?.close();
    await this.database?.terminate();
    this.worker?.terminate();
    this.connection = null;
    this.database = null;
    this.worker = null;
  }

  private async profileDataset(
    base: Pick<
      Dataset,
      'id' | 'name' | 'sourceType' | 'internalTableName' | 'fileFingerprint' | 'fileSize'
    >,
  ): Promise<Dataset> {
    const table = base.internalTableName;
    const rowCountResult = await this.queryRows(`SELECT COUNT(*) AS row_count FROM "${table}"`);
    const rowCount = numberValue(rowCountResult[0]?.row_count);
    const schemaRows = await this.queryRows(`DESCRIBE "${table}"`);
    const fields: Field[] = [];
    for (const [index, schemaRow] of schemaRows.entries()) {
      const physicalName = String(schemaRow.column_name);
      const physicalDataType = String(schemaRow.column_type);
      const q = `"${physicalName.replaceAll('"', '""')}"`;
      const stats =
        (
          await this.queryRows(`SELECT
        COUNT(*) - COUNT(${q}) AS null_count,
        COUNT(DISTINCT ${q}) AS distinct_count,
        CAST(MIN(${q}) AS VARCHAR) AS minimum,
        CAST(MAX(${q}) AS VARCHAR) AS maximum,
        AVG(TRY_CAST(${q} AS DOUBLE)) AS average,
        STDDEV_SAMP(TRY_CAST(${q} AS DOUBLE)) AS stddev
        FROM "${table}"`)
        )[0] ?? {};
      const distinctCount = numberValue(stats.distinct_count);
      const nullCount = numberValue(stats.null_count);
      const inference = inferFieldSemantics(
        physicalName,
        physicalDataType,
        distinctCount,
        rowCount,
      );
      const topValues = await this
        .queryRows(`SELECT CAST(${q} AS VARCHAR) AS value, COUNT(*) AS count
        FROM "${table}" WHERE ${q} IS NOT NULL GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT 5`);
      fields.push({
        id: `${base.id}:field:${index}`,
        physicalName,
        displayName: titleCase(physicalName),
        physicalDataType,
        semanticType: inference.semanticType,
        role: inference.role,
        defaultAggregation: inference.defaultAggregation,
        nullable: nullCount > 0,
        distinctCount,
        nullCount,
        nullPercentage: rowCount ? nullCount / rowCount : 0,
        minimum: stats.minimum == null ? null : String(stats.minimum),
        maximum: stats.maximum == null ? null : String(stats.maximum),
        average: stats.average == null ? null : numberValue(stats.average),
        standardDeviation: stats.stddev == null ? null : numberValue(stats.stddev),
        topValues: topValues.map((row) => ({
          value: String(row.value),
          count: numberValue(row.count),
        })),
        inferredIdentifierConfidence: inference.identifierConfidence,
        sampled: false,
      });
    }
    return datasetSchema.parse({
      schemaVersion: 1,
      ...base,
      rowCount,
      columnCount: fields.length,
      loadedAt: new Date().toISOString(),
      fields,
      declaredGrainFields: fields.some((field) => field.physicalName === 'order_line_id')
        ? ['order_line_id']
        : [],
      profilingStatus: 'ready',
    });
  }

  private async queryRows(sql: string): Promise<Array<Record<string, unknown>>> {
    const table = (await this.requireConnection().query(sql)) as unknown as QueryTable;
    return rowsFromTable(table);
  }

  private requireConnection(): duckdb.AsyncDuckDBConnection {
    if (!this.connection) throw new Error('Analytics engine is not initialized.');
    return this.connection;
  }

  private requireDatabase(): duckdb.AsyncDuckDB {
    if (!this.database) throw new Error('Analytics engine is not initialized.');
    return this.database;
  }
}

export const analyticsEngine = new BrowserAnalyticsEngine();
