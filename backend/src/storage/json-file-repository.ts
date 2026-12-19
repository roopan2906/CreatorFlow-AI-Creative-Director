import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import type { ConversationStore, DatabaseData } from "./types.js";

function emptyDatabase(): DatabaseData {
  return {
    version: 1,
    conversations: [],
    commands: [],
    settings: {},
  };
}

/**
 * Single-process local persistence for the MVP. Mutations are serialized and
 * written with an atomic rename. A future database adapter can implement the
 * same read/transaction contract without changing the agent workflow.
 */
export class JsonFileConversationRepository implements ConversationStore {
  private queue: Promise<void> = Promise.resolve();

  constructor(private readonly filePath = resolve(process.cwd(), "data/creatorflow.json")) {}

  async read<T>(reader: (data: DatabaseData) => T): Promise<T> {
    await this.queue;
    const data = await this.readData();
    return reader(structuredClone(data));
  }

  transaction<T>(mutation: (data: DatabaseData) => T | Promise<T>): Promise<T> {
    const operation = this.queue.then(async () => {
      const data = await this.readData();
      const result = await mutation(data);
      await this.writeData(data);
      return structuredClone(result) as T;
    });

    this.queue = operation.then(
      () => undefined,
      () => undefined,
    );

    return operation;
  }

  private async readData(): Promise<DatabaseData> {
    try {
      const contents = await readFile(this.filePath, "utf8");
      const parsed = JSON.parse(contents) as Partial<DatabaseData>;

      if (
        parsed.version !== 1 ||
        !Array.isArray(parsed.conversations) ||
        !Array.isArray(parsed.commands) ||
        !parsed.settings ||
        typeof parsed.settings !== "object"
      ) {
        throw new Error("The local CreatorFlow data file has an unsupported format.");
      }

      return parsed as DatabaseData;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        return emptyDatabase();
      }
      throw error;
    }
  }

  private async writeData(data: DatabaseData): Promise<void> {
    await mkdir(dirname(this.filePath), { recursive: true, mode: 0o700 });
    const temporaryPath = `${this.filePath}.${process.pid}.tmp`;

    try {
      await writeFile(temporaryPath, `${JSON.stringify(data, null, 2)}\n`, {
        encoding: "utf8",
        mode: 0o600,
      });
      await rename(temporaryPath, this.filePath);
    } catch (error) {
      await unlink(temporaryPath).catch(() => undefined);
      throw error;
    }
  }
}
