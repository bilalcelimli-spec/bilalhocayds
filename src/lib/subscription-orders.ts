import { randomBytes } from "node:crypto";

import { sendAccountSetupLink } from "@/src/lib/account-setup";
import { prisma } from "@/src/lib/prisma";

export const SUBSCRIPTION_ORDER_PREFIX = "subo";

/** PayTR merchant_oid yalnızca alfanümerik olabilir ve her deneme için benzersiz olmalıdır. */
export function createSubscriptionOrderReferenceId() {
  return `${SUBSCRIPTION_ORDER_PREFIX}${Date.now().toString(36)}${randomBytes(6).toString("hex")}`;
}

function addDays(base: Date, days: number) {
  const next = new Date(base);
  next.setDate(next.getDate() + days);
  return next;
}

export type SubscriptionOrderOutcome =
  | { outcome: "not_found" }
  | { outcome: "already_processed" }
  | { outcome: "amount_mismatch" }
  | { outcome: "plan_missing" }
  | { outcome: "activated"; subscriptionId: string; userId: string };

/**
 * Başarılı PayTR callback'i sonrası siparişi PAID yapar ve aboneliği açar/uzatır.
 * Idempotent: aynı callback birden fazla gelirse yalnızca ilki işlenir.
 * Veritabanı hataları yukarı fırlatılır ki callback "OK" dönmesin ve PayTR tekrar denesin.
 */
export async function fulfillSubscriptionOrder(
  referenceId: string,
  options: { paidAmountKurus?: number | null } = {},
): Promise<SubscriptionOrderOutcome> {
  const order = await prisma.subscriptionOrder.findUnique({ where: { referenceId } });

  if (!order) {
    return { outcome: "not_found" };
  }

  if (order.status !== "PENDING") {
    return { outcome: "already_processed" };
  }

  const expectedKurus = Math.round(order.amount * 100);
  if (typeof options.paidAmountKurus === "number" && options.paidAmountKurus !== expectedKurus) {
    await failSubscriptionOrder(
      referenceId,
      `Tutar uyuşmazlığı: beklenen ${expectedKurus}, gelen ${options.paidAmountKurus} kuruş`,
    );
    return { outcome: "amount_mismatch" };
  }

  if (!order.planId) {
    await failSubscriptionOrder(referenceId, "Sipariş edilen paket artık mevcut değil.");
    return { outcome: "plan_missing" };
  }

  const planId = order.planId;
  const periodDays = order.billingCycle === "YEARLY" ? 365 : 30;

  const result = await prisma.$transaction(async (tx) => {
    const now = new Date();

    // Siparişi atomik olarak sahiplen: eşzamanlı/tekrarlı callback'ler ikinci kez abonelik açamaz.
    const claimed = await tx.subscriptionOrder.updateMany({
      where: { id: order.id, status: "PENDING" },
      data: { status: "PAID", paidAt: now, providerMessage: "PayTR callback success" },
    });

    if (claimed.count !== 1) {
      return null;
    }

    let user = order.userId
      ? await tx.user.findUnique({ where: { id: order.userId }, select: { id: true, password: true } })
      : null;

    if (!user) {
      user = await tx.user.findUnique({ where: { email: order.email }, select: { id: true, password: true } });
    }

    if (!user) {
      user = await tx.user.create({
        data: {
          name: order.fullName,
          email: order.email,
          role: "STUDENT",
          studentProfile: { create: {} },
        },
        select: { id: true, password: true },
      });
    }

    const existing = await tx.subscription.findFirst({
      where: {
        userId: user.id,
        status: { in: ["ACTIVE", "TRIALING"] },
        OR: [{ endDate: null }, { endDate: { gt: now } }],
      },
      orderBy: { createdAt: "desc" },
    });

    let subscriptionId: string;

    if (existing && existing.status === "ACTIVE" && existing.planId === planId) {
      // Aynı paketin yenilenmesi: kalan süre korunur, üzerine eklenir.
      const base = existing.endDate && existing.endDate > now ? existing.endDate : now;
      const updated = await tx.subscription.update({
        where: { id: existing.id },
        data: {
          billingCycle: order.billingCycle,
          endDate: existing.endDate === null ? null : addDays(base, periodDays),
          autoRenew: true,
        },
        select: { id: true },
      });
      subscriptionId = updated.id;
    } else if (existing) {
      // Paket değişikliği veya denemeden ücretli pakete geçiş.
      const updated = await tx.subscription.update({
        where: { id: existing.id },
        data: {
          planId,
          billingCycle: order.billingCycle,
          status: "ACTIVE",
          startDate: now,
          endDate: addDays(now, periodDays),
          autoRenew: true,
        },
        select: { id: true },
      });
      subscriptionId = updated.id;
    } else {
      const created = await tx.subscription.create({
        data: {
          userId: user.id,
          planId,
          billingCycle: order.billingCycle,
          status: "ACTIVE",
          startDate: now,
          endDate: addDays(now, periodDays),
          autoRenew: true,
        },
        select: { id: true },
      });
      subscriptionId = created.id;
    }

    await tx.subscriptionOrder.update({
      where: { id: order.id },
      data: { subscriptionId, userId: user.id },
    });

    return { userId: user.id, subscriptionId, needsAccountSetup: !user.password };
  });

  if (!result) {
    return { outcome: "already_processed" };
  }

  if (result.needsAccountSetup) {
    // E-posta gönderimi başarısız olsa bile ödeme işlendi; kullanıcı "Şifremi unuttum" ile yeni bağlantı alabilir.
    await sendAccountSetupLink({
      userId: result.userId,
      email: order.email,
      fullName: order.fullName,
      planName: order.planName,
    }).catch((error) => console.error("[subscription-orders] Account setup email failed", error));
  }

  return { outcome: "activated", subscriptionId: result.subscriptionId, userId: result.userId };
}

/** Başarısız ödeme: yalnızca bekleyen siparişi FAILED yapar, mevcut aboneliklere dokunmaz. */
export async function failSubscriptionOrder(referenceId: string, message: string) {
  await prisma.subscriptionOrder.updateMany({
    where: { referenceId, status: "PENDING" },
    data: { status: "FAILED", providerMessage: message.slice(0, 500) },
  });
}
