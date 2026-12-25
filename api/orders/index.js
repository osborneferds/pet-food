import { z } from "zod";
import { sql } from "../../lib/db.js";
import { getBody, send, methodNotAllowed } from "../../lib/http.js";

const orderSchema = z.object({
  customerName: z.string().trim().min(2).max(160),
  email: z.string().email().max(254),
  phone: z.string().trim().min(7).max(30),
  address: z.string().trim().min(8).max(1000),
  city: z.string().trim().min(2).max(100),
  province: z.string().trim().min(2).max(100),
  postalCode: z.string().trim().min(3).max(12),
  paymentMethod: z.enum(["COD", "GCASH", "CARD"]),
  items: z.array(z.object({
    productId: z.string().uuid(),
    quantity: z.number().int().positive().max(100)
  })).min(1).max(50)
});

export default async function handler(req, res) {
  if (req.method !== "POST") return methodNotAllowed(res, ["POST"]);
  try {
    const parsed = orderSchema.safeParse(await getBody(req));
    if (!parsed.success) return send(res, 400, { error: "Invalid order details.", details: parsed.error.flatten() });
    const d = parsed.data;
    const result = await sql`
      SELECT create_store_order(
        ${JSON.stringify(d.items)}::jsonb,
        ${d.customerName}, ${d.email}, ${d.phone},
        ${d.address}, ${d.city}, ${d.province}, ${d.postalCode},
        ${d.paymentMethod}
      ) AS order_id
    `;
    if (!result[0]?.order_id) return send(res, 409, { error: "Unable to reserve the requested products. Check stock and try again." });
    return send(res, 201, { orderId: result[0].order_id, status: "pending", message: "Order received. The store will confirm availability and delivery." });
  } catch (error) {
    if (error?.code === "P0001") return send(res, 409, { error: error.message });
    return send(res, 500, { error: "Unable to place the order." });
  }
}