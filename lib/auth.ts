import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { query } from "@/lib/db";

const COOKIE_NAME = "paws_session";
const SESSION_SECONDS = 60 * 60 * 24 * 7;

function secretKey() {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error("AUTH_SECRET must contain at least 32 characters.");
  return new TextEncoder().encode(secret);
}

export type SessionUser = {
  id: string;
  fullName: string;
  email: string;
  role: "customer" | "admin";
};

export async function createSession(user: SessionUser) {
  const token = await new SignJWT({ name: user.fullName, email: user.email, role: user.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_SECONDS}s`)
    .sign(secretKey());

  (await cookies()).set(COOKIE_NAME, token, {
    httpOnly: true, secure: process.env.NODE_ENV === "production",
    sameSite: "lax", path: "/", maxAge: SESSION_SECONDS
  });
}

export async function clearSession() {
  (await cookies()).set(COOKIE_NAME, "", {
    httpOnly: true, secure: process.env.NODE_ENV === "production",
    sameSite: "lax", path: "/", maxAge: 0
  });
}

export async function getSession(): Promise<SessionUser | null> {
  try {
    const token = (await cookies()).get(COOKIE_NAME)?.value;
    if (!token) return null;
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"] });
    if (!payload.sub) return null;

    const result = await query<{
      id: string; full_name: string; email: string;
      role: "customer" | "admin"; is_active: boolean;
    }>("SELECT id, full_name, email, role, is_active FROM customers WHERE id = $1 LIMIT 1", [payload.sub]);

    const account = result.rows[0];
    if (!account || !account.is_active) return null;
    return { id: account.id, fullName: account.full_name, email: account.email, role: account.role };
  } catch {
    return null;
  }
}

export async function requireAdmin() {
  const user = await getSession();
  return user?.role === "admin" ? user : null;
}
