import { prisma } from "@/src/lib/prisma";
import { generatePasswordResetToken, hashPasswordResetToken } from "@/src/lib/password-reset";
import { sendAccountSetupEmail } from "@/src/lib/mail";
import { resolveSiteUrl } from "@/src/lib/site-url";

const ACCOUNT_SETUP_TOKEN_TTL_HOURS = 48;

/**
 * Şifresi olmayan (ör. misafir olarak satın alım yapmış) bir kullanıcıya,
 * e-posta adresine tek kullanımlık "şifre belirle" bağlantısı gönderir.
 * Şifre yalnızca bu bağlantıyla belirlenebilir; böylece e-postayı bilen
 * başka biri hesabı sahiplenemez.
 */
export async function sendAccountSetupLink(input: { userId: string; email: string; fullName: string; planName: string }) {
  const token = generatePasswordResetToken();
  const expiresAt = new Date(Date.now() + ACCOUNT_SETUP_TOKEN_TTL_HOURS * 60 * 60 * 1000);

  await prisma.$transaction([
    prisma.passwordResetToken.deleteMany({ where: { userId: input.userId } }),
    prisma.passwordResetToken.create({
      data: {
        userId: input.userId,
        tokenHash: hashPasswordResetToken(token),
        expiresAt,
      },
    }),
  ]);

  await sendAccountSetupEmail({
    to: input.email,
    fullName: input.fullName,
    planName: input.planName,
    setupUrl: `${resolveSiteUrl()}/reset-password?token=${token}`,
    validHours: ACCOUNT_SETUP_TOKEN_TTL_HOURS,
  });
}
