import { SignJWT, jwtVerify } from "jose";

import { prisma } from "@/src/lib/prisma";

/**
 * Mobil uygulama JWT'leri için ortak imzalama/doğrulama.
 *
 * Token'lar kullanıcının `sessionVersion` değerini ("sv") taşır. Şifre değiştiğinde
 * sürüm artar ve eski token'lar reddedilir. Silinmiş kullanıcının token'ı da reddedilir.
 * (Daha önce 7 ayrı kopyada yalnızca imza kontrol ediliyordu.)
 */
const MOBILE_TOKEN_TTL = "7d";

function getMobileJwtSecret() {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error("NEXTAUTH_SECRET is not set");
  return new TextEncoder().encode(secret);
}

export async function signMobileToken(user: { id: string; email: string; role: string; sessionVersion: number }) {
  return new SignJWT({ sub: user.id, email: user.email, role: user.role, sv: user.sessionVersion })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(MOBILE_TOKEN_TTL)
    .sign(getMobileJwtSecret());
}

export async function verifyMobileUser(request: Request): Promise<{ id: string; role: string } | null> {
  const auth = request.headers.get("authorization");
  if (!auth?.startsWith("Bearer ")) return null;

  try {
    const { payload } = await jwtVerify(auth.slice(7), getMobileJwtSecret());
    const userId = typeof payload.sub === "string" ? payload.sub : null;
    if (!userId) return null;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true, sessionVersion: true },
    });
    if (!user) return null;

    // "sv" taşımayan eski token'lar sürüm 0 kabul edilir (ilk şifre değişikliğine kadar geçerli).
    const tokenVersion = typeof payload.sv === "number" ? payload.sv : 0;
    if (tokenVersion !== user.sessionVersion) return null;

    return { id: user.id, role: user.role };
  } catch {
    return null;
  }
}

export async function getMobileUserId(request: Request) {
  return (await verifyMobileUser(request))?.id ?? null;
}
