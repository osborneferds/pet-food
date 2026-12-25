import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { pool, query } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const productSchema = z.object({
  name: z.string().trim().min(2).max(180),
  sku: z.string().trim().max(64).optional().nullable(),
  description: z.string().max(5000).optional().nullable(),
  category: z.enum(["Dogs", "Cats", "Birds", "Other"]),
  price: z.coerce.number().finite().min(0).max(9999999999),
  costPrice: z.coerce.number().finite().min(0).max(9999999999).default(0),
  stockQuantity: z.coerce.number().int().min(0).max(10000000).default(0),
  lowStockThreshold: z.coerce.number().int().min(0).max(10000000).default(5),
  imageUrl: z.string().url().max(2048).optional().nullable()
});

export async function GET() {
  if (!await requireAdmin()) return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  try {
    const result = await query(
      `SELECT id, sku, name, description, category, price::text, cost_price::text,
              stock_quantity, low_stock_threshold, image_url, is_active, created_at
       FROM products ORDER BY created_at DESC LIMIT 500`
    );
    return NextResponse.json({ products: result.rows });
  } catch (error) {
    console.error("Admin product listing failed", error);
    return NextResponse.json({ error: "Could not load products." }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Administrator access required." }, { status: 403 });

  const parsed = productSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Product details are invalid." }, { status: 400 });

  const p = parsed.data;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const inserted = await client.query(
      `INSERT INTO products (sku, name, description, category, price, cost_price, stock_quantity, low_stock_threshold, image_url)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       RETURNING id, sku, name, category, price::text, stock_quantity`,
      [p.sku || null, p.name, p.description || null, p.category, p.price.toFixed(2), p.costPrice.toFixed(2), p.stockQuantity, p.lowStockThreshold, p.imageUrl || null]
    );
    const product = inserted.rows[0];
    if (p.stockQuantity > 0) {
      await client.query(
        "INSERT INTO inventory_movements (product_id, quantity_change, reason, note, created_by) VALUES ($1,$2,'initial_stock','Initial product stock',$3)",
        [product.id, p.stockQuantity, admin.id]
      );
    }
    await client.query(
      "INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, details) VALUES ($1,'product.created','product',$2,$3)",
      [admin.id, product.id, JSON.stringify({ name: p.name, stockQuantity: p.stockQuantity })]
    );
    await client.query("COMMIT");
    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    await client.query("ROLLBACK");
    if ((error as { code?: string })?.code === "23505") return NextResponse.json({ error: "That SKU is already in use." }, { status: 409 });
    console.error("Product creation failed", error);
    return NextResponse.json({ error: "Could not create product." }, { status: 503 });
  } finally {
    client.release();
  }
}
