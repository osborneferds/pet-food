import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { pool, query } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const addressSchema = z.object({
  recipientName: z.string().trim().min(2).max(160),
  phone: z.string().trim().min(7).max(32),
  region: z.string().trim().min(2).max(120),
  province: z.string().trim().min(2).max(120),
  cityMunicipality: z.string().trim().min(2).max(120),
  barangay: z.string().trim().min(2).max(120),
  streetAddress: z.string().trim().min(4).max(500),
  postalCode: z.string().trim().max(12).optional().default("")
});

const checkoutSchema = z.object({
  items: z.array(z.object({
    productId: z.string().uuid(),
    quantity: z.number().int().min(1).max(50)
  })).min(1).max(30),
  shippingAddress: addressSchema,
  notes: z.string().trim().max(1000).optional().default(""),
  paymentMethod: z.literal("cod")
}).refine((value) => new Set(value.items.map((item) => item.productId)).size === value.items.length, {
  message: "Each product can only appear once in the cart."
});

function decimalToCents(value: string) {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(value);
  if (!match) throw new Error("Invalid monetary value returned by database.");
  return Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
}

function configuredShippingCents() {
  const raw = process.env.SHIPPING_FEE_PHP;
  if (!raw || !/^\d+(?:\.\d{1,2})?$/.test(raw)) return null;
  return decimalToCents(raw);
}

export async function GET() {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Sign in to view your orders." }, { status: 401 });

  try {
    const result = await query(
      `SELECT o.id, o.order_number, o.subtotal::text, o.shipping_fee::text, o.total::text,
              o.payment_method, o.payment_status, o.order_status, o.created_at,
              COALESCE(json_agg(json_build_object(
                'productName', oi.product_name, 'sku', oi.sku,
                'quantity', oi.quantity, 'unitPrice', oi.unit_price::text,
                'lineTotal', oi.line_total::text
              )) FILTER (WHERE oi.id IS NOT NULL), '[]'::json) AS items
       FROM orders o
       LEFT JOIN order_items oi ON oi.order_id = o.id
       WHERE o.customer_id = $1
       GROUP BY o.id
       ORDER BY o.created_at DESC
       LIMIT 100`,
      [user.id]
    );
    return NextResponse.json({ orders: result.rows });
  } catch (error) {
    console.error("Customer order listing failed", error);
    return NextResponse.json({ error: "Your orders are temporarily unavailable." }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Sign in before placing an order." }, { status: 401 });

  const parsed = checkoutSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Check your cart and delivery details." }, { status: 400 });

  const shippingCents = configuredShippingCents();
  if (shippingCents === null) {
    return NextResponse.json({ error: "Store shipping fee is not configured. Please contact the store." }, { status: 503 });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const accountResult = await client.query(
      "SELECT id, full_name, email FROM customers WHERE id = $1 AND is_active = TRUE FOR UPDATE",
      [user.id]
    );
    const account = accountResult.rows[0];
    if (!account) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Your account is not active." }, { status: 403 });
    }

    const ids = parsed.data.items.map((item) => item.productId);
    const productsResult = await client.query(
      `SELECT id, sku, name, price::text AS price, stock_quantity
       FROM products WHERE id = ANY($1::uuid[]) AND is_active = TRUE
       ORDER BY id FOR UPDATE`,
      [ids]
    );
    if (productsResult.rows.length !== ids.length) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "One or more products are no longer available." }, { status: 409 });
    }

    const productMap = new Map(productsResult.rows.map((product: {
      id: string; sku: string | null; name: string; price: string; stock_quantity: number;
    }) => [product.id, product]));
    let subtotalCents = 0;
    const orderLines = [];

    for (const requested of parsed.data.items) {
      const product = productMap.get(requested.productId);
      if (!product || product.stock_quantity < requested.quantity) {
        await client.query("ROLLBACK");
        return NextResponse.json({ error: "One or more items do not have enough stock. Refresh your cart." }, { status: 409 });
      }
      const unitCents = decimalToCents(product.price);
      const lineCents = unitCents * requested.quantity;
      subtotalCents += lineCents;
      orderLines.push({ product, quantity: requested.quantity, unitCents, lineCents });
    }

    const totalCents = subtotalCents + shippingCents;
    const address = parsed.data.shippingAddress;
    const shippingSnapshot = {
      recipientName: address.recipientName, phone: address.phone,
      region: address.region, province: address.province,
      cityMunicipality: address.cityMunicipality, barangay: address.barangay,
      streetAddress: address.streetAddress, postalCode: address.postalCode
    };

    const insertedOrder = await client.query(
      `INSERT INTO orders (
        customer_id, customer_name, customer_email, customer_phone, shipping_address,
        subtotal, shipping_fee, total, payment_method, payment_status, order_status, notes
      ) VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7,$8,'cod','pending','pending',$9)
      RETURNING id, order_number, subtotal::text, shipping_fee::text, total::text, order_status, payment_status, created_at`,
      [
        account.id, account.full_name, account.email, address.phone,
        JSON.stringify(shippingSnapshot),
        (subtotalCents / 100).toFixed(2), (shippingCents / 100).toFixed(2),
        (totalCents / 100).toFixed(2), parsed.data.notes || null
      ]
    );
    const order = insertedOrder.rows[0];

    for (const line of orderLines) {
      await client.query(
        `INSERT INTO order_items (order_id, product_id, product_name, sku, quantity, unit_price, line_total)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [order.id, line.product.id, line.product.name, line.product.sku, line.quantity,
          (line.unitCents / 100).toFixed(2), (line.lineCents / 100).toFixed(2)]
      );
      await client.query(
        "UPDATE products SET stock_quantity = stock_quantity - $1, updated_at = NOW() WHERE id = $2",
        [line.quantity, line.product.id]
      );
      await client.query(
        `INSERT INTO inventory_movements (product_id, quantity_change, reason, reference_id, note, created_by)
         VALUES ($1,$2,'online_order',$3,$4,$5)`,
        [line.product.id, -line.quantity, order.id, `Order #${order.order_number}`, account.id]
      );
    }

    await client.query(
      "INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, details) VALUES ($1,'order.placed','order',$2,$3::jsonb)",
      [account.id, order.id, JSON.stringify({ orderNumber: order.order_number, total: order.total, itemCount: orderLines.length })]
    );

    await client.query("COMMIT");
    return NextResponse.json({
      order: { ...order, paymentMethod: "cod", message: "Order received. Payment is due on delivery." }
    }, { status: 201 });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    console.error("Order creation failed", error);
    return NextResponse.json({ error: "We could not place your order. Please try again." }, { status: 503 });
  } finally {
    client.release();
  }
}
