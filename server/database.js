import Database from "better-sqlite3";
import { mkdirSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_DATA_DIRECTORY = path.join(os.homedir(), ".frostguard360");
const SCHEMA_PATH = fileURLToPath(new URL("./schema.sql", import.meta.url));

export function initializeDatabase({
  dataDirectory = process.env.FROSTGUARD_DATA_DIR || DEFAULT_DATA_DIRECTORY,
  databasePath = path.join(dataDirectory, "frostguard.sqlite")
} = {}) {
  mkdirSync(path.dirname(databasePath), { recursive: true });
  const database = new Database(databasePath);

  try {
    database.pragma("foreign_keys = ON");
    database.pragma("journal_mode = WAL");
    database.pragma("busy_timeout = 5000");
    database.exec(readFileSync(SCHEMA_PATH, "utf8"));
  } catch (error) {
    database.close();
    throw error;
  }

  return database;
}
