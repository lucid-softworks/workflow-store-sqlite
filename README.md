# `@lucid-softworks/workflow-store-sqlite`

Durable synchronous `WorkflowCheckpointStore` storage backed by Node's built-in
`node:sqlite` driver.

```ts
import { DatabaseSync } from "node:sqlite";
import { SqliteWorkflowCheckpointStore } from "@lucid-softworks/workflow-store-sqlite";

const database = new DatabaseSync("workflows.db");
const checkpoints = new SqliteWorkflowCheckpointStore(database);
```

The constructor migrates by default. Pass `{ migrate: false }` when migrations
are managed separately, then call `migrate()` explicitly if needed. Saves are
atomic upserts keyed by execution ID.
