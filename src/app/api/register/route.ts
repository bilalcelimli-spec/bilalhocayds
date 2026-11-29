import bcrypt from "bcrypt";
import { z } from "zod";

import { prisma } from "@/src/lib/prisma";
import { sendAccountSetupLink } from "@/src/lib/account-setup";
import { getClientIp, isRateLimited } from "@/src/lib/rate-limit";

const registerSchema = z.object({
  name: z.string().min(2),
  email: z.email(),
  password: z.string().min(8),
  interestTags: z.array(z.string().min(2)).max(8).optional().default([]),
  priorityTags: z.array(z.string().min(2)).max(2).optional().default([]),
});

export async function POST(req: Request) {
  if (isRateLimited(`register:${getClientIp(req)}`, 5, 60_000)) {
    return Response.json({ error: "Cok fazla istek. Lutfen bir dakika sonra tekrar deneyin." }, { status: 429 });
  }
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);

    if (!parsed.success) {
      return Response.json({ error: "Gecersiz veri" }, { status: 400 });
    }

    const { name, email, password, interestTags, priorityTags } = parsed.data;
    const normalizedEmail = email.toLowerCase();

    const existingUser = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true, password: true, name: true },
    });

    if (existingUser?.password) {
      // Hesap zaten aktif → giriş yap
      return Response.json({ error: "Bu e-posta adresi zaten kayıtlı. Giriş sayfasını kullan." }, { status: 409 });
    }

    if (existingUser) {
      // Satın alma sırasında oluşturulmuş, şifresi olmayan hesap. Şifre burada
      // belirlenmez: e-postayı bilen başka biri hesabı ele geçirebilirdi. Bunun
      // yerine hesabın e-posta adresine tek kullanımlık şifre belirleme bağlantısı gönderilir.
      await sendAccountSetupLink({
        userId: existingUser.id,
        email: normalizedEmail,
        fullName: existingUser.name?.trim() || name,
        planName: "Bilal Hoca YDS",
      }).catch((error) => console.error("[api/register] Account setup email failed", error));

      return Response.json(
        {
          error:
            "Bu e-posta adresiyle satın alma sırasında oluşturulmuş bir hesap var. Şifreni belirlemen için e-posta adresine bir bağlantı gönderdik.",
        },
        { status: 409 },
      );
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const normalizedPriority = (priorityTags ?? []).filter((tag) => (interestTags ?? []).includes(tag));
    const orderedInterestTags = [
      ...normalizedPriority,
      ...(interestTags ?? []).filter((tag) => !normalizedPriority.includes(tag)),
    ];

    // Yeni kullanıcı — serbest kayıt, abonelik sonradan alınır
    const user = await prisma.user.create({
      data: {
        name,
        email: normalizedEmail,
        password: hashedPassword,
        role: "STUDENT",
        studentProfile: {
          create: { interestTags: orderedInterestTags },
        },
      },
    });

    return Response.json(
      { message: "Kayit basarili", userId: user.id },
      { status: 201 }
    );
  } catch {
    return Response.json({ error: "Sunucu hatasi" }, { status: 500 });
  }
}

