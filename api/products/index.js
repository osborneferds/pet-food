import { sql } from "../../lib/db.js";
import { send, methodNotAllowed } from "../../lib/http.js";

export default async function handler(req, res) {
  if (req.method !== "GET") return methodNotAllowed(res, ["GET"]);
  try {
    const category = typeof req.query.category === "string" ? req.query.category : null;
    const rows = category
      ? await sql`SELECT id, name, category, description, price_cents, image_url, stock_quantity, is_active FROM products WHERE is_active = TRUE AND category = ${category} ORDER BY name`
      : await sql`SELECT id, name, category, description, price_cents, image_url, stock_quantity, is_active FROM products WHERE is_active = TRUE ORDER BY name`;
    return send(res, 200, { products: rows });
  } catch {
    return send(res, 500, { error: "Unable to load products." });
  }
}