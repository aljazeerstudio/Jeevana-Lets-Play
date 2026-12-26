import "dotenv/config";
import pg from "pg";

const { Pool } = pg;
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is required.");
const pool = new Pool({ connectionString: databaseUrl, ssl: databaseUrl.includes("railway.internal") ? false : { rejectUnauthorized: false } });
try {
  const [trainers, players] = await Promise.all([
    pool.query("SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE id LIKE 'trainer-%')::int AS seeded FROM public.trainers"),
    pool.query("SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE id LIKE 'player-%')::int AS seeded FROM public.players"),
  ]);
  const result = { trainers: trainers.rows[0], players: players.rows[0] };
  console.log(JSON.stringify(result));
  if (result.trainers.total !== 10 || result.trainers.seeded !== 10 || result.players.total !== 10 || result.players.seeded !== 10) {
    process.exitCode = 1;
  }
} finally {
  await pool.end();
}
