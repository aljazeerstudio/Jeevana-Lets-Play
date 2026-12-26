import "dotenv/config";
import pg from "pg";

const { Pool } = pg;
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is required.");
const pool = new Pool({ connectionString: databaseUrl, ssl: databaseUrl.includes("railway.internal") ? false : { rejectUnauthorized: false } });

const players = [
  ["player-001", "Aarav Kulkarni", "Male", "Badminton", ["Badminton", "Table Tennis"], 3, "Intermediate", "Enjoys doubles play and regular footwork drills; usually available for weekend games."],
  ["player-002", "Diya Menon", "Female", "Cricket", ["Cricket", "Football"], 2, "Beginner", "Learning match basics and looking for friendly games with a relaxed group."],
  ["player-003", "Ishaan Patel", "Male", "Tennis", ["Tennis", "Badminton"], 6, "Advanced", "Experienced singles player who enjoys competitive rallies and practice sessions."],
  ["player-004", "Kavya Sharma", "Female", "Basketball", ["Basketball", "Volleyball"], 4, "Intermediate", "Plays as a guard and enjoys team games focused on movement and passing."],
  ["player-005", "Neel Joseph", "Male", "Football", ["Football", "Futsal"], 1, "Beginner", "New to organized football and interested in casual games and skill practice."],
  ["player-006", "Aisha Rahman", "Female", "Volleyball", ["Volleyball", "Basketball"], 5, "Advanced", "Regular volleyball player who enjoys coordinated team play and tournaments."],
  ["player-007", "Samar Gupta", "Male", "Table Tennis", ["Table Tennis", "Squash"], 3, "Intermediate", "Likes quick rallies and is keen to meet players for consistent weekly matches."],
  ["player-008", "Tara Krishnan", "Female", "Padel", ["Padel", "Tennis"], 2, "Beginner", "Recently started padel and is looking for welcoming doubles partners."],
  ["player-009", "Aditya Bose", "Male", "Futsal", ["Futsal", "Football"], 7, "Advanced", "Experienced small-sided player who enjoys fast-paced games and team tactics."],
  ["player-010", "Mira Desai", "Female", "Squash", ["Squash", "Badminton"], 4, "Intermediate", "Enjoys squash practice and is looking for friendly matches at a similar level."],
];

const db = await pool.connect();
try {
  await db.query("BEGIN");
  for (const [id, name, gender, sport, preferred, experience, skill, description] of players) {
    await db.query(
      `INSERT INTO public.players (id, name, gender, profile_image, primary_sport, preferred_sports, experience_years, skill_level, description)
       VALUES ($1,$2,$3,NULL,$4,$5,$6,$7,$8)
       ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name, gender=EXCLUDED.gender,
         primary_sport=EXCLUDED.primary_sport, preferred_sports=EXCLUDED.preferred_sports,
         experience_years=EXCLUDED.experience_years, skill_level=EXCLUDED.skill_level,
         description=EXCLUDED.description, updated_at=NOW()`,
      [id, name, gender, sport, preferred, experience, skill, description]
    );
  }
  await db.query("COMMIT");
  const result = await db.query("SELECT COUNT(*)::int AS seeded_count FROM public.players WHERE id LIKE 'player-%'");
  console.log(`Player seed complete: ${result.rows[0].seeded_count} seeded player records.`);
} catch (error) {
  await db.query("ROLLBACK");
  throw error;
} finally {
  db.release();
  await pool.end();
}
