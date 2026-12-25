import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { query } from "@/lib/db";
import { createSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  fullName: z.string().trim().min(2).max(160),
  email: z.string().trim().email().max(254),
  password: z.string().min(12).max(128).refine(value => Buffer.byteLength(value, "utf8") <= 72, {
    message: "Password must be no more than 72 UTF-8 bytes."
  }),
  phone: z.string().trim().max(32).optional().default("")
});

export async function POST(request: NextRequest) {
  try {
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Enter a valid name and email. Password must be at least 12 characters." }, { status: 400 });

    const { fullName, password } = parsed.data;
    const email = parsed.data.email.toLowerCase();
    const passwordHash = await bcrypt.hash(password, 12);
    const result = await query<{ id: string; full_name: string; email: string; role: "customer" | "admin" }>(
      `INSERT INTO customers (full_name, email, phone, password_hash, role)
       VALUES ($1, $2, $3, $4, 'customer')
       RETURNING id, full_name, email, role`,
      [fullName, email, parsed.data.phone, passwordHash]
    );
    const account = result.rows[0];
    await createSession({ id: account.id, fullName: account.full_name, email: account.email, role: account.role });
    return NextResponse.json({ user: { id: account.id, fullName: account.full_name, email: account.email, role: account.role } }, { status: 201 });
  } catch (error) {
    if ((error as { code?: string })?.code === "23505") return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    console.error("Registration failed", error);
    return NextResponse.json({ error: "Registration is temporarily unavailable." }, { status: 503 });
  }
}
