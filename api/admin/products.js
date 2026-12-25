import { z } from "zod";
import { sql } from "../../lib/db.js";
import { requireAdmin } from "../../lib/auth.js";
import { getBody, send, methodNotAllowed } from "../../lib/http.js";

const productSchema = z.object({
  name: z.string().trim().min(2).max(160),
  category: z.enum(["Dogs", "Cats", "Birds", "Other"]),
  description: z.string().max(4000).optional().default(""),
  priceCents: z.number().int().positive().max(100000000),
  costCents: z.number().int().nonnegative().max(100000000).optional().default(0),
  stockQuantity: z.number().int().nonnegative().max(1000000),
  imageUrl: z.string().url().max(2048).optional().or(z.literal("")).default("")
});

export default async function handler(req, res) {
  const admin = await requireAdmin(req);
  if (!admin) return send(res, 401, { error: "Administrator authentication required." });

  if (req.method === "GET") {
    try {
      const rows = await sql`SELECT id, name, category, description, price_cents, cost_cents, image_url, stock_quantity, is_active, created_at FROM products ORDER BY created_at DESC`;
      return send(res, 200, { products: rows });
    } catch {
      return send(res, 500, { error: "Unable to load products." });
    }
  }

  if (req.method === "POST") {
    try {
      const parsed = productSchema.safeParse(await getBody(req));
      if (!parsed.success) return send(res, 400, { error: "Invalid product details.", details: parsed.error.flatten() });
      const p = parsed.data;
      const rows = await sql`
        INSERT INTO products (name, category, description, price_cents, cost_cents, stock_quantity, image_url)
        VALUES (${p.name}, ${p.category}, ${p.description}, ${p.priceCents}, ${p.costCents}, ${p.stockQuantity}, NULLIF(${p.imageUrl}, ''))
        RETURNING id, name, category, description, price_cents, cost_cents, stock_quantity, image_url, is_active
      `;
      return send(res, 201, { product: rows[0] });
    } catch {
      return send(res, 500, { error: "Unable to create product." });
    }
  }

  return methodNotAllowed(res, ["GET", "POST"]);
}