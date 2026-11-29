import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";
import { z } from "zod";
import { prisma } from "@/src/lib/prisma";
import { paytrCheckout, type PaytrCheckoutResult } from "@/lib/payment/paytr-checkout";
import { createSubscriptionOrderReferenceId, failSubscriptionOrder } from "@/src/lib/subscription-orders";

function getJwtSecret(): Uint8Array {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error("NEXTAUTH_SECRET is not set");
  return new TextEncoder().encode(secret);
}

async function getUserId(req: NextRequest): Promise<string | null> {
  const auth = req.headers.get("authorization");
  if (!auth?.startsWith("Bearer ")) return null;
  try {
    const { payload } = await jwtVerify(auth.slice(7), await getJwtSecret());
    return (payload.sub as string) ?? null;
  } catch {
    return null;
  }
}

const schema = z.object({
  planId: z.string().min(1),
  billingCycle: z.enum(["MONTHLY", "YEARLY"]).default("MONTHLY"),
  fullName: z.string().min(2).max(120),
  phone: z.string().min(10).max(20),
});

export async function POST(req: NextRequest) {
  const userId = await getUserId(req);
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = schema.safeParse(await req.json());
  if (!body.success) {
    return NextResponse.json({ error: "Geçersiz istek." }, { status: 400 });
  }

  const { planId, billingCycle, fullName, phone } = body.data;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, name: true },
  });

  if (!user) {
    return NextResponse.json({ error: "Kullanıcı bulunamadı." }, { status: 404 });
  }

  const plan = await prisma.plan.findUnique({
    where: { id: planId },
    select: { id: true, name: true, monthlyPrice: true, yearlyPrice: true, isActive: true },
  });

  if (!plan || !plan.isActive) {
    return NextResponse.json({ error: "Plan bulunamadı." }, { status: 404 });
  }

  const amount = billingCycle === "YEARLY" ? plan.yearlyPrice : plan.monthlyPrice;

  if (!amount || amount <= 0) {
    return NextResponse.json({ error: "Bu plan için fiyat bilgisi yok." }, { status: 400 });
  }

  const normalizedPhone = phone.replace(/\D/g, "");
  const userIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "127.0.0.1";
  // Web ile aynı akış: bekleyen sipariş oluşturulur, abonelik yalnızca başarılı
  // PayTR callback'iyle (subo… referansı) açılır.
  const referenceId = createSubscriptionOrderReferenceId();

  await prisma.subscriptionOrder.create({
    data: {
      referenceId,
      userId,
      planId: plan.id,
      planName: plan.name,
      billingCycle,
      amount,
      email: user.email,
      fullName: fullName.trim(),
      phone: normalizedPhone,
    },
  });

  let result: PaytrCheckoutResult;
  try {
    result = await paytrCheckout({
      planName: plan.name,
      amount,
      email: user.email,
      phone: normalizedPhone,
      userName: fullName.trim(),
      userIp,
      userId,
      referenceId,
    });
  } catch (error) {
    console.error("[api/payment/mobile/plan] PayTR checkout failed", error);
    await failSubscriptionOrder(referenceId, error instanceof Error ? error.message : "PayTR odeme baslatilamadi.").catch(
      () => null,
    );
    return NextResponse.json({ error: "Ödeme başlatılamadı." }, { status: 502 });
  }

  return NextResponse.json({
    checkoutUrl: result.redirectUrl,
    orderReference: result.orderReference,
  });
}
