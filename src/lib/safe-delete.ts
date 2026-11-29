import { examModule, examPurchase, prisma } from "@/src/lib/prisma";

/**
 * Admin silme işlemleri için güvenli yardımcılar.
 *
 * Paket, sınav, canlı ders ve kullanıcı silmeleri daha önce veritabanında
 * zincirleme (cascade) olarak abonelikleri, ödenmiş satın almaları ve denetim
 * kayıtlarını da siliyordu. Bu yardımcılar ödeme/abonelik geçmişi olan kayıtları
 * silmek yerine arşivler veya silmeyi açık bir mesajla reddeder.
 */

export type SafeDeleteResult =
  | { status: "deleted" }
  | { status: "archived"; message: string }
  | { status: "blocked"; message: string }
  | { status: "not_found" };

export async function deletePlanSafely(planId: string): Promise<SafeDeleteResult> {
  const plan = await prisma.plan.findUnique({ where: { id: planId }, select: { id: true } });
  if (!plan) return { status: "not_found" };

  const [subscriptionCount, orderCount] = await Promise.all([
    prisma.subscription.count({ where: { planId } }),
    prisma.subscriptionOrder.count({ where: { planId } }),
  ]);

  if (subscriptionCount > 0 || orderCount > 0) {
    await prisma.plan.update({ where: { id: planId }, data: { isActive: false } });
    return {
      status: "archived",
      message: `Bu pakete bağlı ${subscriptionCount} abonelik ve ${orderCount} sipariş kaydı olduğu için paket silinmedi, pasife alındı. Mevcut aboneler erişimini korur; yeni satış yapılmaz.`,
    };
  }

  await prisma.plan.delete({ where: { id: planId } });
  return { status: "deleted" };
}

export async function deleteExamSafely(examId: string): Promise<SafeDeleteResult> {
  const exam = await examModule.findUnique({ where: { id: examId } });
  if (!exam) return { status: "not_found" };

  const [purchaseCount, attemptCount, bookingCount] = await Promise.all([
    examPurchase.count({ where: { examModuleId: examId } }),
    prisma.examAttempt.count({ where: { examModuleId: examId } }),
    prisma.examReviewBooking.count({ where: { examModuleId: examId } }),
  ]);

  if (purchaseCount > 0 || attemptCount > 0 || bookingCount > 0) {
    await examModule.update({ where: { id: examId }, data: { isActive: false, isPublished: false, isForSale: false } });
    return {
      status: "archived",
      message: `Bu sınava ait ${purchaseCount} satış, ${attemptCount} deneme ve ${bookingCount} rezervasyon kaydı olduğu için sınav silinmedi; yayından kaldırılıp arşivlendi.`,
    };
  }

  await examModule.delete({ where: { id: examId } });
  return { status: "deleted" };
}

export async function deleteLiveClassSafely(liveClassId: string): Promise<SafeDeleteResult> {
  const liveClass = await prisma.liveClass.findUnique({ where: { id: liveClassId }, select: { id: true } });
  if (!liveClass) return { status: "not_found" };

  const paidCount = await prisma.liveClassPurchase.count({ where: { liveClassId, status: "PAID" } });
  if (paidCount > 0) {
    return {
      status: "blocked",
      message: `Bu derse ait ${paidCount} ödenmiş satın alma olduğu için ders silinemez. Ödeme kayıtlarını korumak için dersi düzenleyebilirsin.`,
    };
  }

  // Ödenmemiş (bekleyen/başarısız) denemeler dersle birlikte temizlenir.
  await prisma.$transaction([
    prisma.liveClassPurchase.deleteMany({ where: { liveClassId, status: { not: "PAID" } } }),
    prisma.liveClass.delete({ where: { id: liveClassId } }),
  ]);
  return { status: "deleted" };
}

export async function deleteUserSafely(actorUserId: string, userId: string): Promise<SafeDeleteResult> {
  if (actorUserId === userId) {
    return { status: "blocked", message: "Kendi hesabını silemezsin." };
  }

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, role: true } });
  if (!user) return { status: "not_found" };

  if (user.role === "ADMIN") {
    const adminCount = await prisma.user.count({ where: { role: "ADMIN" } });
    if (adminCount <= 1) {
      return { status: "blocked", message: "Sistemdeki son admin hesabı silinemez." };
    }
  }

  const [subscriptionCount, paidOrderCount, paidLiveCount, paidExamCount, paidReviewCount] = await Promise.all([
    prisma.subscription.count({ where: { userId } }),
    prisma.subscriptionOrder.count({ where: { userId, status: "PAID" } }),
    prisma.liveClassPurchase.count({ where: { userId, status: "PAID" } }),
    prisma.examPurchase.count({ where: { userId, status: "PAID" } }),
    prisma.examReviewPayment.count({ where: { userId, status: "PAID" } }),
  ]);

  const financialRecordCount = subscriptionCount + paidOrderCount + paidLiveCount + paidExamCount + paidReviewCount;
  if (financialRecordCount > 0) {
    return {
      status: "blocked",
      message:
        "Bu kullanıcının abonelik veya ödeme geçmişi olduğu için hesap silinemez (muhasebe kayıtları kaybolurdu). Erişimini kapatmak için aboneliğini iptal edebilirsin.",
    };
  }

  await prisma.user.delete({ where: { id: userId } });
  return { status: "deleted" };
}
