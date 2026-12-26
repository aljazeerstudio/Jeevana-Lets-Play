import "dotenv/config";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import pg from "pg";

const { Pool } = pg;
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is required.");

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field.endsWith("\r") ? field.slice(0, -1) : field);
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }

  if (quoted) throw new Error("CSV contains an unclosed quoted field.");
  if (field.length || row.length) {
    row.push(field.endsWith("\r") ? field.slice(0, -1) : field);
    rows.push(row);
  }
  return rows;
}

function parseOptionalJson(value, label) {
  if (!value?.trim()) return null;
  try {
    return JSON.parse(value);
  } catch {
    throw new Error(`${label} contains invalid JSON.`);
  }
}

function parseArray(value, label) {
  if (!value?.trim()) return [];
  const parsed = parseOptionalJson(value, label);
  if (!Array.isArray(parsed) || parsed.some((item) => typeof item !== "string")) {
    throw new Error(`${label} must be a JSON array of strings.`);
  }
  return parsed;
}

function parseOptionalNumber(value, label) {
  if (!value?.trim()) return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) throw new Error(`${label} must be a number.`);
  return parsed;
}

function parseOptionalBoolean(value, label) {
  if (!value?.trim()) return null;
  if (/^true$/i.test(value.trim())) return true;
  if (/^false$/i.test(value.trim())) return false;
  throw new Error(`${label} must be true or false.`);
}

function optionalText(value) {
  return value?.trim() ? value.trim() : null;
}

function parseRecords(text) {
  const [headers, ...data] = parseCsv(text.replace(/^\uFEFF/, ""));
  if (!headers) throw new Error("CSV is empty.");
  const required = [
    "id", "name", "category", "address", "latitude", "longitude",
    "sport_types", "description", "amenities", "activities", "rating",
    "review_count", "open_now", "opening_hours", "phone", "website",
    "photo_url", "reviews", "is_active", "map_embed_url",
  ];
  const index = new Map(headers.map((header, i) => [header.trim(), i]));
  const missing = required.filter((header) => !index.has(header));
  if (missing.length) throw new Error(`CSV is missing columns: ${missing.join(", ")}`);

  const records = data.map((cells, rowIndex) => {
    const get = (key) => cells[index.get(key)] ?? "";
    const id = get("id").trim();
    const name = get("name").trim();
    const category = get("category").trim().toUpperCase();
    const latitude = parseOptionalNumber(get("latitude"), `${id} latitude`);
    const longitude = parseOptionalNumber(get("longitude"), `${id} longitude`);
    const mapEmbedUrl = optionalText(get("map_embed_url"));

    if (!id || !name) throw new Error(`CSV row ${rowIndex + 2} has no ID or name.`);
    if (category !== "GYM" && category !== "COURT") {
      throw new Error(`${id} has invalid category ${category}.`);
    }
    if (latitude === null || latitude < -90 || latitude > 90 ||
        longitude === null || longitude < -180 || longitude > 180) {
      throw new Error(`${id} has invalid coordinates.`);
    }
    if (mapEmbedUrl) {
      const url = new URL(mapEmbedUrl);
      if (url.protocol !== "https:" || url.hostname !== "www.google.com" || url.pathname !== "/maps/embed") {
        throw new Error(`${id} has an untrusted Google Maps Embed URL.`);
      }
    }

    return {
      id, name, category, address: optionalText(get("address")), latitude, longitude,
      sportTypes: parseArray(get("sport_types"), `${id} sport_types`),
      description: optionalText(get("description")),
      amenities: parseArray(get("amenities"), `${id} amenities`),
      activities: parseArray(get("activities"), `${id} activities`),
      rating: parseOptionalNumber(get("rating"), `${id} rating`),
      reviewCount: parseOptionalNumber(get("review_count"), `${id} review_count`),
      openNow: parseOptionalBoolean(get("open_now"), `${id} open_now`),
      openingHours: parseArray(get("opening_hours"), `${id} opening_hours`),
      phone: optionalText(get("phone")), website: optionalText(get("website")),
      photoUrl: optionalText(get("photo_url")),
      reviews: parseOptionalJson(get("reviews"), `${id} reviews`) ?? [],
      mapEmbedUrl,
      // The import contract explicitly activates all supplied records.
      isActive: true,
    };
  });

  const ids = records.map((record) => record.id);
  if (new Set(ids).size !== ids.length) throw new Error("CSV contains duplicate IDs.");
  const counts = records.reduce((result, record) => {
    result[record.category] += 1;
    return result;
  }, { GYM: 0, COURT: 0 });
  if (records.length !== 22 || counts.GYM !== 11 || counts.COURT !== 11) {
    throw new Error(`Expected 22 rows (11 gyms, 11 courts); got ${records.length} (${counts.GYM}, ${counts.COURT}).`);
  }
  return records;
}

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const inputPath = args.find((argument) => argument !== "--dry-run");
if (!inputPath) throw new Error("Usage: npm run import:facilities -- <csv-path>");
const csvText = await readFile(resolve(inputPath), "utf8");
const records = parseRecords(csvText);
if (dryRun) {
  console.log(JSON.stringify({
    validated: records.length,
    gyms: records.filter((record) => record.category === "GYM").length,
    courts: records.filter((record) => record.category === "COURT").length,
    mapped: records.filter((record) => record.mapEmbedUrl).length,
  }, null, 2));
  process.exit(0);
}
const pool = new Pool({
  connectionString: databaseUrl,
  ssl: databaseUrl.includes("railway.internal") ? false : { rejectUnauthorized: false },
});

const columns = [
  "id", "name", "category", "address", "latitude", "longitude", "sport_types",
  "description", "amenities", "activities", "rating", "review_count", "open_now",
  "opening_hours", "phone", "website", "photo_url", "reviews", "is_active", "map_embed_url",
];
const updates = columns.slice(1).map((column) => `${column} = EXCLUDED.${column}`);
updates.push("updated_at = NOW()");
const placeholders = columns.map((_, index) => `$${index + 1}`);
placeholders[17] = "$18::jsonb";
const upsert = `INSERT INTO public.facilities (${columns.join(", ")}) VALUES (${placeholders.join(", ")}) ON CONFLICT (id) DO UPDATE SET ${updates.join(", ")}`;

const client = await pool.connect();
try {
  await client.query("BEGIN");
  const schema = await client.query(
    "SELECT column_name, data_type FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'facilities'"
  );
  const existingColumns = new Map(schema.rows.map((column) => [column.column_name, column.data_type]));
  for (const column of columns) {
    if (!existingColumns.has(column)) throw new Error(`Database table is missing column ${column}; apply migrations first.`);
  }
  if (existingColumns.get("reviews") !== "jsonb") throw new Error("Database reviews column must be JSONB.");

  for (const record of records) {
    await client.query(upsert, [
      record.id, record.name, record.category, record.address, record.latitude,
      record.longitude, record.sportTypes, record.description, record.amenities,
      record.activities, record.rating, record.reviewCount, record.openNow,
      record.openingHours, record.phone, record.website, record.photoUrl,
      JSON.stringify(record.reviews), record.isActive, record.mapEmbedUrl,
    ]);
  }

  const verify = await client.query(
    "SELECT id, name, category, address, latitude, longitude, sport_types, description, amenities, activities, rating, review_count, open_now, opening_hours, phone, website, photo_url, reviews, is_active, map_embed_url FROM public.facilities WHERE id = ANY($1::text[])",
    [records.map((record) => record.id)]
  );
  const actual = new Map(verify.rows.map((row) => [row.id, row]));
  if (actual.size !== records.length) {
    throw new Error(`Verification found ${actual.size} of ${records.length} imported IDs.`);
  }
  for (const expected of records) {
    const row = actual.get(expected.id);
    const exactFields = [
      ["name", expected.name], ["category", expected.category],
      ["address", expected.address], ["description", expected.description],
      ["rating", expected.rating], ["review_count", expected.reviewCount],
      ["open_now", expected.openNow], ["phone", expected.phone],
      ["website", expected.website], ["photo_url", expected.photoUrl],
      ["is_active", true], ["map_embed_url", expected.mapEmbedUrl],
    ];
    if (!row) throw new Error(`Verification did not find ${expected.id}.`);
    for (const [field, value] of exactFields) {
      const actualValue = row[field];
      const normalizedActual = field === "rating" && actualValue !== null
        ? Number(actualValue)
        : actualValue;
      if (normalizedActual !== value) {
        throw new Error(`${expected.id} verification mismatch in ${field}.`);
      }
    }
    if (Math.abs(Number(row.latitude) - expected.latitude) > 1e-10 ||
        Math.abs(Number(row.longitude) - expected.longitude) > 1e-10) {
      throw new Error(`${expected.id} verification mismatch in coordinates.`);
    }
    for (const [field, value] of [
      ["sport_types", expected.sportTypes], ["amenities", expected.amenities],
      ["activities", expected.activities], ["opening_hours", expected.openingHours],
      ["reviews", expected.reviews],
    ]) {
      if (JSON.stringify(row[field]) !== JSON.stringify(value)) {
        throw new Error(`${expected.id} verification mismatch in ${field}.`);
      }
    }
  }
  await client.query("COMMIT");
  const counts = records.reduce((result, record) => {
    result[record.category] += 1;
    return result;
  }, { GYM: 0, COURT: 0 });
  console.log(JSON.stringify({ verified: records.length, counts, active: records.length, mapped: records.length }, null, 2));
} catch (error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  client.release();
  await pool.end();
}
