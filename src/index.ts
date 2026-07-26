import { type DatabaseSync, type SQLOutputValue } from "node:sqlite";

import {
  type WorkflowCheckpoint,
  type WorkflowCheckpointStore,
} from "@lucid-softworks/workflow-checkpoint";
import {
  workflowCheckpointFromRecord,
  workflowCheckpointToRecord,
  type WorkflowCheckpointRecord,
} from "@lucid-softworks/workflow-checkpoint-codec";

type SqliteRow = Record<string, SQLOutputValue>;

function validateTableName(tableName: string): string {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(tableName))
    throw new TypeError("SQLite workflow checkpoint table name is invalid");
  return tableName;
}

function rowToRecord(row: SqliteRow): WorkflowCheckpointRecord {
  return {
    completedJson: String(row.completed_json),
    completionOrderJson: String(row.completion_order_json),
    executionId: String(row.execution_id),
    fingerprint: String(row.fingerprint),
    updatedAt: Number(row.updated_at),
    workflowId: String(row.workflow_id),
  };
}

/** Durable synchronous checkpoint storage using Node's built-in SQLite driver. */
export class SqliteWorkflowCheckpointStore implements WorkflowCheckpointStore {
  readonly #table: string;

  constructor(
    readonly database: DatabaseSync,
    options: Readonly<{ tableName?: string; migrate?: boolean }> = {},
  ) {
    this.#table = validateTableName(
      options.tableName ?? "workflow_checkpoints",
    );
    if (options.migrate ?? true) this.migrate();
  }

  migrate(): void {
    this.database.exec(`
      CREATE TABLE IF NOT EXISTS "${this.#table}" (
        execution_id TEXT PRIMARY KEY,
        workflow_id TEXT NOT NULL,
        fingerprint TEXT NOT NULL,
        completed_json TEXT NOT NULL,
        completion_order_json TEXT NOT NULL,
        updated_at REAL NOT NULL
      );
      CREATE INDEX IF NOT EXISTS "${this.#table}_workflow"
        ON "${this.#table}" (workflow_id, updated_at);
    `);
  }

  load(executionId: string): WorkflowCheckpoint | undefined {
    const row = this.database
      .prepare(
        `SELECT execution_id, workflow_id, fingerprint, completed_json,
                completion_order_json, updated_at
         FROM "${this.#table}" WHERE execution_id = ?`,
      )
      .get(executionId);
    return row === undefined
      ? undefined
      : workflowCheckpointFromRecord(rowToRecord(row));
  }

  save(checkpoint: WorkflowCheckpoint): void {
    const record = workflowCheckpointToRecord(checkpoint);
    this.database
      .prepare(
        `INSERT INTO "${this.#table}" (
           execution_id, workflow_id, fingerprint, completed_json,
           completion_order_json, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(execution_id) DO UPDATE SET
           workflow_id = excluded.workflow_id,
           fingerprint = excluded.fingerprint,
           completed_json = excluded.completed_json,
           completion_order_json = excluded.completion_order_json,
           updated_at = excluded.updated_at`,
      )
      .run(
        record.executionId,
        record.workflowId,
        record.fingerprint,
        record.completedJson,
        record.completionOrderJson,
        record.updatedAt,
      );
  }

  delete(executionId: string): boolean {
    return (
      this.database
        .prepare(`DELETE FROM "${this.#table}" WHERE execution_id = ?`)
        .run(executionId).changes === 1
    );
  }
}
