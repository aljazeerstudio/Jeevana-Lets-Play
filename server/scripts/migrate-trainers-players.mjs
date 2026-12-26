import "dotenv/config";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import pg from "pg";

const { Pool } = pg;
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is required.");
const pool = new Pool({ connectionString: databaseUrl, ssl: databaseUrl.includes("railway.internal") ? false : { rejectUnauthorized: false } });
try {
  const sql = await readFile(resolve("sql/003_trainers_players.sql"), "utf8");
  await pool.query(sql);
  console.log("Trainer/player migration applied successfully.");
} finally {
  await pool.end();
}
