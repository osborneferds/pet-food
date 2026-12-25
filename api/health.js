import { sql } from "../lib/db.js";
import { send, methodNotAllowed } from "../lib/http.js";

export default async function handler(req, res) {
  if (req.method !== "GET") return methodNotAllowed(res, ["GET"]);
  try {
    const rows = await sql`SELECT NOW() AS database_time`;
    return send(res, 200, { status: "ok", database: "connected", timestamp: rows[0].database_time });
  } catch {
    return send(res, 503, { status: "unavailable", database: "disconnected" });
  }
}