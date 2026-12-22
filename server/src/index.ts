
import "dotenv/config";

import { Hono } from "hono";
import { cors } from "hono/cors";
import { serve } from "@hono/node-server";

import { adminAuth } from "./lib/firebase-admin";
import { pool } from "./lib/db";

// ----------------------------------
// Types
// ----------------------------------

interface RegisterBody {
  username: string;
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
    origin: "http://localhost:3000",
    allowMethods: ["GET", "POST", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
  })
);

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

    return c.json({
      success: true,
      message: "User profile fetched successfully.",
      user,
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

    // 3. Validate required fields
    if (
      !username ||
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

    // 4. Ensure Firebase provides a verified email when available
    const email = decoded.email ?? null;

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
        gender
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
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
// Start Server
// ----------------------------------

const port = Number(process.env.PORT) || 4000;

serve({
  fetch: app.fetch,
  port,
});

console.log(`Let's Play API running on port ${port}`);
