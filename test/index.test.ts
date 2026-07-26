import { DatabaseSync } from "node:sqlite";

import {
  createWorkflowCheckpoint,
  recordCheckpointTask,
} from "@lucid-softworks/workflow-checkpoint";
import { verifyWorkflowCheckpointStore } from "@lucid-softworks/workflow-store-testkit";
import { describe, expect, it } from "vitest";

import { SqliteWorkflowCheckpointStore } from "../src/index.js";

describe("SqliteWorkflowCheckpointStore", () => {
  it("satisfies the shared checkpoint store contract", async () => {
    await expect(
      verifyWorkflowCheckpointStore(() => {
        const database = new DatabaseSync(":memory:");
        return {
          close: () => database.close(),
          store: new SqliteWorkflowCheckpointStore(database),
        };
      }),
    ).resolves.toBeUndefined();
  });

  it("supports explicit migration, custom tables, and lossless output", () => {
    const database = new DatabaseSync(":memory:");
    expect(
      () =>
        new SqliteWorkflowCheckpointStore(database, { tableName: "bad-name" }),
    ).toThrow(TypeError);
    const store = new SqliteWorkflowCheckpointStore(database, {
      migrate: false,
      tableName: "custom_checkpoints",
    });
    store.migrate();
    const checkpoint = recordCheckpointTask(
      createWorkflowCheckpoint("run", "flow", "hash", 1),
      "task",
      {
        bigint: 12n,
        date: new Date("2026-01-01T00:00:00.000Z"),
        missing: undefined,
      },
      2,
    );
    store.save(checkpoint);
    expect(store.load("run")).toEqual(checkpoint);
    database.close();
  });
});
