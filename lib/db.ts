import { Pool } from "pg";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is missing");
}

// Log the username from DATABASE_URL for debugging (do not log the password)
try {
  const parsed = new URL(process.env.DATABASE_URL);
  console.log("[db] DATABASE_URL user:", parsed.username);
} catch (err) {
  console.warn("[db] Failed to parse DATABASE_URL for debug output");
}

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});
