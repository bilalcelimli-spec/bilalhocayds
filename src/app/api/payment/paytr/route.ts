import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";

import { paytrCheckout, type PaytrCheckoutResult } from "@/lib/payment/paytr-checkout";
import { authOptions } from "@/src/auth";
import { prisma } from "@/src/lib/prisma";
import { createSubscriptionOrderReferenceId, failSubscriptionOrder } from "@/src/lib/subscription-orders";

const requestSchema = z.object({
  planId: z.string().optional(),
  planSlug: z.string().optional(),
  billingCycle: z.enum(["MONTHLY", "YEARLY"]).default("MONTHLY"),
  fullName: z.string().min(2).max(120),
  email: z.email(),
  phone: z.string().min(10).max(20),
});

const rateLimitStore = new Map<string, number[]>();

function getClientKey(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() ?? "unknown";
  return `paytr:${ip}`;
}

function isRateLimited(key: string) {
  const now = Date.now();
  const windowMs = 60_000;
  const maxRequests = 12;
  const entries = (rateLimitStore.get(key) ?? []).filter((t) => now - t < windowMs);
  entries.push(now);
  rateLimitStore.set(key, entries);
  return entries.length > maxRequests;
}

export async function POST(request: Request) {
  try {
    const rateKey = getClientKey(request);
    if (isRateLimited(rateKey)) {
      return NextResponse.json(
        { error: "Cok fazla odeme denemesi. Lutfen bir dakika sonra tekrar deneyin." },
        { status: 429 },
      );
    }

    const payload = requestSchema.safeParse(await request.json());

    if (!payload.success) {
      return NextResponse.json(
        { error: "Gecersiz odeme bilgisi." },
        { status: 400 },
      );
    }

    const { planId, planSlug, billingCycle, fullName, email, phone } = payload.data;

    if (!planId && !planSlug) {
      return NextResponse.json(
        { error: "Plan secimi zorunludur." },
        { status: 400 },
      );
    }

    const plan = await prisma.plan.findFirst({
      where: {
        isActive: true,
        ...(planId ? { id: planId } : {}),
        ...(planSlug ? { slug: planSlug } : {}),
      },
      select: {
        id: true,
        name: true,
        monthlyPrice: true,
        yearlyPrice: true,
      },
    });

    if (!plan) {
      return NextResponse.json({ error: "Plan bulunamadi." }, { status: 404 });
    }

    const amount = billingCycle === "YEARLY" ? plan.yearlyPrice : plan.monthlyPrice;

    if (!amount || amount <= 0) {
      return NextResponse.json(
        { error: "Secilen plan icin odeme tutari tanimli degil." },
        { status: 400 },
      );
    }

    const normalizedPhone = phone.replace(/\D/g, "");
    if (normalizedPhone.length < 10 || normalizedPhone.length > 15) {
      return NextResponse.json(
        { error: "Telefon numarasi gecersiz." },
        { status: 400 },
      );
    }

    const [firstName, ...rest] = fullName.trim().split(" ");
    const surname = rest.join(" ") || "-";
    const leadPlan = `${plan.name} (${billingCycle === "YEARLY" ? "Yillik" : "Aylik"})`;

    await prisma.lead
      .create({
        data: {
          name: firstName,
          surname,
          email: email.toLowerCase(),
          phone: normalizedPhone,
          plan: leadPlan,
        },
      })
      .catch(() => null);

    const session = await getServerSession(authOptions);
    const normalizedEmail = email.toLowerCase();

    // Ödeme başlatılırken aboneliğe ve kullanıcı hesabına dokunulmaz. Yalnızca
    // bekleyen bir sipariş oluşturulur; abonelik PayTR'ın başarılı callback'iyle açılır.
    let orderUserId: string | null = session?.user?.id ?? null;

    if (!orderUserId) {
      const existingUser = await prisma.user.findUnique({
        where: { email: normalizedEmail },
        select: { id: true, password: true },
      });

      if (existingUser?.password) {
        return NextResponse.json(
          { error: "Bu e-posta adresiyle kayıtlı bir hesap var. Satın almak için lütfen önce giriş yapın." },
          { status: 409 },
        );
      }

      orderUserId = existingUser?.id ?? null;
    }

    const referenceId = createSubscriptionOrderReferenceId();

    await prisma.subscriptionOrder.create({
      data: {
        referenceId,
        userId: orderUserId,
        planId: plan.id,
        planName: plan.name,
        billingCycle,
        amount,
        email: session?.user?.email?.toLowerCase() ?? normalizedEmail,
        fullName: fullName.trim(),
        phone: normalizedPhone,
      },
    });

    const forwarded = request.headers.get("x-forwarded-for");
    const userIp = forwarded?.split(",")[0]?.trim() ?? "127.0.0.1";

    let payment: PaytrCheckoutResult;

    try {
      payment = await paytrCheckout({
        planName: plan.name,
        amount,
        email: email.toLowerCase(),
        phone: normalizedPhone,
        userName: fullName.trim(),
        userIp,
        userId: orderUserId ?? normalizedEmail,
        referenceId,
      });
    } catch (error) {
      console.error("[api/payment/paytr] PayTR checkout failed", error);
      await failSubscriptionOrder(
        referenceId,
        error instanceof Error ? error.message : "PayTR odeme baslatilamadi.",
      ).catch(() => null);
      return NextResponse.json({ error: "PayTR odeme baslatilamadi. Lutfen tekrar deneyin." }, { status: 502 });
    }

    return NextResponse.json({
      success: true,
      payment,
      amount,
      orderReference: referenceId,
      plan: { id: plan.id, name: plan.name, billingCycle },
    });
  } catch (error) {
    console.error("[api/payment/paytr] Unexpected error", error);
    return NextResponse.json(
      { error: "Satış işlemi başlatılamadı." },
      { status: 500 },
    );
  }
}
