import { readFile } from "node:fs/promises";
import path from "node:path";
import { pool } from "./db";

async function migrate() {
  const sql = await readFile(path.resolve(__dirname, "../../db/migrations/001_init.sql"), "utf8");
  await pool.query(sql);
  await pool.end();
}
migrate().catch((error) => { console.error(error); process.exit(1); });
