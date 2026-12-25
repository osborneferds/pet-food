import bcrypt from "bcryptjs";
import { neon } from "@neondatabase/serverless";
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL before running this script.");
const rl = createInterface({ input, output });
try {
  const email = (await rl.question("Administrator email: ")).trim().toLowerCase();
  const password = await rl.question("Administrator password (minimum 14 characters): ");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter a valid email.");
  if (password.length < 14) throw new Error("Use a password with at least 14 characters.");
  const hash = await bcrypt.hash(password, 12);
  const sql = neon(process.env.DATABASE_URL);
  await sql`
    INSERT INTO users (email, password_hash, role)
    VALUES (${email}, ${hash}, 'admin')
    ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, role = 'admin', is_active = TRUE
  `;
  console.log("Administrator account created or updated.");
} finally {
  rl.close();
}