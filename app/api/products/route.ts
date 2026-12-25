import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const result = await query<{
      id: string;
      name: string;
      description: string | null;
      category: string;
      price: string;
      image_url: string | null;
      stock_quantity: number;
    }>(
      `SELECT id, name, description, category, price::text, image_url, stock_quantity
       FROM products
       WHERE is_active = TRUE
       ORDER BY created_at DESC
       LIMIT 100`
    );
    return NextResponse.json({ products: result.rows });
  } catch {
    return NextResponse.json(
      { error: "Product catalogue is temporarily unavailable." },
      { status: 503 }
    );
  }
}
