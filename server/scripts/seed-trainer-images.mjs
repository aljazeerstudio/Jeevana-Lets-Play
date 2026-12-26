import "dotenv/config";
import { access } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const { Pool } = pg;
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is required.");

const pool = new Pool({
  connectionString: databaseUrl,
  ssl: databaseUrl.includes("railway.internal") ? false : { rejectUnauthorized: false },
});
const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const db = await pool.connect();

try {
  await db.query("BEGIN");

  // Image order matches trainer order (ORDER BY id in the API):
  // trainer-001 -> trainer-profile1.jpg, trainer-002 -> trainer-profile2.jpg, ...
  for (let number = 1; number <= 10; number += 1) {
    const imageName = `trainer-profile${number}.jpg`;
    await access(resolve(scriptDirectory, "../../client/public/trainer-images", imageName));

    const result = await db.query(
      "UPDATE public.trainers SET profile_image = $2, updated_at = NOW() WHERE id = $1",
      [`trainer-${String(number).padStart(3, "0")}`, `/trainer-images/${imageName}`],
    );

    if (result.rowCount !== 1) {
      throw new Error(`Expected one trainer record for trainer-${String(number).padStart(3, "0")}; updated ${result.rowCount}.`);
    }
  }

  await db.query("COMMIT");
  console.log("Assigned all 10 trainer profile image URLs in the database.");
} catch (error) {
  await db.query("ROLLBACK");
  throw error;
} finally {
  db.release();
  await pool.end();
}
