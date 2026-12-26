import "dotenv/config";
import pg from "pg";

const { Pool } = pg;
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is required.");
const pool = new Pool({ connectionString: databaseUrl, ssl: databaseUrl.includes("railway.internal") ? false : { rejectUnauthorized: false } });

const trainers = [
  ["trainer-001", "Arjun Mehta", "Male", "Strength and gym training", ["Gym", "Strength", "General fitness"], 8, "Build strength with progressive, technique-led training suited to your current level."],
  ["trainer-002", "Priya Nair", "Female", "Yoga and mobility", ["Yoga", "Mobility", "Recovery"], 7, "Improve flexibility, balance, breathing, and mobility through approachable yoga practice."],
  ["trainer-003", "Kabir Singh", "Male", "Cricket coaching", ["Cricket", "Batting", "Fielding"], 6, "Work on cricket fundamentals, movement, fielding, and skill practice at your pace."],
  ["trainer-004", "Ananya Rao", "Female", "Badminton coaching", ["Badminton", "Footwork", "Racket skills"], 5, "Develop court movement, racket control, and consistent badminton technique."],
  ["trainer-005", "Rohan Das", "Male", "Football coaching", ["Football", "Ball control", "Conditioning"], 9, "Practice ball control, positioning, and match-ready conditioning through structured drills."],
  ["trainer-006", "Meera Iyer", "Female", "Personal fitness and weight management", ["Personal fitness", "Weight management", "Conditioning"], 6, "Create practical fitness habits with gradual conditioning and goal-focused sessions."],
  ["trainer-007", "Dev Malhotra", "Male", "Tennis coaching", ["Tennis", "Serve", "Court movement"], 10, "Sharpen tennis fundamentals, court coverage, and shot consistency through focused practice."],
  ["trainer-008", "Sana Khan", "Female", "Basketball coaching", ["Basketball", "Dribbling", "Shooting"], 4, "Build confidence with basketball handling, shooting technique, and court awareness."],
  ["trainer-009", "Vikram Reddy", "Male", "Strength and muscle building", ["Strength", "Muscle building", "Gym"], 11, "Follow progressive strength work with attention to technique, recovery, and consistency."],
  ["trainer-010", "Nisha Verma", "Female", "General fitness", ["General fitness", "Cardio", "Mobility"], 5, "Improve everyday fitness with balanced sessions that combine movement, strength, and recovery."],
];

const db = await pool.connect();
try {
  await db.query("BEGIN");
  for (const [index, [id, name, gender, specialization, categories, experience, description]] of trainers.entries()) {
    // Profile picture order matches trainer order: trainer-001 -> trainer-profile1.jpg, etc.
    // (files live in client/public/trainer-images; the URL path is stored in the DB.
    //  Run `npm run seed:trainer-images` to (re)assign them on existing rows.)
    const profileImage = `/trainer-images/trainer-profile${index + 1}.jpg`;
    await db.query(
      `INSERT INTO public.trainers (id, name, gender, profile_image, specialization, training_categories, experience_years, description)
       VALUES ($1,$2,$3,$8,$4,$5,$6,$7)
       ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name, gender=EXCLUDED.gender, profile_image=EXCLUDED.profile_image,
         specialization=EXCLUDED.specialization, training_categories=EXCLUDED.training_categories,
         experience_years=EXCLUDED.experience_years, description=EXCLUDED.description, updated_at=NOW()`,
      [id, name, gender, specialization, categories, experience, description, profileImage]
    );
  }
  await db.query("COMMIT");
  const result = await db.query("SELECT COUNT(*)::int AS seeded_count FROM public.trainers WHERE id LIKE 'trainer-%'");
  console.log(`Trainer seed complete: ${result.rows[0].seeded_count} seeded trainer records.`);
} catch (error) {
  await db.query("ROLLBACK");
  throw error;
} finally {
  db.release();
  await pool.end();
}
