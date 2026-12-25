import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { query } from "@/lib/db";
import { createSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128).refine(value => Buffer.byteLength(value, "utf8") <= 72, {
    message: "Password is too long."
  })
});

export async function POST(request: NextRequest) {
  try {
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Invalid email or password." }, { status: 400 });

    const email = parsed.data.email.toLowerCase();
    const ip = request.headers.get("x-real-ip")?.slice(0, 64) || "unknown";
    const attempts = await query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM auth_login_attempts
       WHERE email = $1 AND ip_address = $2 AND attempted_at > NOW() - INTERVAL '15 minutes'`,
      [email, ip]
    );
    if (Number(attempts.rows[0]?.count ?? 0) >= 8) return NextResponse.json({ error: "Too many attempts. Try again in 15 minutes." }, { status: 429 });

    const result = await query<{
      id: string; full_name: string; email: string; password_hash: string;
      role: "customer" | "admin"; is_active: boolean;
    }>("SELECT id, full_name, email, password_hash, role, is_active FROM customers WHERE email = $1 LIMIT 1", [email]);
    const account = result.rows[0];
    if (!account || !account.is_active || !(await bcrypt.compare(parsed.data.password, account.password_hash))) {
      await query("INSERT INTO auth_login_attempts (email, ip_address) VALUES ($1, $2)", [email, ip]);
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    await query("DELETE FROM auth_login_attempts WHERE email = $1 AND ip_address = $2", [email, ip]);
    await createSession({ id: account.id, fullName: account.full_name, email: account.email, role: account.role });
    return NextResponse.json({ user: { id: account.id, fullName: account.full_name, email: account.email, role: account.role } });
  } catch (error) {
    console.error("Login failed", error);
    return NextResponse.json({ error: "Login is temporarily unavailable." }, { status: 503 });
  }
}
