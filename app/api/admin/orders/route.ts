import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { pool, query } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const updateSchema = z.object({
  orderId: z.string().uuid(),
  orderStatus: z.enum(["pending", "confirmed", "preparing", "ready_to_ship", "shipped", "delivered", "cancelled"]).optional(),
  paymentStatus: z.enum(["pending", "paid", "failed"]).optional()
}).refine(value => Boolean(value.orderStatus || value.paymentStatus), {
  message: "Provide an order or payment status to update."
});

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Administrator access required." }, { status: 403 });

  try {
    const result = await query(
      `SELECT o.id, o.order_number, o.customer_name, o.customer_email, o.customer_phone,
              o.shipping_address, o.subtotal::text, o.shipping_fee::text, o.total::text,
              o.payment_method, o.payment_status, o.order_status, o.created_at,
              COALESCE(json_agg(json_build_object(
                'productName', oi.product_name, 'quantity', oi.quantity,
                'unitPrice', oi.unit_price::text, 'lineTotal', oi.line_total::text
              )) FILTER (WHERE oi.id IS NOT NULL), '[]'::json) AS items
       FROM orders o LEFT JOIN order_items oi ON oi.order_id = o.id
       GROUP BY o.id ORDER BY o.created_at DESC LIMIT 250`
    );
    return NextResponse.json({ orders: result.rows });
  } catch (error) {
    console.error("Admin order listing failed", error);
    return NextResponse.json({ error: "Could not load orders." }, { status: 503 });
  }
}

export async function PATCH(request: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Administrator access required." }, { status: 403 });

  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid order update." }, { status: 400 });

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const currentResult = await client.query(
      "SELECT id, order_number, order_status, payment_status, payment_method FROM orders WHERE id = $1 FOR UPDATE",
      [parsed.data.orderId]
    );
    const current = currentResult.rows[0];
    if (!current) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    const allowedNext: Record<string, string[]> = {
      pending: ["confirmed", "cancelled"],
      confirmed: ["preparing", "cancelled"],
      preparing: ["ready_to_ship", "cancelled"],
      ready_to_ship: ["shipped", "cancelled"],
      shipped: ["delivered"],
      delivered: [],
      cancelled: []
    };
    if (parsed.data.orderStatus && parsed.data.orderStatus !== current.order_status &&
        !allowedNext[current.order_status]?.includes(parsed.data.orderStatus)) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "That order status transition is not allowed." }, { status: 409 });
    }
    if (current.payment_status === "refunded" && parsed.data.paymentStatus) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Refunded payment records are locked." }, { status: 409 });
    }
    if (parsed.data.orderStatus === "cancelled" && current.order_status !== "cancelled" && current.payment_status === "paid") {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "A paid order cannot be cancelled until its payment is refunded through the payment provider." }, { status: 409 });
    }
    if (parsed.data.paymentStatus === "paid" && current.payment_method !== "cod") {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Online payments must be confirmed by a verified payment webhook." }, { status: 409 });
    }

    const nextOrderStatus = parsed.data.orderStatus ?? current.order_status;
    const nextPaymentStatus = parsed.data.paymentStatus ?? current.payment_status;

    if (nextOrderStatus === "cancelled" && current.order_status !== "cancelled") {
      const items = await client.query(
        "SELECT product_id, quantity FROM order_items WHERE order_id = $1 AND product_id IS NOT NULL",
        [current.id]
      );
      for (const item of items.rows) {
        await client.query(
          "UPDATE products SET stock_quantity = stock_quantity + $1, updated_at = NOW() WHERE id = $2",
          [item.quantity, item.product_id]
        );
        await client.query(
          `INSERT INTO inventory_movements (product_id, quantity_change, reason, reference_id, note, created_by)
           VALUES ($1,$2,'order_cancelled',$3,$4,$5)`,
          [item.product_id, item.quantity, current.id, `Restock after cancellation of order #${current.order_number}`, admin.id]
        );
      }
    }

    const updated = await client.query(
      `UPDATE orders SET order_status = $1, payment_status = $2, updated_at = NOW()
       WHERE id = $3
       RETURNING id, order_number, order_status, payment_status, updated_at`,
      [nextOrderStatus, nextPaymentStatus, current.id]
    );
    await client.query(
      "INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, details) VALUES ($1,'order.updated','order',$2,$3::jsonb)",
      [admin.id, current.id, JSON.stringify({
        previousOrderStatus: current.order_status, orderStatus: nextOrderStatus,
        previousPaymentStatus: current.payment_status, paymentStatus: nextPaymentStatus
      })]
    );
    await client.query("COMMIT");
    return NextResponse.json({ order: updated.rows[0] });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    console.error("Admin order update failed", error);
    return NextResponse.json({ error: "Could not update order." }, { status: 503 });
  } finally {
    client.release();
  }
}
