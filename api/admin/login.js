import bcrypt from "bcryptjs";
import { sql } from "../../lib/db.js";
import { createSession } from "../../lib/auth.js";
import { getBody, send, methodNotAllowed } from "../../lib/http.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return methodNotAllowed(res, ["POST"]);
  try {
    const body = await getBody(req);
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    if (!email || !password || password.length > 200) return send(res, 400, { error: "Email and password are required." });

    const rows = await sql`SELECT id, email, password_hash, role FROM users WHERE email = ${email} AND role = 'admin' AND is_active = TRUE LIMIT 1`;
    const user = rows[0];
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return send(res, 401, { error: "Invalid email or password." });
    }

    const token = await createSession(user);
    return send(res, 200, { token, user: { id: user.id, email: user.email, role: user.role }, expiresIn: 28800 });
  } catch {
    return send(res, 500, { error: "Unable to sign in." });
  }
}