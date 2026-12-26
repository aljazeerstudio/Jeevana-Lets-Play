import { randomUUID } from "node:crypto";
import { pool } from "./db.js";
import { buildPlayerReply } from "./playerChatRules.js";
import { buildTrainerReply } from "./trainerChatRules.js";

export { buildTrainerReply } from "./trainerChatRules.js";

export const PEOPLE_PER_PAGE = 9;

export interface Trainer {
  id: string;
  name: string;
  gender: string;
  profileImage: string | null;
  specialization: string;
  trainingCategories: string[];
  experienceYears: number;
  description: string;
}

export interface Player {
  id: string;
  name: string;
  gender: string;
  profileImage: string | null;
  primarySport: string;
  preferredSports: string[];
  experienceYears: number;
  skillLevel: string;
  description: string;
}

interface PageResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

interface TrainerRow {
  id: string; name: string; gender: string; profile_image: string | null;
  specialization: string; training_categories: string[]; experience_years: number; description: string;
}
interface PlayerRow {
  id: string; name: string; gender: string; profile_image: string | null;
  primary_sport: string; preferred_sports: string[]; experience_years: number; skill_level: string; description: string;
}

function toPage<T>(items: T[], page: number, total: number): PageResult<T> {
  return { items, page, pageSize: PEOPLE_PER_PAGE, total, totalPages: Math.max(1, Math.ceil(total / PEOPLE_PER_PAGE)) };
}

export async function getTrainerPage(page: number): Promise<PageResult<Trainer>> {
  const offset = (page - 1) * PEOPLE_PER_PAGE;
  const [count, rows] = await Promise.all([
    pool.query<{ total: string }>("SELECT COUNT(*)::text AS total FROM public.trainers"),
    pool.query<TrainerRow>(
      `SELECT id, name, gender, profile_image, specialization, training_categories, experience_years, description
       FROM public.trainers ORDER BY id ASC LIMIT $1 OFFSET $2`, [PEOPLE_PER_PAGE, offset]
    ),
  ]);
  const items = rows.rows.map((row) => ({ id: row.id, name: row.name, gender: row.gender, profileImage: row.profile_image, specialization: row.specialization, trainingCategories: row.training_categories ?? [], experienceYears: row.experience_years, description: row.description }));
  return toPage(items, page, Number(count.rows[0]?.total ?? 0));
}

export async function getPlayerPage(page: number): Promise<PageResult<Player>> {
  const offset = (page - 1) * PEOPLE_PER_PAGE;
  const [count, rows] = await Promise.all([
    pool.query<{ total: string }>("SELECT COUNT(*)::text AS total FROM public.players"),
    pool.query<PlayerRow>(
      `SELECT id, name, gender, profile_image, primary_sport, preferred_sports, experience_years, skill_level, description
       FROM public.players ORDER BY id ASC LIMIT $1 OFFSET $2`, [PEOPLE_PER_PAGE, offset]
    ),
  ]);
  const items = rows.rows.map((row) => ({ id: row.id, name: row.name, gender: row.gender, profileImage: row.profile_image, primarySport: row.primary_sport, preferredSports: row.preferred_sports ?? [], experienceYears: row.experience_years, skillLevel: row.skill_level, description: row.description }));
  return toPage(items, page, Number(count.rows[0]?.total ?? 0));
}

export async function selectTrainer(userId: string, trainerId: string): Promise<boolean> {
  const result = await pool.query(
    `INSERT INTO public.trainer_selections (user_id, trainer_id)
     VALUES ($1, $2) ON CONFLICT (user_id, trainer_id) DO NOTHING RETURNING id`,
    [userId, trainerId]
  );
  return result.rowCount === 1;
}

export async function selectPlayer(userId: string, playerId: string): Promise<boolean> {
  const result = await pool.query(
    `INSERT INTO public.player_selections (user_id, player_id)
     VALUES ($1, $2) ON CONFLICT (user_id, player_id) DO NOTHING RETURNING id`,
    [userId, playerId]
  );
  return result.rowCount === 1;
}

export interface SelectionEmailContext {
  targetEmail: string | null;
  targetName: string;
  targetDetails: string;
  userName: string;
  userEmail: string | null;
  userPhone: string | null;
  userLocation: string | null;
}

export async function getSelectionEmailContext(
  userId: string,
  kind: "trainer" | "player",
  targetId: string
): Promise<SelectionEmailContext | null> {
  const userResult = await pool.query<{
    username: string;
    email: string | null;
    phone_number: string | null;
    location: string | null;
  }>(
    "SELECT username, email, phone_number, location FROM public.users WHERE firebase_uid = $1 LIMIT 1",
    [userId]
  );
  const user = userResult.rows[0];
  if (!user) return null;

  const target = kind === "trainer"
    ? await pool.query<{ name: string; email: string | null; details: string }>(
      "SELECT name, email, specialization AS details FROM public.trainers WHERE id = $1 LIMIT 1", [targetId]
    )
    : await pool.query<{ name: string; email: string | null; details: string }>(
      "SELECT name, email, primary_sport AS details FROM public.players WHERE id = $1 LIMIT 1", [targetId]
    );
  const profile = target.rows[0];
  if (!profile) return null;

  return {
    targetEmail: profile.email,
    targetName: profile.name,
    targetDetails: profile.details,
    userName: user.username,
    userEmail: user.email,
    userPhone: user.phone_number,
    userLocation: user.location,
  };
}

export async function hasSelectionEmailBeenSent(userId: string, kind: "trainer" | "player", targetId: string): Promise<boolean> {
  const table = kind === "trainer" ? "trainer_selections" : "player_selections";
  const idColumn = kind === "trainer" ? "trainer_id" : "player_id";
  const result = await pool.query<{ email_sent_at: Date | null }>(
    `SELECT email_sent_at FROM public.${table} WHERE user_id = $1 AND ${idColumn} = $2 LIMIT 1`,
    [userId, targetId]
  );
  return Boolean(result.rows[0]?.email_sent_at);
}

export async function markSelectionEmailSent(userId: string, kind: "trainer" | "player", targetId: string): Promise<void> {
  const table = kind === "trainer" ? "trainer_selections" : "player_selections";
  const idColumn = kind === "trainer" ? "trainer_id" : "player_id";
  await pool.query(
    `UPDATE public.${table} SET email_sent_at = NOW() WHERE user_id = $1 AND ${idColumn} = $2`,
    [userId, targetId]
  );
}

export interface TrainerMessage {
  id: string;
  senderType: "user" | "trainer" | "player";
  message: string;
  createdAt: string;
}

/**
 * Chat is stateless by design: conversations are NOT stored in the database.
 * The client keeps the current session in memory and sends back its recent
 * bot replies (latest first) so the rule engine can avoid repeats and honour
 * context within the open session. Closing and reopening the chat therefore
 * always starts fresh. Anything unexpected from the client is sanitized here.
 */
function sanitizeRecentReplies(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const replies: string[] = [];
  for (const item of value) {
    if (typeof item !== "string") continue;
    const cleaned = item.trim().slice(0, 4000);
    if (cleaned) replies.push(cleaned);
    if (replies.length >= 8) break;
  }
  return replies;
}

function ephemeralMessage(senderType: TrainerMessage["senderType"], message: string): TrainerMessage {
  return {
    id: `${senderType}:${randomUUID()}`,
    senderType,
    message,
    createdAt: new Date().toISOString(),
  };
}

// Stateless: returns the profile with an always-empty message list. The
// `userId` argument is kept for signature compatibility; authentication and
// ownership are enforced by the route's verified token, and no conversation
// rows are created or read.
export async function getPlayerConversation(_userId: string, playerId: string): Promise<{ player: Player; messages: TrainerMessage[] } | null> {
  const playerResult = await pool.query<PlayerRow>(
    "SELECT id, name, gender, profile_image, primary_sport, preferred_sports, experience_years, skill_level, description FROM public.players WHERE id = $1 LIMIT 1",
    [playerId]
  );
  const row = playerResult.rows[0];
  if (!row) return null;
  return {
    player: { id: row.id, name: row.name, gender: row.gender, profileImage: row.profile_image, primarySport: row.primary_sport, preferredSports: row.preferred_sports ?? [], experienceYears: row.experience_years, skillLevel: row.skill_level, description: row.description },
    messages: [],
  };
}

export async function sendPlayerMessage(
  _userId: string,
  playerId: string,
  message: string,
  recentRepliesInput: unknown = [],
): Promise<{ player: Player; messages: [TrainerMessage, TrainerMessage] } | null> {
  const result = await pool.query<PlayerRow>(
    "SELECT id, name, gender, profile_image, primary_sport, preferred_sports, experience_years, skill_level, description FROM public.players WHERE id = $1 LIMIT 1",
    [playerId]
  );
  const row = result.rows[0];
  if (!row) return null;
  const player: Player = { id: row.id, name: row.name, gender: row.gender, profileImage: row.profile_image, primarySport: row.primary_sport, preferredSports: row.preferred_sports ?? [], experienceYears: row.experience_years, skillLevel: row.skill_level, description: row.description };
  const reply = buildPlayerReply(player, message, sanitizeRecentReplies(recentRepliesInput));
  return {
    player,
    messages: [
      ephemeralMessage("user", message),
      ephemeralMessage("player", reply),
    ],
  };
}

// Stateless: see getPlayerConversation.
export async function getTrainerConversation(_userId: string, trainerId: string): Promise<{ trainer: Pick<Trainer, "id" | "name" | "gender" | "profileImage" | "specialization">; messages: TrainerMessage[] } | null> {
  const trainer = await pool.query<Pick<TrainerRow, "id" | "name" | "gender" | "profile_image" | "specialization">>(
    "SELECT id, name, gender, profile_image, specialization FROM public.trainers WHERE id = $1 LIMIT 1", [trainerId]
  );
  const row = trainer.rows[0];
  if (!row) return null;

  return {
    trainer: { id: row.id, name: row.name, gender: row.gender, profileImage: row.profile_image, specialization: row.specialization },
    messages: [],
  };
}

export async function sendTrainerMessage(
  _userId: string,
  trainerId: string,
  message: string,
  recentRepliesInput: unknown = [],
): Promise<{ trainer: Pick<Trainer, "id" | "name" | "gender" | "profileImage" | "specialization">; messages: [TrainerMessage, TrainerMessage] } | null> {
  const trainerResult = await pool.query<Pick<TrainerRow, "id" | "name" | "gender" | "profile_image" | "specialization" | "training_categories" | "experience_years" | "description">>(
    "SELECT id, name, gender, profile_image, specialization, training_categories, experience_years, description FROM public.trainers WHERE id = $1 LIMIT 1", [trainerId]
  );
  const row = trainerResult.rows[0];
  if (!row) return null;

  const reply = buildTrainerReply({
    name: row.name,
    specialization: row.specialization,
    trainingCategories: row.training_categories ?? [],
    experienceYears: row.experience_years,
  }, message, sanitizeRecentReplies(recentRepliesInput));

  return {
    trainer: { id: row.id, name: row.name, gender: row.gender, profileImage: row.profile_image, specialization: row.specialization },
    messages: [
      ephemeralMessage("user", message),
      ephemeralMessage("trainer", reply),
    ],
  };
}
