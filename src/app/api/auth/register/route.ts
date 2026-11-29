import { z } from "zod";

import { sendAccountSetupLink } from "@/src/lib/account-setup";
import { prisma } from "@/src/lib/prisma";
import { getClientIp, isRateLimited } from "@/src/lib/rate-limit";

// Satın alma sonrası hesap tamamlama.
// Güvenlik: şifre artık bu uç noktada doğrudan belirlenmez. E-posta adresini bilen
// herkes şifresiz bir hesabı sahiplenebiliyordu. Bunun yerine hesabın e-posta
// adresine tek kullanımlık "şifre belirle" bağlantısı gönderilir (/reset-password).
const registerSchema = z.object({
  email: z.email(),
  name: z.string().min(2).optional(),
});

const genericResponse = {
  message:
    "Bu e-posta adresine ait ödenmiş bir paket varsa, şifreni belirlemen için e-posta adresine bir bağlantı gönderildi.",
};

export async function POST(req: Request) {
  if (isRateLimited(`register:${getClientIp(req)}`, 5, 60_000)) {
    return Response.json({ error: "Cok fazla istek. Lutfen bir dakika sonra tekrar deneyin." }, { status: 429 });
  }

  try {
    const parsed = registerSchema.safeParse(await req.json());

    if (!parsed.success) {
      return Response.json({ error: "Gecersiz veri" }, { status: 400 });
    }

    const normalizedEmail = parsed.data.email.toLowerCase();
    const existingUser = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true, password: true, name: true },
    });

    if (existingUser?.password) {
      return Response.json({ error: "Bu email zaten kayitli. Giris sayfasini kullan." }, { status: 409 });
    }

    if (existingUser) {
      const now = new Date();
      const activeSubscription = await prisma.subscription.findFirst({
        where: {
          userId: existingUser.id,
          status: { in: ["ACTIVE", "TRIALING"] },
          startDate: { lte: now },
          OR: [{ endDate: null }, { endDate: { gte: now } }],
        },
        select: { plan: { select: { name: true } } },
      });

      if (activeSubscription) {
        await sendAccountSetupLink({
          userId: existingUser.id,
          email: normalizedEmail,
          fullName: existingUser.name?.trim() || parsed.data.name || normalizedEmail,
          planName: activeSubscription.plan.name,
        });
      }
    }

    return Response.json(genericResponse, { status: 202 });
  } catch (error) {
    console.error("[api/auth/register] error", error);
    return Response.json({ error: "Sunucu hatasi" }, { status: 500 });
  }
}
