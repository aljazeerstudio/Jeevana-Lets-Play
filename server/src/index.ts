
import "dotenv/config";

import { Hono } from "hono";
import { cors } from "hono/cors";
import { serve } from "@hono/node-server";

import { adminAuth } from "./lib/firebase-admin.js";
import { pool } from "./lib/db.js";
import { parseCoordinates } from "./lib/haversine.js";
import {
  discoverFacilities,
  getFacilityDetails,
  type FacilitySource,
} from "./lib/facilities.js";
import {
  PlacesApiError,
  fetchPlacePhoto,
  isGooglePlacesConfigured,
  isValidPhotoResourceName,
  type FacilityCategory,
} from "./lib/places.js";
import { ensureBookingsTable, ensureContactMessagesTable, ensureTrainerPlayerTables } from "./lib/schema.js";
import { getPlayerConversation, getPlayerPage, getSelectionEmailContext, getTrainerConversation, getTrainerPage, hasSelectionEmailBeenSent, markSelectionEmailSent, sendPlayerMessage, sendTrainerMessage, selectPlayer, selectTrainer } from "./lib/trainers.js";
import { sendContactMessage, sendSelectionNotice } from "./lib/mailer.js";

// ----------------------------------
// Types
// ----------------------------------

interface RegisterBody {
  username: string;
  email?: string | null;
  phone: string;
  occupation: string;
  sports: string;
  location: string;
  gender: string;
  maritalStatus?: string | null;
}

// ----------------------------------
// Initialize Hono
// ----------------------------------

const app = new Hono();

// Allow requests from Next.js frontend
app.use(
  "*",
  cors({
    origin:  process.env.FRONTEND_URL || "http://localhost:3000",
    allowMethods: ["GET", "POST", "PUT", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
  })
);

// ----------------------------------
// Shared request helpers
// ----------------------------------

async function verifyRequestAuth(authorization: string | undefined) {
  if (!authorization?.startsWith("Bearer ")) {
    return null;
  }

  const token = authorization.slice(7).trim();

  if (!token) {
    return null;
  }

  try {
    return await adminAuth.verifyIdToken(token);
  } catch {
    return null;
  }
}

function parseFacilityCategory(value: string | undefined): FacilityCategory | null {
  const normalized = value?.trim().toUpperCase();

  if (normalized === "GYM" || normalized === "COURT") {
    return normalized;
  }

  return null;
}

function parseFacilitySource(value: string | undefined): FacilitySource | null {
  const normalized = value?.trim().toUpperCase();

  if (normalized === "USER_DATA") {
    return "USER_DATA";
  }

  return null;
}

function mapPlacesApiError(error: PlacesApiError) {
  switch (error.code) {
    case "NOT_CONFIGURED":
    case "GOOGLE_CONFIGURATION_ERROR":
      return {
        status: 503,
        message: "Live facility details are not available right now.",
      };
    case "QUOTA_EXCEEDED":
      return {
        status: 429,
        message: "Google Places quota exceeded. Please try again later.",
      };
    case "NOT_FOUND":
      return {
        status: 404,
        message: "Facility details were not found.",
      };
    case "INVALID_PLACE_ID":
    case "INVALID_REQUEST":
      return {
        status: 400,
        message: "Invalid facility reference.",
      };
    case "GOOGLE_TIMEOUT":
      return {
        status: 504,
        message: "Facility details request timed out. Please try again.",
      };
    default:
      return {
        status: 502,
        message: "Unable to load facility details right now.",
      };
  }
}

// ----------------------------------
// Basic server test
// ----------------------------------

app.get("/", (c) => {
  return c.json({
    success: true,
    message: "Let's Play API is running!",
  });
});

// ----------------------------------
// Test PostgreSQL database connection
// ----------------------------------

app.get("/health/db", async (c) => {
  try {
    const result = await pool.query(
      "SELECT NOW() AS database_time"
    );

    return c.json({
      success: true,
      message: "PostgreSQL database connected successfully!",
      databaseTime: result.rows[0].database_time,
    });
  } catch (error) {
    console.error("Database connection error:", error);

    return c.json(
      {
        success: false,
        message: "Database connection failed",
      },
      500
    );
  }
});

// ----------------------------------
// Get Logged-in User Profile
// ----------------------------------

app.get("/api/auth/me", async (c) => {
  try {
    const authorization = c.req.header("Authorization");

    if (!authorization?.startsWith("Bearer ")) {
      return c.json(
        {
          success: false,
          message: "Authentication token missing.",
        },
        401
      );
    }

    const token = authorization.slice(7).trim();

    const decoded = await adminAuth.verifyIdToken(token);

    // Fetch the profile belonging to this Firebase UID
    const users = await pool.query(
      `SELECT
        firebase_uid,
        username,
        email,
        phone_number,
        occupation,
        favourite_sport,
        location,
        marital_status,
        gender,
        profile_picture,
        is_active,
        created_at,
        updated_at
      FROM users
      WHERE firebase_uid = $1
      LIMIT 1`,
      [decoded.uid]
    );

    if (users.rows.length === 0) {
      return c.json(
        {
          success: false,
          message: "No registered profile found for this account.",
        },
        404
      );
    }

    const user = users.rows[0];

    if (!user.is_active) {
      return c.json(
        {
          success: false,
          message: "Your account is currently inactive.",
        },
        403
      );
    }

    const requiredProfileFields = [
      user.username,
      user.email,
      user.phone_number,
      user.occupation,
      user.favourite_sport,
      user.location,
      user.gender,
    ];
    const profileComplete = requiredProfileFields.every(
      (value) => typeof value === "string" && value.trim().length > 0
    );

    return c.json({
      success: true,
      message: "User profile fetched successfully.",
      user,
      profileComplete,
    });
  } catch (error) {
    console.error("Profile fetch error:", error);

    return c.json(
      {
        success: false,
        message: "Unable to fetch user profile.",
      },
      500
    );
  }
});

app.put("/api/auth/profile", async (c) => {
  try {
    const authorization = c.req.header("Authorization");
    if (!authorization?.startsWith("Bearer ")) return c.json({ success: false, message: "Authentication token missing." }, 401);
    const decoded = await adminAuth.verifyIdToken(authorization.slice(7).trim());
    const body = await c.req.json<Record<string, unknown>>();
    const existing = await pool.query("SELECT username, email, phone_number, profile_picture FROM users WHERE firebase_uid = $1 LIMIT 1", [decoded.uid]);
    const current = existing.rows[0];
    const username = String(current?.username || body.username || decoded.name || "Player").trim();
    const email = current?.email ?? decoded.email ?? "";
    const phone = current?.phone_number ?? decoded.phone_number ?? "";
    const profilePicture = typeof body.profile_picture === "string" ? body.profile_picture : null;
    if (profilePicture && profilePicture.length > 4_200_000) return c.json({ success: false, message: "Choose an image smaller than 3 MB." }, 400);
    const result = await pool.query(
      `INSERT INTO users (firebase_uid, username, email, phone_number, occupation, favourite_sport, location, marital_status, gender, profile_picture)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       ON CONFLICT (firebase_uid) DO UPDATE SET occupation=EXCLUDED.occupation, favourite_sport=EXCLUDED.favourite_sport,
       location=EXCLUDED.location, marital_status=EXCLUDED.marital_status, gender=EXCLUDED.gender,
       profile_picture=EXCLUDED.profile_picture, updated_at=NOW()
       RETURNING username,email,phone_number,occupation,favourite_sport,location,marital_status,gender,profile_picture,created_at`,
      [decoded.uid, username, email, phone, body.occupation || null, body.favourite_sport || null, body.location || null,
       body.marital_status || null, body.gender || null, profilePicture]
    );
    return c.json({ success: true, user: result.rows[0] });
  } catch (error) {
    console.error("Profile update error:", error);
    return c.json({ success: false, message: "Unable to save your profile." }, 500);
  }
});

// ----------------------------------
// User Registration
// ----------------------------------

app.post("/api/auth/register", async (c) => {
  try {
    // 1. Verify Firebase ID token
    const authorization = c.req.header("Authorization");

    if (!authorization?.startsWith("Bearer ")) {
      return c.json(
        {
          success: false,
          message: "Authentication token missing.",
        },
        401
      );
    }

    const token = authorization.slice(7).trim();

    if (!token) {
      return c.json(
        {
          success: false,
          message: "Invalid authentication token.",
        },
        401
      );
    }

    const decoded = await adminAuth.verifyIdToken(token);

    // 2. Read request body
    const body = await c.req.json<RegisterBody>();

    const username = body.username?.trim();
    const phone = body.phone?.trim();
    const occupation = body.occupation?.trim();
    const sports = body.sports?.trim();
    const location = body.location?.trim();
    const gender = body.gender?.trim();
    const maritalStatus = body.maritalStatus?.trim() || null;
    const email = decoded.email?.trim() || body.email?.trim() || "";

    // 3. Validate required fields
    if (
      !username ||
      !email ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      !phone ||
      !occupation ||
      !sports ||
      !location ||
      !gender
    ) {
      return c.json(
        {
          success: false,
          message: "Please fill in all required fields.",
        },
        400
      );
    }

    // 4. Prefer a verified Firebase email; phone sign-ins supply an email in
    // the authenticated profile-completion form.
    // 5. Save user profile in PostgreSQL
    await pool.query(
      `INSERT INTO users (
        firebase_uid,
        username,
        email,
        phone_number,
        occupation,
        favourite_sport,
        location,
        marital_status,
        gender,
        profile_picture
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      ON CONFLICT (firebase_uid)
      DO UPDATE SET
        username = EXCLUDED.username,
        email = EXCLUDED.email,
        phone_number = EXCLUDED.phone_number,
        occupation = EXCLUDED.occupation,
        favourite_sport = EXCLUDED.favourite_sport,
        location = EXCLUDED.location,
        marital_status = EXCLUDED.marital_status,
        gender = EXCLUDED.gender,
        profile_picture = COALESCE(users.profile_picture, EXCLUDED.profile_picture),
        updated_at = NOW()`,
      [
        decoded.uid,
        username,
        email,
        phone,
        occupation,
        sports,
        location,
        maritalStatus,
        gender,
        null,
      ]
    );

    // 6. Return success
    return c.json({
      success: true,
      message: "Registration completed successfully!",
      uid: decoded.uid,
    });
  } catch (error) {
    console.error("Registration error:", error);

    return c.json(
      {
        success: false,
        message: "Registration failed. Please try again.",
      },
      500
    );
  }
});

// ----------------------------------
// Nearby gyms and courts (nearest 10)
// ----------------------------------

app.get("/api/facilities/nearby", async (c) => {
  const decoded = await verifyRequestAuth(c.req.header("Authorization"));

  if (!decoded) {
    return c.json(
      {
        success: false,
        message: "Authentication required.",
      },
      401
    );
  }

  const category = parseFacilityCategory(c.req.query("category"));

  if (!category) {
    return c.json(
      {
        success: false,
        message: "Category must be gym or court.",
      },
      400
    );
  }

  const userLocation = parseCoordinates(
    c.req.query("lat"),
    c.req.query("lng")
  );

  if (!userLocation) {
    return c.json(
      {
        success: false,
        message: "Valid latitude and longitude are required.",
      },
      400
    );
  }

  try {
    const result = await discoverFacilities({ category, userLocation });

    return c.json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error(
      "Facility discovery error:",
      error instanceof Error ? error.message : "unknown error"
    );

    return c.json(
      {
        success: false,
        message: "Unable to search nearby facilities right now.",
      },
      500
    );
  }
});

// ----------------------------------
// On-demand facility details
// ----------------------------------

app.get("/api/facilities/details", async (c) => {
  const decoded = await verifyRequestAuth(c.req.header("Authorization"));

  if (!decoded) {
    return c.json(
      {
        success: false,
        message: "Authentication required.",
      },
      401
    );
  }

  const id = c.req.query("id")?.trim() ?? "";
  const source = parseFacilitySource(c.req.query("source"));
  const category = parseFacilityCategory(c.req.query("category"));
  const userLocation = parseCoordinates(
    c.req.query("lat"),
    c.req.query("lng")
  );

  if (!id || id.length > 255) {
    return c.json(
      {
        success: false,
        message: "A valid facility ID is required.",
      },
      400
    );
  }

  if (source !== "USER_DATA" || !category || !userLocation) {
    return c.json(
      {
        success: false,
        message: "Valid category, source, latitude and longitude are required.",
      },
      400
    );
  }

  try {
    const facility = await getFacilityDetails({
      id,
      source,
      category,
      userLocation,
    });

    if (!facility) {
      return c.json(
        {
          success: false,
          message: "Facility details were not found.",
        },
        404
      );
    }

    return c.json({
      success: true,
      facility,
    });
  } catch (error) {
    if (error instanceof PlacesApiError) {
      console.error(`Facility details unavailable (${error.code}).`);
      const mapped = mapPlacesApiError(error);

      return c.json(
        {
          success: false,
          message: mapped.message,
        },
        mapped.status as 400 | 404 | 429 | 502 | 503 | 504
      );
    }

    console.error(
      "Facility details error:",
      error instanceof Error ? error.message : "unknown error"
    );

    return c.json(
      {
        success: false,
        message: "Unable to load facility details right now.",
      },
      500
    );
  }
});

// ----------------------------------
// Server-side Google Places photo proxy
// ----------------------------------

app.get("/api/places/photo", async (c) => {
  const photoName = c.req.query("name")?.trim() ?? "";

  if (!isValidPhotoResourceName(photoName)) {
    return c.json(
      {
        success: false,
        message: "Invalid photo reference.",
      },
      400
    );
  }

  if (!isGooglePlacesConfigured()) {
    return c.json(
      {
        success: false,
        message: "Facility photo is unavailable.",
      },
      503
    );
  }

  const requestedWidth = Number(c.req.query("maxWidthPx") ?? "800");
  const maxWidthPx = Number.isFinite(requestedWidth) ? requestedWidth : 800;

  try {
    const photo = await fetchPlacePhoto(photoName, maxWidthPx);

    return new Response(photo.data, {
      status: 200,
      headers: {
        "Content-Type": photo.contentType,
        "Content-Length": String(photo.data.byteLength),
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch (error) {
    if (error instanceof PlacesApiError) {
      console.error(`Facility photo unavailable (${error.code}).`);
      return c.json(
        {
          success: false,
          message: "Facility photo is unavailable.",
        },
        error.httpStatus === 404 ? 404 : 502
      );
    }

    return c.json(
      {
        success: false,
        message: "Facility photo is unavailable.",
      },
      502
    );
  }
});

// ----------------------------------
// Record a booking request for a gym or court
// ----------------------------------

app.post("/api/bookings", async (c) => {
  const decoded = await verifyRequestAuth(c.req.header("Authorization"));

  if (!decoded) {
    return c.json(
      {
        success: false,
        message: "Authentication required.",
      },
      401
    );
  }

  let body: Record<string, unknown>;

  try {
    body = (await c.req.json()) as Record<string, unknown>;
  } catch {
    return c.json(
      {
        success: false,
        message: "Invalid request body.",
      },
      400
    );
  }

  const facilityId =
    typeof body.facilityId === "string" ? body.facilityId.trim() : "";
  const facilityName =
    typeof body.facilityName === "string" ? body.facilityName.trim() : "";
  const facilityCategory =
    typeof body.facilityCategory === "string"
      ? body.facilityCategory.trim().toUpperCase()
      : "";

  if (
    !facilityId ||
    facilityId.length > 255 ||
    !facilityName ||
    facilityName.length > 255 ||
    (facilityCategory !== "GYM" && facilityCategory !== "COURT")
  ) {
    return c.json(
      {
        success: false,
        message: "Valid facility ID, name and category are required.",
      },
      400
    );
  }

  try {
    await ensureBookingsTable();

    // The user identity always comes from the verified Firebase token.
    // Any user ID supplied by the frontend is intentionally ignored.
    const userResult = await pool.query(
      `SELECT firebase_uid
       FROM public.users
       WHERE firebase_uid = $1 AND is_active = TRUE
       LIMIT 1`,
      [decoded.uid]
    );

    if (userResult.rows.length === 0) {
      return c.json(
        {
          success: false,
          message: "No active user profile was found for this account.",
        },
        403
      );
    }

    const bookingResult = await pool.query(
      `INSERT INTO public.bookings (
        user_id,
        facility_id,
        facility_name,
        facility_category,
        status
      )
      VALUES ($1, $2, $3, $4, 'CONFIRMED')
      RETURNING
        id,
        user_id,
        facility_id,
        facility_name,
        facility_category,
        status,
        created_at`,
      [decoded.uid, facilityId, facilityName, facilityCategory]
    );

    const booking = bookingResult.rows[0];

    return c.json(
      {
        success: true,
        message: "Booking request received.",
        booking: {
          id: Number(booking.id),
          userId: booking.user_id,
          facilityId: booking.facility_id,
          facilityName: booking.facility_name,
          facilityCategory: booking.facility_category,
          status: booking.status,
          createdAt: booking.created_at,
        },
      },
      201
    );
  } catch (error) {
    console.error(
      "Booking request error:",
      error instanceof Error ? error.message : "unknown error"
    );

    return c.json(
      {
        success: false,
        message: "Unable to send your booking request. Please try again.",
      },
      500
    );
  }
});

// ----------------------------------
// Trainers and players
// ----------------------------------

function parsePeoplePage(value: string | undefined): number | null {
  const page = Number(value ?? "1");
  return Number.isSafeInteger(page) && page >= 1 && page <= 10000 ? page : null;
}

app.get("/api/trainers", async (c) => {
  const decoded = await verifyRequestAuth(c.req.header("Authorization"));
  if (!decoded) return c.json({ success: false, message: "Authentication required." }, 401);
  const page = parsePeoplePage(c.req.query("page"));
  if (page === null) return c.json({ success: false, message: "Page must be a positive whole number." }, 400);
  try {
    await ensureTrainerPlayerTables();
    return c.json({ success: true, ...(await getTrainerPage(page)) });
  } catch (error) {
    console.error("Trainer list error:", error instanceof Error ? error.message : "unknown error");
    return c.json({ success: false, message: "Unable to load trainers right now." }, 500);
  }
});

app.get("/api/players", async (c) => {
  const decoded = await verifyRequestAuth(c.req.header("Authorization"));
  if (!decoded) return c.json({ success: false, message: "Authentication required." }, 401);
  const page = parsePeoplePage(c.req.query("page"));
  if (page === null) return c.json({ success: false, message: "Page must be a positive whole number." }, 400);
  try {
    await ensureTrainerPlayerTables();
    return c.json({ success: true, ...(await getPlayerPage(page)) });
  } catch (error) {
    console.error("Player list error:", error instanceof Error ? error.message : "unknown error");
    return c.json({ success: false, message: "Unable to load players right now." }, 500);
  }
});

app.get("/api/players/:id/conversation", async (c) => {
  const decoded = await verifyRequestAuth(c.req.header("Authorization"));
  if (!decoded) return c.json({ success: false, message: "Authentication required." }, 401);
  const playerId = c.req.param("id").trim();
  if (!playerId || playerId.length > 100) return c.json({ success: false, message: "Invalid player." }, 400);
  try {
    await ensureTrainerPlayerTables();
    const conversation = await getPlayerConversation(decoded.uid, playerId);
    if (!conversation) return c.json({ success: false, message: "Player not found." }, 404);
    return c.json({ success: true, ...conversation });
  } catch (error) {
    console.error("Player conversation error:", error instanceof Error ? error.message : "unknown error");
    return c.json({ success: false, message: "Unable to load this conversation right now." }, 500);
  }
});

app.post("/api/players/:id/messages", async (c) => {
  const decoded = await verifyRequestAuth(c.req.header("Authorization"));
  if (!decoded) return c.json({ success: false, message: "Authentication required." }, 401);
  const playerId = c.req.param("id").trim();
  if (!playerId || playerId.length > 100) return c.json({ success: false, message: "Invalid player." }, 400);
  let body: { message?: unknown; recentReplies?: unknown };
  try { body = await c.req.json<{ message?: unknown; recentReplies?: unknown }>(); }
  catch { return c.json({ success: false, message: "A message is required." }, 400); }
  if (typeof body.message !== "string" || !body.message.trim() || body.message.trim().length > 4000) {
    return c.json({ success: false, message: "Message must contain 1 to 4000 characters." }, 400);
  }
  try {
    await ensureTrainerPlayerTables();
    const result = await sendPlayerMessage(decoded.uid, playerId, body.message.trim(), body.recentReplies);
    if (!result) return c.json({ success: false, message: "Player not found." }, 404);
    return c.json({ success: true, ...result }, 201);
  } catch (error) {
    console.error("Player message error:", error instanceof Error ? error.message : "unknown error");
    return c.json({ success: false, message: "Unable to send this message right now." }, 500);
  }
});

app.post("/api/trainers/:id/select", async (c) => {
  const decoded = await verifyRequestAuth(c.req.header("Authorization"));
  if (!decoded) return c.json({ success: false, message: "Authentication required." }, 401);
  const trainerId = c.req.param("id").trim();
  if (!trainerId || trainerId.length > 100) return c.json({ success: false, message: "Invalid trainer." }, 400);
  let selectionSaved = false;
  try {
    await ensureTrainerPlayerTables();
    const inserted = await selectTrainer(decoded.uid, trainerId);
    if (!inserted) {
      const trainer = await pool.query("SELECT 1 FROM public.trainers WHERE id = $1 LIMIT 1", [trainerId]);
      if (!trainer.rows.length) return c.json({ success: false, message: "Trainer not found." }, 404);
    }
    selectionSaved = true;
    const alreadySent = await hasSelectionEmailBeenSent(decoded.uid, "trainer", trainerId);
    if (!alreadySent) {
      const context = await getSelectionEmailContext(decoded.uid, "trainer", trainerId);
      if (!context) return c.json({ success: false, message: "Trainer or your profile could not be found." }, 404);
      await sendSelectionNotice({ ...context, selectedKind: "trainer", selectedName: context.targetName, selectedDetails: context.targetDetails, recipientEmail: context.targetEmail });
      await markSelectionEmailSent(decoded.uid, "trainer", trainerId);
    }
    return c.json({ success: true, alreadySelected: !inserted, notificationSent: true, message: inserted ? "Trainer selected. A notification has been sent." : "You already selected this trainer. A notification has been sent." }, inserted ? 201 : 200);
  } catch (error) {
    console.error("Trainer selection error:", error instanceof Error ? error.message : "unknown error");
    if (selectionSaved) {
      return c.json({ success: true, alreadySelected: true, notificationSent: false, message: "Your selection was saved. The email notification could not be sent; please check the server mail settings." });
    }
    return c.json({ success: false, message: "Unable to save this selection right now." }, 500);
  }
});

app.post("/api/players/:id/select", async (c) => {
  const decoded = await verifyRequestAuth(c.req.header("Authorization"));
  if (!decoded) return c.json({ success: false, message: "Authentication required." }, 401);
  const playerId = c.req.param("id").trim();
  if (!playerId || playerId.length > 100) return c.json({ success: false, message: "Invalid player." }, 400);
  let selectionSaved = false;
  try {
    await ensureTrainerPlayerTables();
    const inserted = await selectPlayer(decoded.uid, playerId);
    if (!inserted) {
      const player = await pool.query("SELECT 1 FROM public.players WHERE id = $1 LIMIT 1", [playerId]);
      if (!player.rows.length) return c.json({ success: false, message: "Player not found." }, 404);
    }
    selectionSaved = true;
    const alreadySent = await hasSelectionEmailBeenSent(decoded.uid, "player", playerId);
    if (!alreadySent) {
      const context = await getSelectionEmailContext(decoded.uid, "player", playerId);
      if (!context) return c.json({ success: false, message: "Player or your profile could not be found." }, 404);
      await sendSelectionNotice({ ...context, selectedKind: "player", selectedName: context.targetName, selectedDetails: context.targetDetails, recipientEmail: context.targetEmail });
      await markSelectionEmailSent(decoded.uid, "player", playerId);
    }
    return c.json({ success: true, alreadySelected: !inserted, notificationSent: true, message: inserted ? "Player selected. A notification has been sent." : "You already selected this player. A notification has been sent." }, inserted ? 201 : 200);
  } catch (error) {
    console.error("Player selection error:", error instanceof Error ? error.message : "unknown error");
    if (selectionSaved) {
      return c.json({ success: true, alreadySelected: true, notificationSent: false, message: "Your selection was saved. The email notification could not be sent; please check the server mail settings." });
    }
    return c.json({ success: false, message: "Unable to save this selection right now." }, 500);
  }
});

app.get("/api/trainers/:id/conversation", async (c) => {
  const decoded = await verifyRequestAuth(c.req.header("Authorization"));
  if (!decoded) return c.json({ success: false, message: "Authentication required." }, 401);
  const trainerId = c.req.param("id").trim();
  if (!trainerId || trainerId.length > 100) return c.json({ success: false, message: "Invalid trainer." }, 400);
  try {
    await ensureTrainerPlayerTables();
    const conversation = await getTrainerConversation(decoded.uid, trainerId);
    if (!conversation) return c.json({ success: false, message: "Trainer not found." }, 404);
    return c.json({ success: true, ...conversation });
  } catch (error) {
    console.error("Trainer conversation error:", error instanceof Error ? error.message : "unknown error");
    return c.json({ success: false, message: "Unable to load this conversation right now." }, 500);
  }
});

app.post("/api/trainers/:id/messages", async (c) => {
  const decoded = await verifyRequestAuth(c.req.header("Authorization"));
  if (!decoded) return c.json({ success: false, message: "Authentication required." }, 401);
  const trainerId = c.req.param("id").trim();
  if (!trainerId || trainerId.length > 100) return c.json({ success: false, message: "Invalid trainer." }, 400);
  let body: { message?: unknown; recentReplies?: unknown };
  try {
    body = await c.req.json<{ message?: unknown; recentReplies?: unknown }>();
  } catch {
    return c.json({ success: false, message: "A message is required." }, 400);
  }
  if (typeof body.message !== "string" || !body.message.trim() || body.message.trim().length > 4000) {
    return c.json({ success: false, message: "Message must contain 1 to 4000 characters." }, 400);
  }
  try {
    await ensureTrainerPlayerTables();
    const result = await sendTrainerMessage(decoded.uid, trainerId, body.message.trim(), body.recentReplies);
    if (!result) return c.json({ success: false, message: "Trainer not found." }, 404);
    return c.json({ success: true, ...result }, 201);
  } catch (error) {
    console.error("Trainer message error:", error instanceof Error ? error.message : "unknown error");
    return c.json({ success: false, message: "Unable to send this message right now." }, 500);
  }
});

// ----------------------------------
// Contact Us form (saved to PostgreSQL + emailed to the support inbox)
// ----------------------------------

const CONTACT_SUBJECTS = {
  GENERAL_ENQUIRY: "General Enquiry",
  SUPPORT: "Support",
  FEEDBACK: "Feedback",
  COMPLAINT: "Complaint",
} as const;

type ContactSubjectCode = keyof typeof CONTACT_SUBJECTS;

app.post("/api/contact", async (c) => {
  const decoded = await verifyRequestAuth(c.req.header("Authorization"));

  if (!decoded) {
    return c.json({ success: false, message: "Authentication required." }, 401);
  }

  let body: { name?: unknown; email?: unknown; subject?: unknown; message?: unknown; website?: unknown };

  try {
    body = await c.req.json<typeof body>();
  } catch {
    return c.json({ success: false, message: "Invalid request body." }, 400);
  }

  // Honeypot: real users never fill the hidden "website" field. Accept
  // silently so bots get no signal, but store and send nothing.
  if (typeof body.website === "string" && body.website.trim()) {
    return c.json({ success: true, message: "Message received. Thank you!", emailSent: false }, 201);
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";
  const subjectCode =
    typeof body.subject === "string" && body.subject in CONTACT_SUBJECTS
      ? (body.subject as ContactSubjectCode)
      : null;

  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  if (!name || name.length > 100) {
    return c.json({ success: false, message: "Please enter your name (up to 100 characters)." }, 400);
  }
  if (!emailValid || email.length > 254) {
    return c.json({ success: false, message: "Please enter a valid email address." }, 400);
  }
  if (!subjectCode) {
    return c.json({ success: false, message: "Please choose a subject." }, 400);
  }
  if (!message || message.length > 4000) {
    return c.json({ success: false, message: "Please write a message (up to 4000 characters)." }, 400);
  }

  try {
    await ensureContactMessagesTable();

    const inserted = await pool.query<{ id: string }>(
      `INSERT INTO public.contact_messages (name, email, subject, message, submitted_by)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id`,
      [name, email, subjectCode, message, decoded.uid]
    );

    let emailSent = false;
    try {
      await sendContactMessage({
        fromName: name,
        fromEmail: email,
        subjectLabel: CONTACT_SUBJECTS[subjectCode],
        message,
      });
      emailSent = true;
    } catch (error) {
      // The message is safely stored even if mail delivery is unavailable.
      console.error(
        "Contact email delivery failed:",
        error instanceof Error ? error.message : "unknown error"
      );
    }

    return c.json(
      {
        success: true,
        message: "Message received. Thank you — we'll get back to you by email.",
        emailSent,
        id: Number(inserted.rows[0]!.id),
      },
      201
    );
  } catch (error) {
    console.error(
      "Contact message error:",
      error instanceof Error ? error.message : "unknown error"
    );
    return c.json({ success: false, message: "Unable to send your message right now. Please try again." }, 500);
  }
});

// ----------------------------------
// Start Server
// ----------------------------------

const port = Number(process.env.PORT) || 4000;

serve({
  fetch: app.fetch,
  port,
});

void ensureBookingsTable().catch((error) => {
  console.error(
    "Booking request schema initialization failed:",
    error instanceof Error ? error.message : "unknown error"
  );
});

void ensureTrainerPlayerTables().catch((error) => {
  console.error("Trainer/player schema initialization failed:", error instanceof Error ? error.message : "unknown error");
});

void ensureContactMessagesTable().catch((error) => {
  console.error("Contact messages schema initialization failed:", error instanceof Error ? error.message : "unknown error");
});

console.log(`Let's Play API running on port ${port}`);
